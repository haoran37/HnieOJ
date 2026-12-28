import { ref, reactive, h, computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  NButton,
  NTag,
  NSpace,
  NTooltip,
  useMessage,
  NPopconfirm,
  type DataTableColumns,
} from 'naive-ui'
import { api, loadData as load } from '@/utils/api'
import { formatFullTime } from '@/composables/useTime'
import { useClassFilters } from '@/composables/oj/useClassFilters'
import {
  addProblem,
  addProblems,
  listActivities,
  readActivity,
  saveActivity,
  useActivityPublication,
} from './activity'

// --- 类型定义 ---
export interface OptionNode {
  label: string
  value: string
  disabled?: boolean
}

export interface TeachingClassGroup {
  id: string
  collegeId: string
  college: string
  name: string
  grade: string
}

const RULE_PRIORITY = new Map<string, number>([
  ['OI', 0],
  ['IOI', 1],
  ['ACM', 2],
])

const NEUTRAL_TAG_COLOR = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

const tagVisualWidth = (tag: string): number => {
  let width = 0
  for (const ch of tag) {
    width += ch.charCodeAt(0) > 127 ? 2 : 1
  }
  return width
}

function sortHomeworkTags(rule: string | undefined, rawTags: Array<{ name: string }> | undefined): string[] {
  const seen = new Set<string>()
  const unique: string[] = []
  const push = (raw?: string) => {
    const trimmed = raw?.trim()
    if (!trimmed) return
    const key = trimmed.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    unique.push(trimmed)
  }
  push(rule)
  for (const item of rawTags || []) {
    push(item?.name)
  }
  return unique.sort((a, b) => {
    const pa = RULE_PRIORITY.get(a.toUpperCase()) ?? 100
    const pb = RULE_PRIORITY.get(b.toUpperCase()) ?? 100
    if (pa !== pb) return pa - pb
    const widthDiff = tagVisualWidth(a) - tagVisualWidth(b)
    if (widthDiff !== 0) return widthDiff
    return a.localeCompare(b, 'zh-CN', { numeric: true })
  })
}

const NEUTRAL_TAG_STYLE = {
  height: '20px',
  lineHeight: '20px',
  padding: '0 6px',
  fontSize: '11.5px',
  fontWeight: '400',
}

