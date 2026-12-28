import { api } from '@/utils/api'
import { languages, pending, type Submission } from '@/utils/dto'
import { formatFullTime } from '@/composables/useTime'
import { useUserStore } from '@/stores/userStore'
import { getCachedUserName, rememberUserName, resolveUserNames } from '@/utils/userNameCache'
import { onUnmounted, ref } from 'vue'
import type { MessageApi } from 'naive-ui'

export interface TestPoint {
  id: number
  status: string
  score: number
  time: string
  memory: string
}

export interface StatusDetail {
  id: string
  problemId: string
  problemTitle: string
  author: string // 学号 / 登录账号
  authorName: string // 显示名称 / 姓名
  authorId: string // 系统自增用户 ID (用于 /user/:uid)
  language: string
  status: string
  score: number
  timeUsed: string
  memoryUsed: string
  submitTime: string
  judgeTime: string
  codeLength: string
  code: string
  codeVisible: boolean
  casesVisible: boolean
  isPending: boolean
  compilerOutput?: string // 编译器或判题附加信息
  testPoints: TestPoint[]
}

export function useStatusDetail() {
  const loading = ref(false)
  const rejudging = ref(false)
  const hasLoaded = ref(false)
  const error = ref('')
  const errorStatus = ref<'403' | '404' | '500'>('404')
  const detail = ref<StatusDetail | null>(null)

  const session = useUserStore()
  let timer: number | undefined
  let revision = 0
  let active = true

  onUnmounted(() => {
    active = false
    revision++
    clearTimeout(timer)
  })

  const fetchStatusDetail = async (runId: string, options?: { silent?: boolean }) => {
    clearTimeout(timer)
    const version = ++revision
    const silent = Boolean(options?.silent)

    if (!silent) {
      loading.value = true
      if (detail.value?.id !== runId) {
        hasLoaded.value = false
        detail.value = null
      }
      error.value = ''
    }

    try {
      const s = await api<Submission>('/submissions/' + encodeURIComponent(runId))
      if (!active || version !== revision) return

      const uid = String(s.userId)
      if (session.userInfo.id && session.userInfo.name) {
        rememberUserName(session.userInfo.id, session.userInfo.name)
      }
      const isPending = pending(s.status)
      const codeVisible = typeof s.code === 'string'
      const casesVisible = Array.isArray(s.cases)

      detail.value = {
        id: String(s.id || runId),
        problemId: s.problem,
        problemTitle: s.title,
        author: s.username,
        authorName: getCachedUserName(uid) || s.username,
        authorId: uid,
        language: languages[s.language] || s.language,
        status: s.status,
        score: s.score,
        timeUsed: s.time + ' ms',
        memoryUsed: s.memory + ' KiB',
        submitTime: formatFullTime(new Date(s.created * 1000)),
        judgeTime: isPending ? '评测中' : s.judged ? formatFullTime(new Date(s.judged * 1000)) : '—',
        codeLength: s.size + ' Bytes',
        code: codeVisible ? s.code || '' : '',
        codeVisible,
        casesVisible,
        isPending,
        compilerOutput: s.message || undefined,
        testPoints: (s.cases || []).map((v, i) => ({
          id: i + 1,
          status: v.status,
          score: v.score,
          time: v.time + ' ms',
          memory: v.memory + ' KiB',
        })),
      }
      hasLoaded.value = true
      error.value = ''

      void resolveUserNames([{ userId: uid, fallback: s.username }], {
        restricted: session.isNavRestricted,
        selfId: session.userInfo.id,
        selfName: session.userInfo.name,
      }).then((nameMap) => {
        if (!active || version !== revision || !detail.value) return
        const resolved = nameMap[uid]
        if (resolved && resolved !== detail.value.authorName) {
          detail.value = { ...detail.value, authorName: resolved }
        }
      })

      if (isPending) {
        timer = window.setTimeout(() => {
          void fetchStatusDetail(runId, { silent: true })
        }, 1600)
      } else if (uid === session.userInfo.id && silent) {
        await session.refresh()
      }
    } catch (err) {
      if (!active || version !== revision) return
      if (!silent) {
        const status = (err as { status?: number })?.status
        errorStatus.value =
          status === 404 ? '404' : status === 403 || status === 401 ? '403' : '500'
        error.value = (err as Error).message || '无法加载提交记录'
        detail.value = null
        hasLoaded.value = true
      }
    } finally {
      if (active && version === revision && !silent) {
        loading.value = false
      }
    }
  }

  const rejudge = async (runId: string, message: MessageApi) => {
    if (rejudging.value) return
    rejudging.value = true
    try {
      await api('/admin/rejudge', { id: Number(runId) })
      message.success('已加入重判队列')
      await fetchStatusDetail(runId)
    } catch (err) {
      message.error((err as Error).message)
    } finally {
      rejudging.value = false
    }
  }

  return {
    loading,
    rejudging,
    hasLoaded,
    error,
    errorStatus,
    detail,
    fetchStatusDetail,
    rejudge,
  }
}
