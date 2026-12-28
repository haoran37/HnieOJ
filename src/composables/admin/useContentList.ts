import { computed, ref, watch } from 'vue'
import { api, query, useData } from '@/utils/api'
import type { Post } from '@/utils/dto'

export const publicationOptions = [
  { label: '全部状态', value: '' },
  { label: '未公开', value: 'hidden' },
  { label: '待生效', value: 'scheduled' },
  { label: '生效中', value: 'visible' },
  { label: '已过期', value: 'expired' },
]

export function useContentList(kind: 'announcement', initialSize: number) {
  const keyword = ref('')
  const searchTerm = ref('')
  const state = ref('')
  const page = ref(1)
  const pageSize = ref(initialSize)

  watch([state, searchTerm, pageSize], () => {
    page.value = 1
  }, { flush: 'sync' })

  const { data, error, loading, reload } = useData<{ rows: Post[]; total: number }>(
    () =>
      '/posts' +
      query({
        kind,
        manage: 1,
        paged: 1,
        q: searchTerm.value,
        state: state.value,
        page: page.value,
        size: pageSize.value,
      }),
    undefined,
    { keepPrevious: true },
  )

  const total = computed(() => data.value?.total ?? 0)

  const pagination = computed(() => ({
    page: page.value,
    pageSize: pageSize.value,
    itemCount: total.value,
    onChange: (value: number) => {
      page.value = value
    },
    onUpdatePageSize: (value: number) => {
      pageSize.value = value
      page.value = 1
    },
  }))

  async function refresh() {
    await reload()
    if (!data.value) return
    page.value = Math.min(page.value, Math.max(1, Math.ceil(data.value.total / pageSize.value)))
  }

  async function search() {
    const term = keyword.value.trim()
    if (term === searchTerm.value && page.value === 1) await refresh()
    else {
      page.value = 1
      searchTerm.value = term
    }
  }

  async function setPublished(id: string, published: boolean) {
    await api('/admin/posts/' + id + '/publication', { published }, 'PUT')
    await refresh()
  }

  return {
    data,
    error,
    loading,
    page,
    pageSize,
    total,
    pagination,
    keyword,
    state,
    search,
    refresh,
    setPublished,
  }
}
