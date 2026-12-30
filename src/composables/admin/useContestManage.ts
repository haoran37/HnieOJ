import { formatFullTime } from '@/composables/useTime'
import { ref, reactive, h } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NTag, NSpace, useMessage, NPopconfirm, type DataTableColumns } from 'naive-ui'
import { api, loadData as load } from '@/utils/api'
import { addProblem, addProblems, listActivities, readActivity, saveActivity, useActivityPublication } from './activity'

const RULE_PRIORITY = new Map<string, number>([
  ['ACM', 0],
  ['OI', 1],
  ['IOI', 2],
  ['ICPC', 3],
  ['个人赛', 10],
  ['团队赛', 11],
])

const tagVisualWidth = (tag: string): number => {
  let width = 0
  for (const ch of tag) {
    width += ch.charCodeAt(0) > 127 ? 2 : 1
  }
  return width
}

function sortContestTags(rawTags: Array<{ name: string }> | undefined): string[] {
  const seen = new Set<string>()
  const unique: string[] = []
  for (const item of rawTags || []) {
    const trimmed = item?.name?.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(trimmed)
  }
  return unique.sort((a, b) => {
    const pa = RULE_PRIORITY.get(a.toUpperCase()) ?? RULE_PRIORITY.get(a) ?? 100
    const pb = RULE_PRIORITY.get(b.toUpperCase()) ?? RULE_PRIORITY.get(b) ?? 100
    if (pa !== pb) return pa - pb
    const widthDiff = tagVisualWidth(a) - tagVisualWidth(b)
    if (widthDiff !== 0) return widthDiff
    return a.localeCompare(b, 'zh-CN', { numeric: true })
  })
}

const NEUTRAL_TAG_COLOR = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

