import { api } from '@/utils/api'
import type { ActivityDetail } from '@/utils/dto'
import { ref } from 'vue'

export interface ScoreboardProblem {
  status: 'AC' | 'WA' | 'PENDING' | 'NONE'
  time: number // 秒
  score: number
  tryCount: number // 错误次数 (不含AC那次)
  isFirstAc: boolean // 是否一血
}

export interface RankItem {
  rank: number
  userId: string
  username: string
  name: string
  isTeam?: boolean
  members?: string[]
  solved: number
  totalScore: number
  penalty: number // 分钟
  problems: Record<string, ScoreboardProblem> // key是题目索引 0, 1, 2...
}

export function useContestScoreboard() {
  const loading = ref(false)
  const rankData = ref<RankItem[]>([])

  const oi = ref(false)
  const boardVisible = ref(false)
  const myRankKey = ref('')
  const labels = ref<Record<string, string>>({})
  const problemColors = ref<Record<string, string>>({})
  const counts = ref<Record<string, string>>({})
  const problemIds = ref<string[]>([])
  const freezeMinutes = ref(0)
  const contestStart = ref(0)
  const contestEnd = ref(0)
  const fetchScoreboard = async (id: string) => {
    loading.value = true
    try {
      const {
        activity,
        board: awaitedBoard,
        problems: items = [],
        myRankKey: serverRankKey = '',
      } = await api<ActivityDetail>('/activities/' + id + '/scoreboard')
      boardVisible.value = Array.isArray(awaitedBoard)
      myRankKey.value = serverRankKey
      labels.value = Object.fromEntries(
        items.filter((p) => p.displayId && p.displayId !== p.id).map((p) => [p.id, p.displayId]),
      )
      problemColors.value = Object.fromEntries(
        items.filter((p) => p.color && p.color.trim()).map((p) => [p.id, p.color.trim()]),
      )
      oi.value = activity.rule === 'OI'
      freezeMinutes.value = activity.freeze || 0
      contestStart.value = activity.start || 0
      contestEnd.value = activity.end || 0
      counts.value = Object.fromEntries(items.map((p) => [p.id, p.accepted + '/' + p.submitted]))
      problemIds.value = activity.items || []
      rankData.value = (awaitedBoard || []).map((r, i) => {
        const problems: Record<string, ScoreboardProblem> = {}
        problemIds.value.forEach((pid, j) => {
          const val = r.results[pid]
          const accepted = r.solved[pid]
          problems[j] = {
            status: val === undefined ? 'NONE' : accepted ? 'AC' : 'WA',
            tryCount: r.wrong[pid] || 0,
            time: r.times[pid] || 0,
            isFirstAc: !!r.first[pid],
            score: val || 0,
          }
        })
        const displayName = r.studentName || r.name
        const subUsername = r.username && r.username !== displayName ? r.username : ''
        return {
          rank: i + 1,
          userId: r.key || r.name,
          id: r.name,
          username: subUsername,
          studentId: r.username || r.name,
          name: displayName,
          isTeam: Boolean(r.isTeam),
          members: r.members || [],
          solved: Object.keys(r.solved).length,
          totalScore: r.score,
          penalty: r.penalty,
          problems,
        }
      })
    } catch {
      boardVisible.value = false
      rankData.value = []
      myRankKey.value = ''
    } finally {
      loading.value = false
    }
  }
  return {
    loading,
    oi,
    counts,
    boardVisible,
    myRankKey,
    labels,
    problemColors,
    problemIds,
    freezeMinutes,
    contestStart,
    contestEnd,
    rankData,
    fetchScoreboard,
  }
}
