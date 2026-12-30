import { onScopeDispose, ref } from 'vue'
import { api, message } from '@/utils/api'
import type { ActivityDetail } from '@/utils/dto'
import { levels } from '@/utils/dto'
import type { TrainingProblemItem } from './useTrainingDetail'

export function useTrainingProblems() {
  const loading = ref(false)
  const allProblems = ref<TrainingProblemItem[]>([])
  const tableData = ref<TrainingProblemItem[]>([])
  const total = ref(0)
  const page = ref(1)
  const pageSize = ref(20)
  const loadedTrainingId = ref('')

  let controller: AbortController | undefined
  let disposed = false

  const slicePage = () => {
    const start = (page.value - 1) * pageSize.value
    tableData.value = allProblems.value.slice(start, start + pageSize.value)
  }

  const fetchProblemsInTraining = async (id: string, force = false) => {
    if (!id || disposed) return
    if (!force && loadedTrainingId.value === id && allProblems.value.length > 0) {
      slicePage()
      return
    }
    controller?.abort()
    const current = new AbortController()
    controller = current
    loading.value = true

    try {
      const { problems = [] } = await api<ActivityDetail>(
        '/activities/' + encodeURIComponent(id),
        undefined,
        'GET',
        current.signal,
      )
      if (current.signal.aborted) return

      allProblems.value = problems.map((p) => ({
        id: p.id,
        title: p.title,
        tags: p.tags || [],
        difficulty: levels[p.difficulty] || '',
        difficultyRating: p.difficultyRating,
        accepted: p.accepted,
        submitted: p.submitted,
        total: p.submitted,
        passRate: p.submitted ? Math.round((p.accepted * 100) / p.submitted) : 0,
        rate: p.submitted ? ((p.accepted / p.submitted) * 100).toFixed(1) + '%' : '—',
        displayId: p.displayId,
        color: p.color,
        score: p.score,
        solved: p.solved,
      }))
      total.value = allProblems.value.length
      loadedTrainingId.value = id
      slicePage()
    } catch (err) {
      if (!current.signal.aborted) {
        message.error((err as Error).message)
      }
    } finally {
      if (!current.signal.aborted) {
        loading.value = false
      }
    }
  }

  const handlePageChange = (p: number, trainingId: string) => {
    page.value = p
    if (loadedTrainingId.value === trainingId) {
      slicePage()
      return
    }
    void fetchProblemsInTraining(trainingId)
  }

  onScopeDispose(() => {
    disposed = true
    controller?.abort()
  })

  return {
    loading,
    tableData,
    total,
    page,
    pageSize,
    fetchProblemsInTraining,
    handlePageChange,
  }
}
