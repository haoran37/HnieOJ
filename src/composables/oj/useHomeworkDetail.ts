import { api } from '@/utils/api'
import type { ActivityDetail } from '@/utils/dto'
import { ref } from 'vue'

export interface HomeworkDetail {
  id: string
  title: string
  rule: string
  type: string
  courseName: string
  beginTime: string
  deadline: string
  hasDeadline: boolean
  isPublic: boolean
  locked: boolean
  status: 'upcoming' | 'active' | 'ended'
  description: string
  // 仅教师/管理员可见
  stats?: {
    studentCount: number
    submittedCount: number
    averageScore: number
  }
}

export function useHomeworkDetail() {
  const loading = ref(false)
  const hasLoaded = ref(false)
  const loadError = ref('')
  const loadErrorStatus = ref<'403' | '404' | '500'>('404')
  const detail = ref<HomeworkDetail>({
    id: '',
    title: '',
    rule: 'OI',
    type: 'OI',
    courseName: '',
    beginTime: '',
    deadline: '',
    hasDeadline: true,
    isPublic: true,
    locked: false,
    status: 'active',
    description: '',
  })

  const fetchHomeworkDetail = async (id: string) => {
    loading.value = true
    loadError.value = ''
    try {
      const { activity: a, stats } = await api<ActivityDetail>('/activities/' + encodeURIComponent(id))
      const now = Date.now()
      const hasDeadline = Boolean(a.end && a.end > 0)
      detail.value = {
        id,
        title: a.title,
        rule: a.rule,
        type: a.rule,
        courseName: a.source || a.class || '',
        description: a.body,
        beginTime: new Date(a.start * 1000).toISOString(),
        deadline: new Date((hasDeadline ? a.end : 4102444800) * 1000).toISOString(),
        hasDeadline,
        isPublic: a.public,
        locked: a.locked,
        status:
          now < a.start * 1000 ? 'upcoming' : !hasDeadline || now < a.end * 1000 ? 'active' : 'ended',
        stats,
      }
      hasLoaded.value = true
    } catch (err) {
      const status = (err as { status?: number })?.status
      loadErrorStatus.value = status === 404 ? '404' : status === 403 || status === 401 ? '403' : '500'
      loadError.value = (err as Error).message || '无法加载作业详情'
    } finally {
      loading.value = false
    }
  }

  return { loading, hasLoaded, loadError, loadErrorStatus, detail, fetchHomeworkDetail }
}
