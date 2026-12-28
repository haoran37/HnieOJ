import { ref, reactive, h } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NTag, NSpace, useMessage, NPopconfirm, type DataTableColumns } from 'naive-ui'
import { api, loadData as load } from '@/utils/api'
import {
  addProblem,
  addProblems,
  listActivities,
  readActivity,
  saveActivity,
  useActivityPublication,
} from './activity'

export function useTrainingManage() {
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
      void fetchTrainings()
    },
    onUpdatePageSize: (pageSize: number) => {
      pagination.pageSize = pageSize
      pagination.page = 1
      void fetchTrainings()
    },
  })

  let listReqId = 0
  const fetchTrainings = async () => {
    const req = ++listReqId
    loading.value = true
    error.value = ''
    try {
      const rows = await listActivities('training', searchKeyword.value.trim(), pagination)
      if (req !== listReqId) return
      tableData.value = rows
    } catch (err) {
      if (req === listReqId) {
        error.value = (err as Error).message || '加载题单列表失败'
      }
    } finally {
      if (req === listReqId) loading.value = false
    }
  }

  const handleSearch = () => {
    pagination.page = 1
    void fetchTrainings()
  }

  const handlePageChange = (page: number) => {
    pagination.page = page
    void fetchTrainings()
  }

  const handleDelete = (row: { id: number }) =>
    load(loading, async () => {
      await api('/admin/activities/' + row.id, undefined, 'DELETE')
      message.success('已删除')
      await fetchTrainings()
    })

  const publicationButton = useActivityPublication('题单', loading, fetchTrainings)

  const columns: DataTableColumns<any> = [
    {
      title: '编号',
      key: 'trainingId',
      width: 84,
      render: (row: any) => h('span', { class: 'oj-mono oj-tabular' }, row.trainingId),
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
            href: `/training/${row.trainingId}`,
            target: '_blank',
            class: 'oj-link',
            onClick: (e: Event) => {
              e.preventDefault()
              window.open(`/training/${row.trainingId}`, '_blank')
            },
          },
          row.title,
        )
      },
    },
    {
      title: '题目数',
      key: 'problemCount',
      width: 90,
      align: 'center',
      render: (row: any) => h('span', { class: 'oj-tabular' }, row.problemCount),
    },
    { title: '创建者', key: 'author', width: 120, ellipsis: { tooltip: true } },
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
      width: 190,
      fixed: 'right',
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
                  onClick: () => router.push({ name: 'AdminTrainingEdit', params: { id: row.id } }),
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
                  default: () => '确定删除该题单吗？',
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
    fetchTrainings,
  }
}

export function useTrainingForm() {
  const router = useRouter()
  const message = useMessage()
  const loading = ref(false)
  const hasLoaded = ref(false)
  const loadError = ref('')
  const loadErrorStatus = ref<'403' | '404' | '500'>('404')

  const formValue = reactive({
    title: '',
    permission: 'Public',
    trainingOrder: 0,
    tags: [] as string[],
    key: '',
    locked: false,
    accountList: [] as { uid: number; username: string }[],
    rule: 'ACM',
    type: 'Official',
    description: '',
    status: true,
    problems: [] as any[],
  })

  const typeOptions = [
    { label: '官方精选', value: 'Official' },
    { label: '用户分享', value: 'User' },
  ]

  const problemInput = ref('')

  const handleAddProblem = () => addProblem(problemInput, formValue.problems, loading)

  const handlePickProblems = (rows: Array<{ id: string; title: string; difficulty: number }>) => {
    const added = addProblems(rows, formValue.problems, false)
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

  const handleSubmit = (isEdit: boolean, id?: string, onSuccess?: () => void) =>
    load(loading, async () => {
      if (isEdit && !id) throw Error('缺少编号')
      await saveActivity('training', formValue, isEdit ? id : undefined)
      onSuccess?.()
      message.success('已保存')
      await router.push('/admin/training/list')
    })

  const loadData = async (id: string) => {
    loading.value = true
    hasLoaded.value = false
    loadError.value = ''
    try {
      Object.assign(formValue, await readActivity(id))
      hasLoaded.value = true
    } catch (err) {
      const status = (err as { status?: number })?.status
      loadErrorStatus.value = status === 404 ? '404' : status === 403 || status === 401 ? '403' : '500'
      loadError.value = (err as Error).message || '无法加载该题单'
    } finally {
      loading.value = false
    }
  }

  return {
    formValue,
    typeOptions,
    problemInput,
    loading,
    hasLoaded,
    loadError,
    loadErrorStatus,
    handleAddProblem,
    handlePickProblems,
    handleRemoveProblem,
    handleMoveUp,
    handleMoveDown,
    handleSubmit,
    loadData,
  }
}
