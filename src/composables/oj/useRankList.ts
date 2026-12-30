import { query, useData } from '@/utils/api'
import type { Ranking } from '@/utils/dto'
import { computed, ref } from 'vue'

interface MetricRanking {
  rank: number
  release: number
  updated: number
  id: number
  username: string
  name: string
  class: string
  points: number
}

export interface RankUser {
  release?: number
  updated?: number
  uid: number
  rank: number
  studentId: string
  className: string
  name: string
  solved?: number
  submitted?: number
  acceptanceRate?: string
  duplicateRate?: string
  points?: number
}

export function useRankList(filters: () => Record<string, string | undefined>) {
  const page = ref(1)
  const pageSize = ref(20)
  const { data, loading, error, reload } = useData<{ rows: (Ranking | MetricRanking)[]; total: number }>(
    () => '/rank' + query({ ...filters(), paged: 1, page: page.value, size: pageSize.value }),
    undefined,
    { keepPrevious: true },
  )
  const percent = (count: number, total: number) =>
    (total ? (100 * count) / total : 0).toFixed(2) + '%'
  const listData = computed<RankUser[]>(() =>
    (data.value?.rows ?? []).map((user, index) => ({
      rank: 'rank' in user ? user.rank : (page.value - 1) * pageSize.value + index + 1,
      uid: user.id,
      studentId: user.username,
      className: user.class,
      name: user.name,
      ...('points' in user
        ? { points: user.points, release: user.release, updated: user.updated }
        : {
            solved: user.solved,
            submitted: user.total,
            acceptanceRate: percent(user.accepted, user.total),
            duplicateRate: percent(user.duplicate, user.total),
          }),
    })),
  )
  return {
    loading,
    error,
    reload,
    listData,
    total: computed(() => data.value?.total ?? 0),
    page,
    pageSize,
  }
}
