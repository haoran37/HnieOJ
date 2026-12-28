import { computed, ref } from 'vue'
import { query, useData } from '@/utils/api'
import type { Activity } from '@/utils/dto'

export function useHomeworkList(
  filters: () => Record<string, string | undefined>,
  enabled: () => boolean = () => true,
) {
  const page = ref(1)
  const pageSize = ref(10)
  const { data, loading, error, reload } = useData<{ rows: Activity[]; total: number }>(
    () =>
      enabled()
        ? '/activities' +
          query({ ...filters(), kind: 'homework', paged: 1, page: page.value, size: pageSize.value })
        : '',
    undefined,
    { keepPrevious: true },
  )
  const total = computed(() => data.value?.total ?? 0)
  const listData = computed(() =>
    (data.value?.rows ?? []).map((a) => ({
      id: String(a.id),
      title: a.title,
      rule: a.rule,
      tags: [a.rule, ...(!a.public ? ['草稿'] : []), ...a.tags],
      source: a.source || '',
      legacyClass: a.class || '',
      classIds: a.classIds || [],
      classNames: a.classNames || [],
      beginTime: new Date(a.start * 1000).toISOString(),
      endTime: a.end ? new Date(a.end * 1000).toISOString() : '',
      count: a.count,
      solved: a.solved,
      isPublic: a.public,
      participantCount: a.participants,
    })),
  )
  return { loading, error, reload, listData, total, page, pageSize }
}
