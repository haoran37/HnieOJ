import { api } from '@/utils/api'
import type { ActivityDetail } from '@/utils/dto'
import { ref, computed } from 'vue'
import { useStatusTime, useTimer } from '@/composables/useTime'

export interface ContestDetail {
  id: string
  title: string
  beginTime: string
  endTime: string
  type: string
  creator: string
  source: string
  teamSize: number
  freeze: number
  participants: number
  joined: boolean
  locked: boolean
  isPublic: boolean
  eligible: boolean
  ipDenied: boolean
  scope: string
  accessMode: 'register' | 'password' | 'private'
  ipRestricted: boolean
  startTs: number
  endTs: number
  description: string
  canReadAnnouncements: boolean
}

export function useContestDetail() {
  const loading = ref(false)
  const loadError = ref('')
  const loadErrorStatus = ref<'403' | '404' | '500'>('404')
  const detail = ref<ContestDetail>({
    id: '',
    title: '',
    beginTime: '',
    endTime: '',
    type: 'ACM',
    creator: '',
    source: '',
    teamSize: 1,
    freeze: 0,
    participants: 0,
    joined: false,
    locked: false,
    isPublic: true,
    eligible: false,
    ipDenied: false,
    scope: 'INTERNAL',
    accessMode: 'register',
    ipRestricted: false,
    startTs: 0,
    endTs: 0,
    description: '',
    canReadAnnouncements: false,
  })

  const { now } = useTimer()

  const { contestStatus, timeText } = useStatusTime(
    () => detail.value.beginTime,
    () => detail.value.endTime,
  )

  const hasLoaded = computed(() =>
    Boolean(detail.value.id && detail.value.beginTime && detail.value.endTime),
  )

  const isFrozen = computed(() => {
    if (!detail.value.freeze || !detail.value.endTs) return false
    const current = now.value.getTime()
    const endMs = detail.value.endTs * 1000
    const freezeStartMs = endMs - detail.value.freeze * 60 * 1000
    return current >= freezeStartMs && current < endMs
  })

  const progressPercentage = computed(() => {
    if (!detail.value.beginTime || !detail.value.endTime) return 0

    const current = now.value.getTime()
    const start = new Date(detail.value.beginTime).getTime()
    const end = new Date(detail.value.endTime).getTime()
    const total = end - start

    if (total <= 0) return 100 // 避免除以0
    const elapsed = current - start

    if (elapsed < 0) return 0
    if (elapsed > total) return 100
    return (elapsed / total) * 100
  })

  const fetchContestDetail = async (id: string) => {
    loading.value = true
    loadError.value = ''
    detail.value.id = ''
    try {
      const res = await api<ActivityDetail>('/activities/' + id)
      const a = res.activity
      const accessMode =
        a.accessMode === 'private' || a.accessMode === 'password'
          ? a.accessMode
          : a.restricted
            ? 'private'
            : a.locked
              ? 'password'
              : 'register'
      detail.value = {
        id,
        title: a.title,
        beginTime: new Date(a.start * 1000).toISOString(),
        endTime: new Date(a.end * 1000).toISOString(),
        type: a.rule,
        creator: a.author || 'HNIEOJ',
        source: a.source || a.class || '',
        teamSize: a.teamSize || 1,
        freeze: a.freeze || 0,
        participants: a.participants || 0,
        joined: !!a.joined,
        locked: !!a.locked,
        isPublic: Boolean(a.public),
        eligible: Boolean(a.eligible),
        ipDenied: Boolean(res.ipDenied),
        scope: a.scope || 'INTERNAL',
        accessMode,
        ipRestricted: Boolean(a.ipRestricted),
        startTs: a.start || 0,
        endTs: a.end || 0,
        canReadAnnouncements: a.public && ((!a.locked && !a.restricted) || a.joined),
        description: a.body,
      }
    } catch (err) {
      const status = (err as { status?: number })?.status
      loadErrorStatus.value = status === 403 || status === 401 ? '403' : status === 404 ? '404' : '500'
      loadError.value = (err as Error).message || '比赛不存在或暂未开放'
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    loadError,
    loadErrorStatus,
    detail,
    hasLoaded,
    isFrozen,
    contestStatus,
    timeText,
    progressPercentage,
    fetchContestDetail,
  }
}
