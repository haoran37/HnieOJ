<template>
  <n-modal :show="warning" preset="dialog" title="登录即将过期" :closable="false"
    :mask-closable="false" :close-on-esc="false" :positive-text="renewable ? '继续使用' : '知道了'"
    :loading="sending" @positive-click="confirm">
    {{ renewable ? '长时间未操作' : '即将达到登录时限' }}，将在 {{ countdown }} 后退出。
    {{ renewable ? '' : '请及时保存工作并重新登录。' }}
  </n-modal>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { NModal } from 'naive-ui'
import { useUserStore } from '@/stores/userStore'
import { api, message } from '@/utils/api'
import type { SessionWindow } from '@/utils/dto'

const store = useUserStore()
const current = ref<SessionWindow>()
const now = ref(0)
const sending = ref(false)
const dismissed = ref(0)
const renewable = computed(() => !!current.value?.idle && current.value.idle < current.value.expires)
const deadline = computed(() => (renewable.value ? current.value?.idle : current.value?.expires) || 0)
const remaining = computed(() => Math.max(0, deadline.value - now.value))
const warning = computed(() => {
  const lead = renewable.value ? Math.min(300, (current.value?.seconds || 0) / 2) : 300
  return store.isLogin && remaining.value > 0 && remaining.value <= lead && dismissed.value !== deadline.value
})
const countdown = computed(() => Math.floor(remaining.value / 60) + ' 分 ' + remaining.value % 60 + ' 秒')
let channel: BroadcastChannel | undefined
let timer: number
let lastSent = 0
let checking = false

function end() {
  window.dispatchEvent(new CustomEvent('session-ended', {
    detail: { code: 'SESSION_EXPIRED', message: '登录已过期，请重新登录' },
  }))
}

watch(() => [store.config.session, store.userInfo.id] as const, ([session, uid]) => {
  if (!uid || session === undefined) {
    current.value = undefined
    return
  }
  if (!session || String(session.uid) !== uid) {
    if (!store.config.maintenanceMode) end()
    return
  }
  current.value = session
}, { immediate: true })

async function tick() {
  now.value = Math.floor((Date.now() + store.clockOffsetMs) / 1000)
  if (checking || !store.isLogin || !deadline.value || remaining.value) return
  checking = true
  try {
    await store.syncConfig()
  } finally {
    checking = false
    if (store.isLogin && deadline.value && !remaining.value) end()
  }
}

async function renew(explicit: boolean) {
  const session = current.value
  if (!store.isLogin || !session?.idle || sending.value) return
  if (!explicit && (warning.value || Date.now() - lastSent < 10000)) return
  sending.value = true
  lastSent = Date.now()
  try {
    const updated = await api<SessionWindow>('/auth/activity', { uid: session.uid })
    if (String(updated.uid) !== store.userInfo.id) return
    current.value = updated
    channel?.postMessage(updated)
  } catch {
    if (explicit && store.isLogin) message.error('无法延长登录时间，请重试')
  } finally {
    sending.value = false
  }
}

function confirm() {
  if (renewable.value) return renew(true)
  dismissed.value = deadline.value
}

function activity(event: Event) {
  if (event.isTrusted && document.visibilityState === 'visible') void renew(false)
}

const events = ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove', 'scroll']
onMounted(() => {
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('hnieoj:session')
    channel.onmessage = ({ data }: MessageEvent<SessionWindow>) => {
      const active = current.value
      if (active && data.uid === active.uid && data.expires === active.expires && data.idle > active.idle)
        current.value = data
    }
  }
  void tick()
  timer = window.setInterval(tick, 1000)
  for (const name of events) window.addEventListener(name, activity, { capture: true, passive: true })
})
onUnmounted(() => {
  channel?.close()
  clearInterval(timer)
  for (const name of events) window.removeEventListener(name, activity, true)
})
</script>
