import { pageData } from '@/utils/api'
import { languages, pending, type Submission as Result } from '@/utils/dto'
import { useUserStore } from '@/stores/userStore'
import { getCachedUserName, rememberUserName, resolveUserNames } from '@/utils/userNameCache'
import { onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { formatFullTime } from '@/composables/useTime'

// 提交记录接口
export interface Submission {
  id: string // Run ID
  userId: string // 系统自增用户 ID (用于跳转 /user/:uid)
  studentId: string // 学号 / 登录账号 (展示在 SID 列)
  username: string // 显示名称 / 姓名 (展示在 Name 列)
  accountType?: 'personal' | 'team'
  problemId: string // 题目 ID
  problemTitle: string // 题目名称
  status: string // 判题状态
  language: string // 语言
  time: string // 耗时 (如 15 ms)
  memory: string // 内存 (如 1464 KiB)
  submitTime: string // 提交时间
  contestId?: string // 比赛 ID (可选)
}

export function useStatusList() {
  const route = useRoute()
  const router = useRouter()
  const userStore = useUserStore()

  const loading = ref(false)
  const error = ref('')
  const listData = ref<Submission[]>([])
  const total = ref(0)
  const page = ref(1)
  const pageSize = ref(20)

  // 筛选表单
  const filters = ref({
    problem: String(route.query.pid || ''), // 题目 ID
    user: String(route.query.user || ''), // 学号或用户名
    language: null as string | null,
    status: null as string | null,
  })

  // 获取 URL 中的比赛/活动 ID（同时兼容 activity 与 cid）
  const contestId = ref(String(route.query.activity || route.query.cid || ''))

  let timer: number | undefined
  let revision = 0
  onUnmounted(() => {
    revision++
    clearTimeout(timer)
  })

  const fetchStatus = async (silent = false) => {
    clearTimeout(timer)
    const version = ++revision
    const f = filters.value
    if (!silent) {
      loading.value = true
    }
    error.value = ''

    try {
      const res = await pageData<Result>('/submissions', {
        problem: f.problem.trim(),
        username: f.user.trim(),
        status: f.status || '',
        language: f.language || '',
        page: page.value,
        size: pageSize.value,
        activity: contestId.value,
      })
      if (version !== revision) return

      if (userStore.userInfo.id && userStore.userInfo.name) {
        rememberUserName(userStore.userInfo.id, userStore.userInfo.name)
      }

      listData.value = res.rows.map((s) => {
        const uid = String(s.userId)
        return {
          id: String(s.id),
          userId: uid,
          studentId: s.username,
          username: getCachedUserName(uid) || s.username,
          accountType: s.accountType,
          problemId: s.problem,
          problemTitle: s.title,
          status: s.status,
          language: languages[s.language] || s.language,
          time: s.time + ' ms',
          memory: s.memory + ' KiB',
          submitTime: formatFullTime(new Date(s.created * 1000)),
          contestId: s.activity ? String(s.activity) : undefined,
        }
      })
      total.value = res.total

      if (res.rows.some((r) => pending(r.status))) {
        timer = window.setTimeout(() => {
          void fetchStatus(true)
        }, 2500)
      }

      if (res.rows.length > 0) {
        void resolveUserNames(
          res.rows.map((s) => ({ userId: String(s.userId), fallback: s.username })),
          {
            restricted: userStore.isNavRestricted,
            selfId: userStore.userInfo.id,
            selfName: userStore.userInfo.name,
          },
        ).then((nameMap) => {
          if (version !== revision) return
          let changed = false
          const next = listData.value.map((row) => {
            const resolved = nameMap[row.userId]
            if (resolved && resolved !== row.username) {
              changed = true
              return { ...row, username: resolved }
            }
            return row
          })
          if (changed) {
            listData.value = next
          }
        })
      }
    } catch (err) {
      if (version !== revision) return
      if (!silent) {
        error.value = (err as Error).message || '加载评测状态失败'
      }
    } finally {
      if (version === revision && !silent) {
        loading.value = false
      }
    }
  }

  const handlePageChange = (p: number) => {
    page.value = p
    void fetchStatus()
  }

  const handlePageSizeChange = (size: number) => {
    pageSize.value = size
    page.value = 1
    void fetchStatus()
  }

  const handleSearch = () => {
    page.value = 1
    void fetchStatus()
  }

  const handleRefresh = () => {
    void fetchStatus()
  }

  const resetFilters = () => {
    filters.value.problem = ''
    filters.value.user = ''
    filters.value.language = null
    filters.value.status = null
    page.value = 1
    void fetchStatus()
  }

  const clearContestFilter = () => {
    contestId.value = ''
    page.value = 1
    const nextQuery = { ...route.query }
    delete nextQuery.activity
    delete nextQuery.cid
    void router.replace({ query: nextQuery })
  }

  // 监听路由参数变化（如从题目页、用户面板或比赛切回普通列表）
  watch(
    () => [
      String(route.query.activity || route.query.cid || ''),
      String(route.query.pid || ''),
      String(route.query.user || ''),
    ],
    ([newCid, newPid, newUser], [oldCid, oldPid, oldUser]) => {
      if (newCid === oldCid && newPid === oldPid && newUser === oldUser) return
      contestId.value = newCid || ''
      filters.value.problem = newPid || ''
      filters.value.user = newUser || ''
      page.value = 1
      void fetchStatus()
    },
  )

  return {
    loading,
    error,
    listData,
    total,
    page,
    pageSize,
    filters,
    contestId,
    fetchStatus,
    handlePageChange,
    handlePageSizeChange,
    handleSearch,
    handleRefresh,
    resetFilters,
    clearContestFilter,
  }
}
