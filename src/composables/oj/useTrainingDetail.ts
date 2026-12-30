import { onScopeDispose, ref } from 'vue'
import { api, message } from '@/utils/api'
import type { ActivityDetail } from '@/utils/dto'
import { levels } from '@/utils/dto'
import type { ProblemRow } from '@/types/problem'

export interface TrainingProblemItem extends ProblemRow {
  displayId: string
  color: string
  score: number
  solved: boolean
}

export interface TrainingDetail {
  id: string
  title: string
  description: string
  problemCount: number
  solvedCount: number
  favoriteCount: number
  creator: string
  type: 'OFFICIAL' | 'USER'
  rating: number
  ratingCount: number
  myRating: number
  userProgress: number
  isFavorite: boolean
  locked: boolean
  joined: boolean
}

export function useTrainingDetail() {
  const loading = ref(false)
  const favoriteLoading = ref(false)
  const ratingLoading = ref(false)
  const problems = ref<TrainingProblemItem[]>([])

  const detail = ref<TrainingDetail>({
    id: '',
    title: '',
    description: '',
    problemCount: 0,
    solvedCount: 0,
    favoriteCount: 0,
    creator: '',
    type: 'OFFICIAL',
    rating: 0,
    ratingCount: 0,
    myRating: 0,
    userProgress: 0,
    isFavorite: false,
    locked: false,
    joined: false,
  })

  let controller: AbortController | undefined
  let requestSeq = 0
  let disposed = false

  const fetchTrainingDetail = async (id: string) => {
    if (!id || disposed) return
    controller?.abort()
    const current = new AbortController()
    controller = current
    const seq = ++requestSeq
    loading.value = true

    try {
      const { activity: a, problems: rawProblems = [] } = await api<ActivityDetail>(
        '/activities/' + encodeURIComponent(id),
        undefined,
        'GET',
        current.signal,
      )
      if (current.signal.aborted || seq !== requestSeq) return

      detail.value = {
        id: String(a.id),
        title: a.title,
        description: a.body,
        problemCount: a.count,
        solvedCount: a.solved,
        favoriteCount: a.favorites,
        creator: a.source || a.author || 'HNIEOJ',
        type: a.scope === 'USER' ? 'USER' : 'OFFICIAL',
        rating: a.rating ?? 0,
        ratingCount: a.ratingCount ?? 0,
        myRating: a.myRating ?? 0,
        isFavorite: a.favorite,
        userProgress: Math.round((100 * a.solved) / Math.max(a.count, 1)),
        locked: a.locked,
        joined: a.joined,
      }

      problems.value = rawProblems.map((p) => ({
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
    } catch (err) {
      if (!current.signal.aborted && seq === requestSeq) {
        message.error((err as Error).message)
      }
    } finally {
      if (!current.signal.aborted && seq === requestSeq) {
        loading.value = false
      }
    }
  }

  const toggleFavorite = async (): Promise<boolean | null> => {
    if (!detail.value.id || favoriteLoading.value) return null
    const nextFavorite = !detail.value.isFavorite
    favoriteLoading.value = true
    try {
      await api('/activities/' + encodeURIComponent(detail.value.id) + '/favorite', {
        favorite: nextFavorite,
      })
      detail.value.isFavorite = nextFavorite
      detail.value.favoriteCount = Math.max(
        0,
        detail.value.favoriteCount + (nextFavorite ? 1 : -1),
      )
      return nextFavorite
    } finally {
      favoriteLoading.value = false
    }
  }

  const submitRating = async (score: number) => {
    if (!detail.value.id || ratingLoading.value) return null
    ratingLoading.value = true
    try {
      const res = await api<{ rating: number; ratingCount: number; myRating: number }>(
        '/activities/' + encodeURIComponent(detail.value.id) + '/rating',
        { rating: score },
      )
      detail.value.rating = res.rating
      detail.value.ratingCount = res.ratingCount
      detail.value.myRating = res.myRating
      return res
    } finally {
      ratingLoading.value = false
    }
  }

  onScopeDispose(() => {
    disposed = true
    controller?.abort()
  })

  return {
    loading,
    favoriteLoading,
    ratingLoading,
    detail,
    problems,
    fetchTrainingDetail,
    toggleFavorite,
    submitRating,
  }
}
