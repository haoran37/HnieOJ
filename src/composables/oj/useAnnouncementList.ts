import { query, useData } from '@/utils/api'
import { type Post, date } from '@/utils/dto'
import { computed, ref, toValue, type MaybeRef } from 'vue'

export interface AnnouncementItem {
  id: string
  title: string
  author: string
  category: string
  createTime: string
  isTop: boolean
  viewCount: number
}

export function useAnnouncementList(search: MaybeRef<string> = '', size = 15) {
  const page = ref(1)
  const pageSize = ref(size)
  const { data, loading, error, reload } = useData<{ rows: Post[]; total: number }>(
    () =>
      '/posts' +
      query({
        kind: 'announcement',
        q: toValue(search),
        paged: 1,
        page: page.value,
        size: pageSize.value,
      }),
    undefined,
    { keepPrevious: true },
  )
  const announcements = computed<AnnouncementItem[]>(() =>
    (data.value?.rows ?? []).map((p) => ({
      id: String(p.id),
      title: p.title,
      author: p.author,
      category: p.category || 'NORMAL',
      createTime: date(p.created).split(' ')[0] || '',
      isTop: p.pinned,
      viewCount: p.views,
    })),
  )

  return {
    loading,
    error,
    reload,
    announcements,
    total: computed(() => data.value?.total ?? 0),
    page,
    pageSize,
  }
}
