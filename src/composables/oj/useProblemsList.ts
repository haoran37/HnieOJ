import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { ProblemSearchParams } from '@/types/problem'
import { levels, type ProblemRow } from '@/utils/dto'
import { message, query, useData } from '@/utils/api'

export function useProblemsList() {
  const router = useRouter()
  const route = useRoute()
  const pageSize = 30
  const page = computed(() => Math.max(1, Math.floor(Number(route.query.page) || 1)))
  const searchParams = computed<ProblemSearchParams>(() => {
    const q = route.query
    return {
      keyword: String(q.q || ''),
      tags: [q.tagName].flat().filter((tag): tag is string => !!tag),
      source: String(q.source || '').split(',').filter(Boolean),
      difficulty: levels[Number(q.difficulty)] || '',
      searchInContent: q.full === '1',
    }
  })
  const { data, loading, error, reload } = useData<{ rows: ProblemRow[]; total: number }>(
    () => {
      const f = searchParams.value
      return '/problems' + query({
        paged: 1, page: page.value, size: pageSize,
        q: f.keyword, tagName: f.tags, source: f.source.join(','),
        difficulty: levels.indexOf(f.difficulty), full: Number(f.searchInContent),
      })
    },
    undefined,
    { keepPrevious: true },
  )
  watch(error, (value) => { if (value) message.error(value) })
  const total = computed(() => data.value?.total ?? 0)
  const tableData = computed(() =>
    (data.value?.rows ?? []).map((r) => ({
      ...r,
      difficulty: levels[r.difficulty] || '',
      difficultyRating: r.difficultyRating,
      passRate: r.total ? Math.round((r.accepted * 100) / r.total) : 0,
      rate: r.total ? ((r.accepted / r.total) * 100).toFixed(1) + '%' : '—',
    })),
  )

  function updateSearch(f: ProblemSearchParams) {
    const next = {
      ...route.query, page: undefined, q: f.keyword.trim() || undefined,
      full: f.searchInContent ? '1' : undefined,
      difficulty: levels.indexOf(f.difficulty) || undefined,
      source: f.source.join(',') || undefined, tagName: f.tags.length ? f.tags : undefined,
    }
    if (router.resolve({ query: next }).fullPath === route.fullPath) void reload()
    else void router.replace({ query: next })
  }

  function handlePageChange(targetPage: number) {
    void router.replace({ query: { ...route.query, page: targetPage } })
  }

  return {
    tableData,
    loading,
    total,
    page,
    pageSize,
    searchParams,
    updateSearch,
    handlePageChange,
  }
}