// 比赛列表逻辑
export function useContestList() {
  const router = useRouter()
  const message = useMessage()

  const loading = ref(false)
  const error = ref('')
  const tableData = ref<any[]>([])
  const searchKeyword = ref('')

  const pagination = reactive({
    page: 1,
    pageSize: 10,
    itemCount: 0,
    onChange: (page: number) => {
      pagination.page = page
      void fetchContests()
    },
    onUpdatePageSize: (pageSize: number) => {
      pagination.pageSize = pageSize
      pagination.page = 1
      void fetchContests()
    },
  })

  let listReqId = 0
  const fetchContests = async () => {
    const req = ++listReqId
    loading.value = true
    error.value = ''
    try {
      const rows = await listActivities('contest', searchKeyword.value.trim(), pagination)
      if (req !== listReqId) return
      tableData.value = rows
    } catch (err) {
      if (req === listReqId) {
        error.value = (err as Error).message || '加载比赛列表失败'
      }
    } finally {
      if (req === listReqId) loading.value = false
    }
  }

  const handleSearch = () => {
    pagination.page = 1
    fetchContests()
  }

  const handlePageChange = (page: number) => {
    pagination.page = page
    fetchContests()
  }

  const handleDelete = (row: { id: number }) =>
    load(loading, async () => {
      await api('/admin/activities/' + row.id, undefined, 'DELETE')
      message.success('已删除')
      await fetchContests()
    })

  const publicationButton = useActivityPublication('比赛', loading, fetchContests)

  const columns: DataTableColumns<any> = [
    {
      title: '编号',
      key: 'contestId',
      width: 92,
      fixed: 'left',
      render(row: any) {
        return h('span', { class: 'oj-mono oj-tabular', style: 'color: var(--oj-text-primary)' }, row.contestId)
      },
    },
    {
      title: '名称',
      key: 'title',
      minWidth: 300,
      render(row: any) {
        return h(
          'a',
          {
            href: `/contest/${row.contestId}`,
            target: '_blank',
            style: 'color: var(--oj-color-primary); text-decoration: none; cursor: pointer;',
            onClick: (e: Event) => {
              e.preventDefault()
              window.open(`/contest/${row.contestId}`, '_blank')
            },
          },
          row.title,
        )
      },
    },
    {
      title: '开始时间-结束时间',
      key: 'time',
      width: 215,
      render(row) {
        return h('div', { style: 'display: flex; flex-direction: column; gap: 2px; font-size: 12.5px;' }, [
          h('div', { style: 'display: flex; align-items: center; gap: 4px;' }, [
            h('span', { style: 'color: var(--oj-text-tertiary); width: 28px; flex-shrink: 0;' }, '开始'),
            h('span', { class: 'oj-mono oj-tabular', style: 'color: var(--oj-text-secondary);' }, formatFullTime(row.startTime)),
          ]),
          h('div', { style: 'display: flex; align-items: center; gap: 4px;' }, [
            h('span', { style: 'color: var(--oj-text-tertiary); width: 28px; flex-shrink: 0;' }, '截止'),
            h('span', { class: 'oj-mono oj-tabular', style: 'color: var(--oj-text-secondary);' }, formatFullTime(row.endTime)),
          ]),
        ])
      },
    },
    {
      title: '标签',
      key: 'tags',
      width: 200,
      render(row: any) {
        const sorted = sortContestTags(row.tags)
        return h(
          NSpace,
          { size: 4 },
          {
            default: () =>
              sorted.map((name) =>
                h(
                  NTag,
                  {
                    size: 'small',
                    color: NEUTRAL_TAG_COLOR,
                    style: {
                      height: '20px',
                      lineHeight: '20px',
                      padding: '0 6px',
                      fontSize: '11.5px',
                      fontWeight: '400',
                    },
                  },
                  { default: () => name },
                ),
              ),
          },
        )
      },
    },
    { title: '来源', key: 'source', width: 170 },
    { title: '创建者', key: 'author', width: 160 },
    {
      title: '权限模式',
      key: 'accessMode',
      width: 112,
      render(row: any) {
        if (row.auth === 'External') {
          return h(NTag, { size: 'small', bordered: false }, { default: () => '校外链接' })
        }
        const meta: Record<string, { label: string; type: 'info' | 'warning' | 'default' }> = {
          register: { label: '公开报名', type: 'info' },
          password: { label: '口令报名', type: 'warning' },
          private: { label: '私有白名单', type: 'default' },
        }
        const m = meta[row.accessMode] || meta.register
        return h(
          NTag,
          { size: 'small', type: m.type, bordered: false },
          { default: () => m.label },
        )
      },
    },
    {
      title: '状态',
      key: 'status',
      width: 82,
      render(row: any) {
        return h(
          NTag,
          { type: row.status ? 'success' : 'default', size: 'small', bordered: false },
          { default: () => (row.status ? '发布' : '草稿') },
        )
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 268,
      fixed: 'right' as const,
      render(row: any) {
        return h(
          NSpace,
          { size: 6 },
          {
            default: () => [
              h(
                NButton,
                {
                  size: 'tiny',
                  type: 'primary',
                  secondary: true,
                  onClick: () => router.push({ name: 'AdminContestEdit', params: { id: row.id } }),
                },
                { default: () => '编辑' },
              ),
              publicationButton(row),
              row.scope !== 'EXTERNAL' && row.end > 0 && row.end * 1000 <= Date.now()
                ? h(NButton, {
                    size: 'tiny', secondary: true, type: 'info',
                    onClick: () => router.push({ name: 'AdminSimilarity', params: { id: row.id } }),
                  }, { default: () => '赛后查重' })
                : null,
              h(
                NPopconfirm,
                {
                  onPositiveClick: () => handleDelete(row),
                  positiveButtonProps: { type: 'error' },
                  style: { maxWidth: '300px' },
                },
                {
                  trigger: () =>
                    h(
                      NButton,
                      {
                        size: 'tiny',
                        type: 'error',
                        secondary: true,
                      },
                      { default: () => '删除' },
                    ),
                  default: () =>
                    '确定永久删除该比赛吗？删除后无法恢复，关联的本场专属账号及白名单配置将一并清理（已有提交的比赛不可删除）。',
                },
              ),
            ],
          },
        )
      },
    },
  ]

  return {
    loading,
    error,
    tableData,
    pagination,
    columns,
    searchKeyword,
    handleSearch,
    handlePageChange,
    fetchContests,
  }
}

// 比赛表单逻辑（添加/编辑）
export function useContestForm() {
  const router = useRouter()
  const message = useMessage()
  const loading = ref(false)
  const loadError = ref('')

  const formValue = reactive({
    title: '',
    key: '',
    locked: false,
    freeze: 0,
    freezeEnabled: false,
    rankPrivate: false,
    autoSimilarityCheck: false,
    ratingEnabled: false,
    ratingLocked: false,
    ratingMaterials: '',
    rankName: 'username',
    teamSize: 1,
    teamMode: 'single' as 'single' | 'team',
    auth: 'Internal' as 'Internal' | 'External' | 'User',
    type: 'ACM', // ACM or IOI
    accessMode: 'register' as 'register' | 'password' | 'private',
    ipRestricted: false,
    ipWhitelistText: '',
    permission: 'Public',
    source: '',
    customTags: [] as string[],
    status: true,
    timeRange: null as [number, number] | null,
    description: '',
    link: '',
    problems: [] as any[],
    accountList: [] as any[],
  })

  const clientIp = ref('')

  const typeOptions = [
    { label: 'ACM 赛制', value: 'ACM' },
    { label: 'OI 赛制', value: 'IOI' },
  ]

  const authOptions = [
    { label: '校内比赛', value: 'Internal' },
    { label: '自主创建赛（暂未开放）', value: 'User', disabled: true },
    { label: '校外比赛', value: 'External' },
  ]

  const permissionOptions = [
    { label: '公开报名', value: 'register' },
    { label: '口令报名', value: 'password' },
    { label: '私有白名单', value: 'private' },
  ]

  const problemInput = ref('')

  const handleAddAccount = (input: string, contestId = 0) =>
    load(loading, async () => {
      const wantType = formValue.teamMode === 'team' ? 'team' : 'personal'
      const params = new URLSearchParams({
        q: input.trim(),
        accountType: wantType,
      })
      if (contestId > 0) params.set('contestId', String(contestId))
      const account = await api<{
        uid: number
        username: string
        name?: string
        accountType?: 'personal' | 'team'
        type?: 'Personal' | 'Team'
        contestId?: number
        state?: string
        contestBatch?: string
        teamMembers?: { id: number; username: string; name: string }[]
      }>('/admin/participant?' + params.toString())
      if (formValue.accountList.some((a) => String(a.uid) === String(account.uid)))
        return message.warning('账号已存在')
      formValue.accountList.push(account)
    })

  const handleAddAccounts = (
    accounts: Array<{
      uid: number | string
      username: string
      name?: string
      accountType?: 'personal' | 'team'
      type?: 'Personal' | 'Team'
      contestId?: number
      state?: string
      contestBatch?: string
      teamMembers?: { id: number; username: string; name: string }[]
    }>,
  ) => {
    const existing = new Set(formValue.accountList.map((a) => String(a.uid)))
    for (const acc of accounts) {
      if (existing.has(String(acc.uid))) continue
      existing.add(String(acc.uid))
      formValue.accountList.push(acc)
    }
  }

  const handleClearAccounts = () => {
    formValue.accountList.splice(0, formValue.accountList.length)
  }

  const handleRemoveAccount = (index: number) => {
    formValue.accountList.splice(index, 1)
  }

  const handleAddProblem = () => addProblem(problemInput, formValue.problems, loading, true)

  const handlePickProblems = (rows: Array<{ id: string; title: string; difficulty: number }>) => {
    const added = addProblems(rows, formValue.problems, true)
    if (added > 0) {
      message.success(`已添加 ${added} 道题目`)
    }
  }

  const handleRemoveProblem = (index: number) => {
    formValue.problems.splice(index, 1)
  }

  const handleMoveUp = (index: number) => {
    if (index > 0) {
      const temp = formValue.problems[index]
      formValue.problems[index] = formValue.problems[index - 1]
      formValue.problems[index - 1] = temp
    }
  }

  const handleMoveDown = (index: number) => {
    if (index < formValue.problems.length - 1) {
      const temp = formValue.problems[index]
      formValue.problems[index] = formValue.problems[index + 1]
      formValue.problems[index + 1] = temp
    }
  }

  const handleSubmit = (
    isEdit: boolean,
    id?: string,
    onBeforeRedirect?: () => void,
    onCreatedWithAccounts?: (res: {
      id: number
      batchTag?: string
      createdAccounts: Array<{
        uid: number
        username: string
        name: string
        password: string
        accountType: 'personal' | 'team'
        type: 'Personal' | 'Team'
        teamMembers?: { id: number; username: string; name: string }[]
      }>
    }) => void,
  ) =>
    load(loading, async () => {
      if (isEdit && !id) throw Error('缺少编号')
      const res = await saveActivity('contest', formValue, isEdit ? id : undefined)
      onBeforeRedirect?.()
      if (res?.createdAccounts?.length && onCreatedWithAccounts) {
        message.success(`比赛已创建，共生成 ${res.createdAccounts.length} 个账号`)
        onCreatedWithAccounts({
          id: res.id,
          batchTag: res.batchTag,
          createdAccounts: res.createdAccounts,
        })
        return res.id
      }
      message.success('已保存')
      await router.push('/admin/contest/list')
      return res?.id
    })

  const loadClientIp = async () => {
    try {
      const cfg = await api<{ clientIp?: string }>('/admin/config')
      clientIp.value = cfg.clientIp || ''
    } catch {
      // ignore non-admin teachers unable to read /admin/config
    }
  }

  const loadData = async (id: string): Promise<boolean> => {
    loadError.value = ''
    loading.value = true
    try {
      Object.assign(formValue, await readActivity(id))
      return true
    } catch (err) {
      loadError.value = (err as Error).message || '比赛不存在或无权编辑'
      return false
    } finally {
      loading.value = false
    }
  }

  return {
    formValue,
    clientIp,
    loadClientIp,
    typeOptions,
    authOptions,
    permissionOptions,
    problemInput,
    loading,
    loadError,
    handleAddProblem,
    handlePickProblems,
    handleRemoveProblem,
    handleMoveUp,
    handleMoveDown,
    handleAddAccount,
    handleAddAccounts,
    handleClearAccounts,
    handleRemoveAccount,
    handleSubmit,
    loadData,
  }
}
