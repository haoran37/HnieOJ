import { api } from '@/utils/api'
import type { ActivityDetail } from '@/utils/dto'
import { useUserStore } from '@/stores/userStore'
import { ref } from 'vue'

export function useContestProblems() {
  const userStore = useUserStore()
  const loading = ref(false)
  const problems = ref<any[]>([])
  const blockedReason = ref('')
  const loadError = ref('')

  const fetchContestProblems = async (id: string) => {
    loading.value = true
    blockedReason.value = ''
    loadError.value = ''
    try {
      const result = await api<ActivityDetail>('/activities/' + id)
      const a = result.activity
      if (result.ipDenied) {
        problems.value = []
        blockedReason.value = '当前 IP 不在本场比赛允许访问范围内，暂不可查看赛题'
        return
      }
      if (!Array.isArray(result.problems)) {
        problems.value = []
        if (a.kind === 'homework') {
          if (a.start > 0 && a.start * 1000 > Date.now()) {
            blockedReason.value = '当前作业尚未开始，开始后开放题目列表'
          } else if (!userStore.isLogin) {
            blockedReason.value = '请先登录后查看作业题目'
          } else if (!a.classAllowed) {
            blockedReason.value = '当前作业仅面向指定行政班级开放'
          } else if (a.restricted && !a.eligible) {
            blockedReason.value = '您不在当前作业的限定学生名单中'
          } else if (a.locked && !a.joined) {
            blockedReason.value = '当前作业需要口令加入，请先在页面上方输入口令'
          } else {
            blockedReason.value = '当前账号暂不可查看作业题目'
          }
          return
        }
        if (a.start > 0 && a.start * 1000 > Date.now()) {
          blockedReason.value =
            a.kind === 'contest'
              ? '比赛尚未开始，开赛后开放题目列表'
              : '活动尚未开始，开始后开放题目列表'
        } else if (!userStore.isLogin) {
          blockedReason.value = '请先登录后查看题目列表'
        } else if (
          a.kind === 'contest' &&
          a.teamSize > 1 &&
          userStore.userInfo?.accountType !== 'team'
        ) {
          blockedReason.value = '本场为团队赛，仅限本场专属团队账号查看赛题'
        } else if (
          a.kind === 'contest' &&
          a.teamSize <= 1 &&
          userStore.userInfo?.accountType === 'team'
        ) {
          blockedReason.value = '本场为个人赛，团队账号无法查看赛题'
        } else if (a.kind === 'contest' && a.accessMode === 'private' && !a.eligible) {
          blockedReason.value = '当前账号不在本场比赛白名单内，暂不可查看赛题'
        } else if (a.kind === 'contest' && !a.joined) {
          blockedReason.value = '您尚未报名本场比赛，请先报名后再查看赛题'
        } else {
          blockedReason.value = '当前账号暂不可查看题目列表'
        }
        return
      }
      problems.value = result.problems
    } catch (err) {
      problems.value = []
      loadError.value = (err as Error).message || '加载题目列表失败'
    } finally {
      loading.value = false
    }
  }

  const getProblemIndex = (index: number) => {
    let res = ''
    let n = index
    do {
      res = String.fromCharCode((n % 26) + 65) + res
      n = Math.floor(n / 26) - 1
    } while (n >= 0)
    return res
  }

  return {
    loading,
    problems,
    blockedReason,
    loadError,
    fetchContestProblems,
    getProblemIndex,
  }
}