// --- 作业列表逻辑 ---
export function useHomeworkList() {
  const router = useRouter()
  const message = useMessage()

  const loading = ref(false)
  const error = ref('')
  const tableData = ref<any[]>([])
  const searchKeyword = ref('')
  const statusFilter = ref<string | null>(null)

  const {
    collegeId,
    grade,
    classId,
    colleges,
    grades,
    classes,
    selectCollege,
    selectGrade,
    loading: collegesLoading,
    gradesLoading,
    classesLoading,
  } = useClassFilters({ endpoint: () => '/admin/teaching-classes' })

  const pagination = reactive({
    page: 1,
    pageSize: 10,
    itemCount: 0,
    onChange: (page: number) => {
      pagination.page = page
      void fetchHomeworks()
    },
    onUpdatePageSize: (pageSize: number) => {
      pagination.pageSize = pageSize
      pagination.page = 1
      void fetchHomeworks()
    },
  })

  let listReqId = 0
  const fetchHomeworks = async () => {
    const req = ++listReqId
    loading.value = true
    error.value = ''
    try {
      const rows = await listActivities('homework', searchKeyword.value.trim(), pagination, {
        collegeId: collegeId.value || undefined,
        grade: grade.value || undefined,
        classId: classId.value || undefined,
        status: statusFilter.value || undefined,
      })
      if (req !== listReqId) return
      tableData.value = rows
    } catch (err) {
      if (req === listReqId) {
        error.value = (err as Error).message || '加载作业列表失败'
      }
    } finally {
      if (req === listReqId) loading.value = false
    }
  }

  const handleSearch = () => {
    pagination.page = 1
    fetchHomeworks()
  }

  const handleCollegeChange = (value: string | null) => {
    selectCollege(value)
    pagination.page = 1
    fetchHomeworks()
  }

  const handleGradeChange = (value: string | null) => {
    selectGrade(value)
    pagination.page = 1
    fetchHomeworks()
  }

  const handleClassChange = (value: string | null) => {
    classId.value = value
    pagination.page = 1
    fetchHomeworks()
  }

  const handleFilterChange = () => {
    pagination.page = 1
    fetchHomeworks()
  }

  const resetFilters = () => {
    searchKeyword.value = ''
    statusFilter.value = null
    selectCollege(null)
    pagination.page = 1
    fetchHomeworks()
  }

  const handleDelete = (row: { id: number }) =>
    load(loading, async () => {
      await api('/admin/activities/' + row.id, undefined, 'DELETE')
      message.success('已删除')
      await fetchHomeworks()
    })

  const publicationButton = useActivityPublication('作业', loading, fetchHomeworks)

  const resolveClassText = (row: { classNames?: string[]; class?: string }) => {
    if (Array.isArray(row.classNames) && row.classNames.length > 0) {
      return row.classNames.join('、')
    }
    return row.class || '公开 / 未指定'
  }

  const columns: DataTableColumns<any> = [
    {
      title: '编号',
      key: 'homeworkId',
      width: 78,
      render(row: any) {
        return h('span', { class: 'oj-mono oj-tabular', style: 'color: var(--oj-text-primary);' }, row.homeworkId)
      },
    },
    {
      title: '名称',
      key: 'title',
      minWidth: 220,
      className: 'col-title',
      ellipsis: { tooltip: true },
      render(row: any) {
        return h(
          'a',
          {
            href: `/homework/${row.homeworkId}`,
            target: '_blank',
            class: 'homework-title-link',
            onClick: (e: Event) => {
              e.preventDefault()
              window.open(`/homework/${row.homeworkId}`, '_blank')
            },
          },
          row.title,
        )
      },
    },
    {
      title: '目标班级',
      key: 'classIds',
      width: 170,
      className: 'col-secondary',
      ellipsis: { tooltip: true },
      render(row: any) {
        return resolveClassText(row)
      },
    },
    {
      title: '起止时间',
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
      width: 196,
      render(row: any) {
        const sorted = sortHomeworkTags(row.rule, row.tags)
        const visible = sorted.slice(0, 3)
        const hidden = sorted.slice(3)
        return h(
          NSpace,
          { size: 4 },
          {
            default: () => [
              ...visible.map((name) =>
                h(
                  NTag,
                  { size: 'small', color: NEUTRAL_TAG_COLOR, style: NEUTRAL_TAG_STYLE },
                  { default: () => name },
                ),
              ),
              ...(hidden.length > 0
                ? [
                    h(
                      NTooltip,
                      { trigger: 'hover' },
                      {
                        trigger: () =>
                          h(
                            NTag,
                            {
                              size: 'small',
                              color: NEUTRAL_TAG_COLOR,
                              style: { ...NEUTRAL_TAG_STYLE, cursor: 'default' },
                            },
                            { default: () => `+${hidden.length}` },
                          ),
                        default: () => hidden.join(' / '),
                      },
                    ),
                  ]
                : []),
            ],
          },
        )
      },
    },
    {
      title: '来源',
      key: 'source',
      width: 140,
      className: 'col-secondary',
      ellipsis: { tooltip: true },
      render(row: any) {
        return row.source || '—'
      },
    },
    {
      title: '创建者',
      key: 'author',
      width: 112,
      className: 'col-secondary',
      ellipsis: { tooltip: true },
      render(row: any) {
        return row.author || '—'
      },
    },
    {
      title: '状态',
      key: 'status',
      width: 86,
      align: 'center',
      render(row: any) {
        return h(
          NTag,
          { type: row.status ? 'success' : 'default', bordered: false, size: 'small' },
          { default: () => (row.status ? '已发布' : '未发布') },
        )
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 210,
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
                  onClick: () => router.push({ name: 'AdminHomeworkEdit', params: { id: row.id } }),
                },
                { default: () => '编辑' },
              ),
              publicationButton(row),
              h(
                NPopconfirm,
                {
                  onPositiveClick: () => handleDelete(row),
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
                  default: () => '确定永久删除该作业吗？删除后无法恢复；若已有学生提交记录则无法删除，建议先撤下。',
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
    statusFilter,
    collegeId,
    grade,
    classId,
    colleges,
    grades,
    classes,
    collegesLoading,
    gradesLoading,
    classesLoading,
    handleSearch,
    handleCollegeChange,
    handleGradeChange,
    handleClassChange,
    handleFilterChange,
    resetFilters,
    fetchHomeworks,
  }
}

// --- 作业表单逻辑（添加/编辑） ---
export function useHomeworkForm() {
  const router = useRouter()
  const message = useMessage()
  const loading = ref(false)
  const hasLoaded = ref(false)
  const loadError = ref('')
  const loadErrorStatus = ref<'403' | '404' | '500'>('404')

  const defaultFormValue = () => ({
    title: '',
    source: '',
    status: true,
    rule: 'OI' as 'OI' | 'ACM',
    rankPrivate: false,
    timeRange: null as [number, number] | null,
    tags: [] as string[],
    description: '',
    // 学生范围
    targetClassIds: [] as string[],
    legacyClass: '',
    accountNames: '',
    // 题目列表
    problems: [] as any[],
  })

  const formValue = reactive(defaultFormValue())

  const allClasses = ref<TeachingClassGroup[]>([])
  const classSearchKeyword = ref('')

  // 学生选择相关状态（管理员或班级较多时使用）
  const studentSelectState = reactive({
    colleges: [] as OptionNode[],
    majors: [] as OptionNode[],
    classes: [] as OptionNode[],

    filterCollegeId: null as string | null,
    filterMajorId: null as string | null,
  })

  const classMap = computed(() => {
    const map = new Map<string, TeachingClassGroup>()
    for (const g of allClasses.value) {
      map.set(g.id, g)
    }
    return map
  })

  const selectedClassList = computed(() =>
    formValue.targetClassIds.map((id) => {
      const g = classMap.value.get(id)
      return {
        value: id,
        label: g ? `${g.name}（${g.college} · ${g.grade}级）` : id,
      }
    }),
  )

  const filteredCascadeClasses = computed(() => {
    const q = classSearchKeyword.value.trim().toLowerCase()
    const base = studentSelectState.filterMajorId
      ? studentSelectState.classes
      : q
        ? allClasses.value.map((g) => ({
            value: g.id,
            label: `${g.name}（${g.college} · ${g.grade}级）`,
          }))
        : []
    if (!q) return base
    return base.filter((opt) => opt.label.toLowerCase().includes(q))
  })

  const handleRemoveClass = (id: string) => {
    const index = formValue.targetClassIds.indexOf(id)
    if (index > -1) {
      formValue.targetClassIds.splice(index, 1)
    }
  }

  const handleToggleAllClasses = (checked: boolean) => {
    if (checked) {
      formValue.targetClassIds = allClasses.value.map((g) => g.id)
    } else {
      formValue.targetClassIds = []
    }
  }

  const problemInput = ref('')

  const nodes = (values: string[]) =>
    Array.from(new Set(values), (value) => ({ value, label: value }))

  const fetchColleges = async () => {
    const groups = await api<TeachingClassGroup[]>('/admin/teaching-classes')
    allClasses.value = groups
    studentSelectState.colleges = Array.from(
      new Map(
        groups.map((g) => [g.collegeId, { value: g.collegeId, label: g.college }]),
      ).values(),
    )
  }

  const fetchMajors = (college: string | null) => {
    studentSelectState.majors = nodes(
      allClasses.value.filter((g) => g.collegeId === college).map((g) => g.grade),
    )
    studentSelectState.filterMajorId = null
    studentSelectState.classes = []
  }

  const fetchClasses = (grade: string | null) => {
    studentSelectState.classes = allClasses.value
      .filter((g) => g.grade === grade && g.collegeId === studentSelectState.filterCollegeId)
      .map((g) => ({ value: g.id, label: g.name }))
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

  const resetForm = () => {
    Object.assign(formValue, defaultFormValue())
    problemInput.value = ''
    classSearchKeyword.value = ''
    studentSelectState.filterCollegeId = null
    studentSelectState.filterMajorId = null
    studentSelectState.majors = []
    studentSelectState.classes = []
  }

  const loadForCreate = async () => {
    loading.value = true
    loadError.value = ''
    try {
      await fetchColleges()
      hasLoaded.value = true
    } catch (err) {
      message.error((err as Error).message || '加载班级目录失败')
    } finally {
      loading.value = false
    }
  }

  const loadForEdit = async (id: string) => {
    loading.value = true
    hasLoaded.value = false
    loadError.value = ''
    try {
      const [, data] = await Promise.all([fetchColleges(), readActivity(id)])
      Object.assign(formValue, defaultFormValue(), data)
      hasLoaded.value = true
    } catch (err) {
      const status = (err as { status?: number })?.status
      loadErrorStatus.value = status === 404 ? '404' : status === 403 || status === 401 ? '403' : '500'
      loadError.value = (err as Error).message || '无法加载该作业'
    } finally {
      loading.value = false
    }
  }

  const handleSubmit = async (isEdit: boolean, id?: string): Promise<boolean> => {
    if (loading.value) return false
    if (!formValue.title.trim()) {
      message.warning('请输入作业名称')
      return false
    }
    if (!formValue.timeRange) {
      message.warning('请选择作业起止时间')
      return false
    }
    if (formValue.timeRange[1] <= formValue.timeRange[0]) {
      message.warning('截止时间必须晚于开始时间')
      return false
    }
    if (formValue.problems.length === 0) {
      message.warning('请至少添加一道作业题目')
      return false
    }
    if (isEdit && !id) {
      message.error('缺少作业编号')
      return false
    }
    loading.value = true
    try {
      await saveActivity('homework', formValue, isEdit ? id : undefined)
      message.success(isEdit ? '已保存修改' : '作业已创建')
      return true
    } catch (err) {
      message.error((err as Error).message || '保存失败')
      return false
    } finally {
      loading.value = false
    }
  }

  const goToList = () => router.push('/admin/homework/list')

  return {
    formValue,
    allClasses,
    classSearchKeyword,
    studentSelectState,
    filteredCascadeClasses,
    selectedClassList,
    problemInput,
    loading,
    hasLoaded,
    loadError,
    loadErrorStatus,
    fetchColleges,
    fetchMajors,
    fetchClasses,
    handleRemoveClass,
    handleToggleAllClasses,
    handleAddProblem,
    handlePickProblems,
    handleRemoveProblem,
    handleMoveUp,
    handleMoveDown,
    resetForm,
    loadForCreate,
    loadForEdit,
    handleSubmit,
    goToList,
  }
}
