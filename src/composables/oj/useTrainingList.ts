import { onScopeDispose, ref } from 'vue'
import { api, message, query } from '@/utils/api'
import type { Activity } from '@/utils/dto'

export interface TrainingSheet {
  id: string
  title: string
  type: 'OFFICIAL' | 'USER'
  completion: number
  acCount: number
  totalCount: number
  favoriteCount: number
  rating: number
  ratingCount: number
  creator: string
}

export function useTrainingList() {
  const tableData = ref<TrainingSheet[]>([])
  const loading = ref(false)
  const total = ref(0)
  const page = ref(1)
  const pageSize = ref(20)

  const searchParams = ref({
    keyword: '',
    type: 'OFFICIAL' as 'OFFICIAL' | 'USER',
  })

  let controller: AbortController | undefined
  let requestSeq = 0
  let debounceTimer: ReturnType<typeof setTimeout> | undefined
  let disposed = false

  const clearPendingSearch = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = undefined
    }
  }

  const fetchTrainingSheets = async () => {
    if (disposed) return
    clearPendingSearch()
    controller?.abort()
    const current = new AbortController()
    controller = current
    const seq = ++requestSeq
    loading.value = true

    try {
      const url =
        '/activities' +
        query({
          kind: 'training',
          page: page.value,
          size: pageSize.value,
          q: searchParams.value.keyword.trim(),
          scope: searchParams.value.type,
          paged: 1,
        })
      const res = await api<{ rows: Activity[]; total: number }>(url, undefined, 'GET', current.signal)
      if (current.signal.aborted || seq !== requestSeq) return

      tableData.value = res.rows.map((a) => ({
        id: String(a.id),
        title: a.title,
        type: a.scope === 'USER' ? 'USER' : 'OFFICIAL',
        acCount: a.solved,
        totalCount: a.count,
        completion: Math.round((100 * a.solved) / Math.max(1, a.count)),
        favoriteCount: a.favorites,
        rating: a.rating ?? 0,
        ratingCount: a.ratingCount ?? 0,
        creator: a.source || a.author || '—',
      }))
      total.value = res.total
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

  const handlePageChange = (p: number) => {
    if (p === page.value) return
    page.value = p
    void fetchTrainingSheets()
  }

  const handleSearch = (immediate = false) => {
    clearPendingSearch()
    page.value = 1
    if (immediate) {
      void fetchTrainingSheets()
      return
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = undefined
      void fetchTrainingSheets()
    }, 120)
  }

  const toggleType = (type: 'OFFICIAL' | 'USER') => {
    if (searchParams.value.type === type) return
    searchParams.value.type = type
    handleSearch(true)
  }

  onScopeDispose(() => {
    disposed = true
    clearPendingSearch()
    controller?.abort()
  })

  return {
    tableData,
    loading,
    total,
    page,
    pageSize,
    searchParams,
    fetchTrainingSheets,
    handlePageChange,
    handleSearch,
    toggleType,
  }
}
