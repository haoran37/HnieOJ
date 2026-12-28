import { computed, onScopeDispose, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { pageData, query, useData } from '@/utils/api'
import type { Post } from '@/utils/dto'
import type { PostPage } from '@/composables/oj/useDiscussDetail'

export const sizes = [10, 15, 20, 25]

export function useBoard() {
  const route = useRoute()
  const router = useRouter()
  const category = computed(() => {
    const value = route.query.category
    return value === 'Problem' || value === 'Site' ? value : 'All'
  })
  const sort = computed(() => (route.query.sort === 'Hot' ? 'Hot' : 'Latest'))
  const page = computed(() =>
    Math.max(1, Math.min(1_000_000, Math.floor(Number(route.query.page) || 1))),
  )
  const size = computed(() => sizes.find((n) => n === Number(route.query.size)) ?? 10)
  const keyword = computed(() => (typeof route.query.q === 'string' ? route.query.q : ''))
  const search = ref(keyword.value)
  let timer: number | undefined
  watch(keyword, (value) => {
    search.value = value
  })
  onScopeDispose(() => clearTimeout(timer))

  function update(changes: Record<string, string | undefined> = {}) {
    clearTimeout(timer)
    const q = search.value.trim()
    search.value = q
    void router.replace({
      query: { ...route.query, page: undefined, q: q || undefined, ...changes },
    })
  }
  function input(value: string) {
    search.value = value
    clearTimeout(timer)
    if (!value) update()
    else timer = window.setTimeout(() => update(), 300)
  }
  function reset() {
    search.value = ''
    update({ category: undefined, sort: undefined })
  }
  const { data, loading, error, reload } = useData<PostPage>(
    () =>
      '/posts' +
      query({
        kind: 'discuss',
        category: category.value,
        sort: sort.value,
        q: keyword.value,
        page: page.value,
        size: size.value,
        paged: 1,
      }),
    undefined,
    { keepPrevious: true },
  )

  // The API orders pinned topics first, then topics by descending ID.
  // Reuse the first page when possible. Bound additional requests on busy days.
  const total = ref<number>()
  const today = ref<string>('—')
  let disposed = false
  onScopeDispose(() => {
    disposed = true
  })
  async function countTopics(first?: PostPage) {
    const midnight = Math.floor((Date.now() / 1000 + 28800) / 86400) * 86400 - 28800
    const limit = first ? size.value : 20
    let count = 0
    for (let i = 1; i <= 3 && !disposed; i++) {
      const result =
        i === 1 && first
          ? first
          : await pageData<Post>('/posts', { kind: 'discuss', size: limit, page: i })
      total.value = result.total
      count += result.rows.filter((p) => p.created >= midnight).length
      if (result.total <= i * limit || result.rows.some((p) => !p.pinned && p.created < midnight)) {
        today.value = '+' + count
        return
      }
    }
    today.value = '≥' + count
  }
  watch(data, (result) => {
    if (!result) return
    const all = category.value === 'All' && !keyword.value
    if (all) total.value = result.total
    if (page.value > 1 && !result.rows.length) update()
  })
  watch(
    data,
    (result) => {
      const latest =
        category.value === 'All' && !keyword.value && sort.value === 'Latest' && page.value === 1
      void countTopics(latest ? result : undefined).catch(() => {
        today.value = '—'
      })
    },
    { once: true },
  )

  return {
    data,
    loading,
    error,
    reload,
    page,
    size,
    search,
    category,
    sort,
    total,
    today,
    input,
    update,
    reset,
  }
}
