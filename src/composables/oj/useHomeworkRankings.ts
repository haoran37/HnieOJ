import { useData } from '@/utils/api'
import type { ActivityDetail } from '@/utils/dto'
import { computed } from 'vue'

export interface ProblemResult {
  accepted: boolean
  first: boolean
  score: number
  elapsedSeconds: number
  wrongAttempts: number
}

export interface StudentRank {
  id: string
  name: string
  studentId?: string
  totalScore: number
  solved: number
  penalty: number
  problems: Record<string, ProblemResult>
}

export function useHomeworkRankings(id: () => string) {
  const { data, loading, error, reload } = useData<ActivityDetail>(() =>
    '/activities/' + encodeURIComponent(id()),
  )
  const rule = computed(() => data.value?.activity.rule)
  const activity = computed(() => data.value?.activity)
  const myRankKey = computed(() => data.value?.myRankKey ?? '')
  const canExport = computed(() => data.value?.stats !== undefined)
  const boardVisible = computed(() => data.value?.board !== undefined)
  const columns = computed(() => (data.value?.problems ?? []).map(({ id, displayId }, index) => {
    let label = ''
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
      label = String.fromCharCode(65 + (n - 1) % 26) + label
    }
    return { id, title: displayId && displayId !== id ? displayId : label }
  }))
  const rawRankData = computed<StudentRank[]>(() => (data.value?.board ?? []).map((row) => {
    const problems = Object.fromEntries(Object.entries(row.results).map(([id, score]) => [
      id, {
        accepted: !!row.solved[id],
        first: !!row.first[id],
        score,
        elapsedSeconds: row.times[id] ?? 0,
        wrongAttempts: row.wrong[id] ?? 0,
      },
    ]))
    const ac = Object.values(problems).filter((result) => result.accepted)
    return {
      id: row.key ?? row.name,
      name: row.studentName || row.name,
      studentId: row.username,
      totalScore: row.score,
      solved: ac.length,
      penalty: ac.reduce((sum, result) =>
        sum + Math.floor(result.elapsedSeconds / 60) + 20 * result.wrongAttempts, 0),
      problems,
    }
  }))
  return { loading, error, reload, rule, activity, myRankKey, canExport, boardVisible, columns, rawRankData }
}
