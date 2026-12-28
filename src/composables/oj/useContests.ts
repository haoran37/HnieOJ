import { allPages, loadData } from '@/utils/api'
import type { Activity } from '@/utils/dto'
import { computed, ref } from 'vue'

export interface Contest {
  id: string
  title: string
  tags: string[]
  source: string
  beginTime: string // ISO string
  endTime: string // ISO string
  participantCount: number
  favorite: boolean
  link: string
  type: 'INTERNAL' | 'EXTERNAL' | 'USER' // 校内 | 校外 | 自主
}

export type ContestScope = 'INTERNAL' | 'EXTERNAL' | 'USER'

function dedupeTags(raw: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of raw) {
    const trimmed = item?.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(trimmed)
  }
  return result
}

function contestStatusBucket(a: Activity, now: number): number {
  const startMs = a.start * 1000
  const endMs = a.end * 1000
  if (startMs > now) return 1 // 未开始
  if (endMs > 0 && endMs <= now) return 2 // 已结束
  return 0 // 进行中
}

function sortActivities(rows: Activity[]): Activity[] {
  const now = Date.now()
  return [...rows].sort((a, b) => {
    const bucketA = contestStatusBucket(a, now)
    const bucketB = contestStatusBucket(b, now)
    if (bucketA !== bucketB) return bucketA - bucketB

    const startA = a.start * 1000
    const startB = b.start * 1000
    const endA = a.end * 1000
    const endB = b.end * 1000

    if (bucketA === 0) {
      // 进行中：最先结束排前，其次开始时间升序
      const effEndA = endA > 0 ? endA : Number.MAX_SAFE_INTEGER
      const effEndB = endB > 0 ? endB : Number.MAX_SAFE_INTEGER
      if (effEndA !== effEndB) return effEndA - effEndB
      if (startA !== startB) return startA - startB
    } else if (bucketA === 1) {
      // 未开始：最先开始排前，其次结束时间升序
      if (startA !== startB) return startA - startB
      if (endA !== endB) return endA - endB
    } else {
      // 已结束：最近结束排前，其次开始时间降序
      if (endA !== endB) return endB - endA
      if (startA !== startB) return startB - startA
    }
    return b.id - a.id
  })
}

export function useContests(initialTab: ContestScope = 'INTERNAL') {
  const loading = ref(false)
  const activeTab = ref<ContestScope>(initialTab)
  const page = ref(1)
  const pageSize = ref(10)
  const allContests = ref<Contest[]>([])
  let reqId = 0

  const total = computed(() => allContests.value.length)
  const contestList = computed(() => {
    const start = (page.value - 1) * pageSize.value
    return allContests.value.slice(start, start + pageSize.value)
  })

  const fetchContests = () => {
    const currentId = ++reqId
    return loadData(loading, async () => {
      const targetTab = activeTab.value
      const rows = await allPages<Activity>('/activities', {
        kind: 'contest',
        scope: targetTab,
      })
      if (currentId !== reqId) return
      const sorted = sortActivities(rows)
      allContests.value = sorted.map((a) => ({
        id: String(a.id),
        title: a.title,
        tags: dedupeTags([a.rule, a.teamSize > 1 ? '团队赛' : '个人赛', ...(a.tags || [])]),
        source: a.source || a.class || 'HNIEOJ',
        beginTime: new Date(a.start * 1000).toISOString(),
        endTime: new Date(a.end * 1000).toISOString(),
        link: a.link,
        favorite: a.favorite,
        participantCount: a.participants,
        type: targetTab,
      }))
    })
  }

  const handleTabChange = (tab: ContestScope) => {
    if (activeTab.value === tab && page.value === 1) return
    activeTab.value = tab
    page.value = 1
    fetchContests()
  }

  const handlePageChange = (p: number) => {
    page.value = p
  }

  return {
    loading,
    activeTab,
    page,
    pageSize,
    total,
    contestList,
    fetchContests,
    handleTabChange,
    handlePageChange,
  }
}
