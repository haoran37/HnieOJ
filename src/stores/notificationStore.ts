import { defineStore } from 'pinia'
import { h, ref } from 'vue'
import { NButton } from 'naive-ui'
import { api } from '@/utils/api'
import { message } from '@/utils/discreteApi'
import { useUserStore } from '@/stores/userStore'
import router from '@/router'

export type NoticeCategory = 'SYSTEM' | 'URGENT' | 'ACTIVITY' | 'ACADEMIC'

export interface NotificationEvent {
  id: number
  category: NoticeCategory
  categoryLabel: string
  title: string
  summary: string
  link?: string
  created: number
  unread: number
}

type NoticeListener = (ev: NotificationEvent) => void

const CATEGORY_LABEL: Record<NoticeCategory, string> = {
  SYSTEM: '系统通知',
  URGENT: '紧急通知',
  ACTIVITY: '活动通知',
  ACADEMIC: '教务通知',
}

const CATEGORY_MSG_TYPE: Record<NoticeCategory, 'info' | 'error' | 'success' | 'warning'> = {
  SYSTEM: 'info',
  URGENT: 'error',
  ACTIVITY: 'success',
  ACADEMIC: 'warning',
}

const RECONNECT_DELAYS = [1000, 2000, 5000, 15000, 30000]
const CHANNEL_NAME = 'hnieoj-notifications'
const SEEN_LIMIT = 120

export const useNotificationStore = defineStore('notification', () => {
  const unreadCount = ref(0)
  const connected = ref(false)
  const lastEventId = ref('')

  let source: EventSource | null = null
  let reconnectTimer: number | null = null
  let retryIndex = 0
  let stopped = true
  let activeUid = ''
  const seenIds = new Set<number>()
  const seenOrder: number[] = []
  const listeners = new Set<NoticeListener>()

  let channel: BroadcastChannel | null = null
  const ensureChannel = () => {
    if (channel || typeof BroadcastChannel === 'undefined') return
    try {
      channel = new BroadcastChannel(CHANNEL_NAME)
      channel.onmessage = (evt: MessageEvent) => {
        const data = evt.data as
          | { type: 'unread'; uid: string; unread: number }
          | { type: 'seen'; uid: string; id: number }
          | undefined
        const userStore = useUserStore()
        if (!data || !userStore.userInfo.id || data.uid !== userStore.userInfo.id) return
        if (data.type === 'unread') {
          unreadCount.value = Math.max(0, data.unread)
        } else if (data.type === 'seen') {
          markSeenLocal(data.id)
        }
      }
    } catch {
      channel = null
    }
  }

  function markSeenLocal(id: number): boolean {
    if (!id) return false
    if (seenIds.has(id)) return true
    seenIds.add(id)
    seenOrder.push(id)
    if (seenOrder.length > SEEN_LIMIT) {
      const oldest = seenOrder.shift()
      if (oldest !== undefined) seenIds.delete(oldest)
    }
    return false
  }

  function broadcast(payload: { type: 'unread'; uid: string; unread: number } | { type: 'seen'; uid: string; id: number }) {
    try {
      channel?.postMessage(payload)
    } catch {
      // ignore closed channel errors
    }
  }

  function clearTimer() {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
  }

  function setUnread(n: number, syncTabs = true) {
    const safe = Math.max(0, Number.isFinite(n) ? Math.floor(n) : 0)
    unreadCount.value = safe
    const userStore = useUserStore()
    if (syncTabs && userStore.userInfo.id) {
      broadcast({ type: 'unread', uid: userStore.userInfo.id, unread: safe })
    }
  }

  async function syncUnread() {
    const userStore = useUserStore()
    if (!userStore.isLogin || userStore.isNavRestricted || userStore.userInfo.resetRequired) return
    try {
      const res = await api<{ unread: number }>('/me/notices/unread')
      setUnread(res.unread ?? 0, false)
    } catch {
      // ignore transient failures
    }
  }

  function onNotice(listener: NoticeListener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  function notifyTop(ev: {
    id?: number
    category: string
    categoryLabel?: string
    title: string
    summary?: string
    link?: string
  }) {
    const cat = (ev.category?.toUpperCase() || 'SYSTEM') as NoticeCategory
    const label = ev.categoryLabel || CATEGORY_LABEL[cat] || '系统通知'
    const type = CATEGORY_MSG_TYPE[cat] || 'info'
    const duration = cat === 'URGENT' ? 8000 : cat === 'ACADEMIC' ? 5500 : 5000
    const userStore = useUserStore()
    const target =
      ev.link && ev.link.startsWith('/') && !ev.link.startsWith('//')
        ? ev.link
        : userStore.userInfo.id
          ? `/user/${userStore.userInfo.id}/message${ev.id ? `?open=${ev.id}` : ''}`
          : ''

    let handle: ReturnType<typeof message.create> | null = null
    const content = () =>
      h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } }, [
        h('span', null, `[${label}] ${ev.title}`),
        target
          ? h(
              NButton,
              {
                text: true,
                type: 'primary',
                size: 'small',
                onClick: () => {
                  handle?.destroy()
                  void router.push(target)
                },
              },
              () => '查看',
            )
          : null,
      ])

    handle = message.create(content, {
      type,
      duration,
      closable: cat === 'URGENT',
      keepAliveOnHover: true,
    })
  }

  function closeStream() {
    clearTimer()
    if (source) {
      source.close()
      source = null
    }
    connected.value = false
  }

  function disconnect() {
    stopped = true
    activeUid = ''
    retryIndex = 0
    closeStream()
    unreadCount.value = 0
  }

  async function scheduleReconnect() {
    if (stopped) return
    // 先探测会话状态，若 401/403 则熔断重连避免无限风暴
    try {
      const res = await fetch('/api/me/notices/unread', { credentials: 'include' })
      if (res.status === 401 || res.status === 403) {
        stopped = true
        connected.value = false
        return
      }
      if (res.ok) {
        const body = (await res.json()) as { unread?: number }
        if (typeof body.unread === 'number') setUnread(body.unread, false)
      }
    } catch {
      // 网络暂不可用，继续退避重连
    }
    if (stopped) return
    const base = RECONNECT_DELAYS[Math.min(retryIndex, RECONNECT_DELAYS.length - 1)] ?? 30000
    retryIndex++
    const jitter = Math.floor(Math.random() * 500)
    clearTimer()
    reconnectTimer = window.setTimeout(() => {
      if (!stopped) openStream()
    }, base + jitter)
  }

  function openStream() {
    if (typeof EventSource === 'undefined') return
    closeStream()
    const es = new EventSource('/api/me/notifications/stream', { withCredentials: true })
    source = es

    es.onopen = () => {
      connected.value = true
      retryIndex = 0
    }

    es.addEventListener('init', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as { unread?: number }
        if (typeof data.unread === 'number') setUnread(data.unread, false)
      } catch {
        // ignore malformed init payload
      }
    })

    es.addEventListener('unread', (evt) => {
      try {
        const data = JSON.parse((evt as MessageEvent).data) as { unread?: number }
        if (typeof data.unread === 'number') setUnread(data.unread, false)
      } catch {
        // ignore malformed unread payload
      }
    })

    es.addEventListener('notice', (evt) => {
      const msgEvt = evt as MessageEvent
      if (msgEvt.lastEventId) lastEventId.value = msgEvt.lastEventId
      let payload: NotificationEvent
      try {
        payload = JSON.parse(msgEvt.data) as NotificationEvent
      } catch {
        return
      }
      if (typeof payload.unread === 'number') setUnread(payload.unread, false)
      else setUnread(unreadCount.value + 1, false)

      for (const listener of listeners) {
        try {
          listener(payload)
        } catch {
          // isolate subscriber failures
        }
      }

      const alreadySeen = markSeenLocal(payload.id)
      const userStore = useUserStore()
      if (!alreadySeen) {
        if (userStore.userInfo.id) {
          broadcast({ type: 'seen', uid: userStore.userInfo.id, id: payload.id })
        }
        if (document.visibilityState !== 'hidden') {
          notifyTop(payload)
        }
      }
    })

    es.addEventListener('session_revoked', (evt) => {
      if (source !== es) return
      let code = 'SESSION_KICKED'
      try {
        const data = JSON.parse((evt as MessageEvent).data) as { code?: string }
        if (data.code) code = data.code
      } catch {
        // fallback to default code
      }
      disconnect()
      const reason = code === 'SESSION_REPLACED'
        ? '账号已在其他设备登录，当前会话已下线'
        : '当前会话已被下线，请重新登录'
      window.dispatchEvent(new CustomEvent('session-ended', { detail: { code, message: reason } }))
    })

    es.onerror = () => {
      if (source !== es) return
      closeStream()
      void scheduleReconnect()
    }
  }

  function connect() {
    const userStore = useUserStore()
    if (!userStore.isLogin || userStore.isNavRestricted || userStore.userInfo.resetRequired) {
      disconnect()
      return
    }
    ensureChannel()
    if (activeUid !== userStore.userInfo.id) {
      seenIds.clear()
      seenOrder.length = 0
      activeUid = userStore.userInfo.id
      retryIndex = 0
    }
    if (!stopped && source && source.readyState !== EventSource.CLOSED) return
    stopped = false
    void syncUnread()
    openStream()
  }

  return {
    unreadCount,
    connected,
    lastEventId,
    connect,
    disconnect,
    syncUnread,
    setUnread,
    onNotice,
    notifyTop,
  }
})
