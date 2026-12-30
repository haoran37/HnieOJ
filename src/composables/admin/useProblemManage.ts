import { ref, reactive, h, watch } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NTag, NSpace, useMessage, NPopconfirm, type DataTableColumns } from 'naive-ui'
import { api, downloadBlob, confirmAction, pageData, useAction } from '@/utils/api'
import { useUserStore } from '@/stores/userStore'
import { date, levels, type ProblemRow } from '@/utils/dto'
import { getDifficultyBadgeStyle, resolveDifficultyRating } from '@/utils/difficulty'

export type AdminProblemTableRow = ProblemRow & {
  problemId: string
  author: string
  createTime: string
  type: string
  auth: number
}

export function useProblemManage() {
  const router = useRouter()
  const userStore = useUserStore()
  const message = useMessage()

  const showImportModal = ref(false)
  const showExportModal = ref(false)
  const searchKeyword = ref('')
  const visibility = ref('')
  const selectedRows = ref<Array<string | number>>([])
  const loading = ref(false)
  const error = ref('')

  const tableData = ref<AdminProblemTableRow[]>([])

  const pagination = reactive({
    page: 1,
    pageSize: 10,
    itemCount: 0,
    onChange: (page: number) => {
      pagination.page = page
      void fetchProblems()
    },
    onUpdatePageSize: (pageSize: number) => {
      pagination.pageSize = pageSize
      pagination.page = 1
      void fetchProblems()
    },
  })

  const { busy, run } = useAction()
  function rows(items: ProblemRow[]): AdminProblemTableRow[] {
    return items.map((p) => ({
      ...p,
      problemId: p.id,
      author: p.uploader,
      createTime: date(p.updated),
      type: p.mode,
      auth: p.public ? 1 : 2,
    }))
  }
  let listRequest = 0
  async function fetchProblems() {
    const request = ++listRequest
    selectedRows.value = []
    loading.value = true
    error.value = ''
    try {
      const res = await pageData<ProblemRow>('/admin/problems', {
        page: pagination.page,
        size: pagination.pageSize,
        q: searchKeyword.value.trim(),
        visibility: visibility.value,
      })
      if (request !== listRequest) return
      const lastPage = Math.max(1, Math.ceil(res.total / pagination.pageSize))
      if (pagination.page > lastPage) {
        pagination.page = lastPage
        await fetchProblems()
        return
      }
      tableData.value = rows(res.rows)
      pagination.itemCount = res.total
    } catch (err) {
      if (request === listRequest) {
        error.value = (err as Error).message || '加载题目列表失败'
      }
    } finally {
      if (request === listRequest) loading.value = false
    }
  }

  void fetchProblems()

  const handleSearch = () => {
    pagination.page = 1
    void fetchProblems()
  }

  function setVisibility(value: string) {
    visibility.value = value
    handleSearch()
  }

  function updateVisibility(target: boolean) {
    const ids = selectedRows.value.map(String)
    if (!ids.length || busy.value) return
    const verb = target ? '公开' : '设为私有'
    confirmAction(verb + '题目', '确认将所选 ' + ids.length + ' 道题目' + verb + '？', () =>
      run(async () => {
        const result = await api<{ count: number }>('/admin/problem-visibility', { ids, public: target }, 'PUT')
        await fetchProblems()
        message.success('已更新 ' + result.count + ' 道题目')
      }),
    )
  }

  const handleDelete = (row: AdminProblemTableRow) =>
    run(async () => {
      await api('/admin/problems/' + row.id, undefined, 'DELETE')
      await fetchProblems()
    }, '题目已删除')

  function deleteSelected() {
    const ids = selectedRows.value.map(String)
    if (!ids.length || busy.value) return
    confirmAction('批量删除题目', `确认删除选中的 ${ids.length} 道题目及其资源吗？`, () =>
      run(async () => {
        const { count } = await api<{ count: number }>('/admin/problems', { ids }, 'DELETE')
        await fetchProblems()
        message.success('已删除 ' + count + ' 道题目')
      }),
    )
  }

  async function downloadPackage(ids: string[]) {
    const response = await fetch('/api/admin/problems/export', {
      method: 'POST',
      headers: { 'X-OJ-Request': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw Error(body?.error || '题包导出失败')
    }
    downloadBlob(ids.length === 1 ? ids[0] + '.zip' : 'hnieoj-problems.zip', await response.blob())
  }
  const handleExportSingle = (row: AdminProblemTableRow) =>
    run(() => downloadPackage([row.id]))
  const importProblems = (event: Event) => {
    const picker = event.target as HTMLInputElement
    const file = picker.files?.[0]
    picker.value = ''
    if (!file) return
    run(async () => {
      const result = await api<{ count: number }>('/admin/problems/import', file)
      message.success('已导入 ' + result.count + ' 道题目')
      showImportModal.value = false
      await fetchProblems()
    })
  }

  const columns: DataTableColumns<AdminProblemTableRow> = [
    { type: 'selection' },
    {
      title: 'PID',
      key: 'problemId',
      width: 106,
      render(row) {
        return h(
          'a',
          {
            href: `/problem/${row.problemId}`,
            target: '_blank',
            class: 'oj-link oj-mono oj-tabular',
          },
          row.problemId,
        )
      },
    },
    {
      title: '标题',
      key: 'title',
      minWidth: 220,
      ellipsis: { tooltip: true },
    },
    {
      title: '难度',
      key: 'difficulty',
      width: 112,
      align: 'center',
      render(row) {
        const label = levels[row.difficulty] || '未知'
        const rating = resolveDifficultyRating(row.difficulty, row.difficultyRating)
        return h(
          NTag,
          { color: getDifficultyBadgeStyle(label), size: 'small', style: { fontWeight: 600 } },
          {
            default: () => [
              h('span', label),
              rating != null
                ? h(
                    'span',
                    {
                      class: 'oj-mono oj-tabular',
                      style: { marginLeft: '4px', opacity: 0.85, fontSize: '11.5px', fontWeight: 500 },
                    },
                    String(rating),
                  )
                : null,
            ],
          },
        )
      },
    },
    {
      title: '创建者',
      key: 'author',
      width: 120,
      ellipsis: { tooltip: true },
      render: (row) => row.author || '-',
    },
    {
      title: '更新时间',
      key: 'createTime',
      width: 164,
      render: (row) => h('span', { class: 'oj-tabular' }, row.createTime),
    },
    {
      title: '类型',
      key: 'type',
      width: 104,
      align: 'center',
      render(row) {
        const typeMap: Record<
          string,
          { text: string; type: 'info' | 'warning' | 'success' | 'error' | 'default' }
        > = {
          default: { text: '普通判题', type: 'info' },
          spj: { text: '特殊判题', type: 'warning' },
          interactive: { text: '交互判题', type: 'success' },
          remote: { text: '远程判题', type: 'error' },
        }
        const config = typeMap[row.type] || { text: row.type, type: 'default' }
        return h(NTag, { type: config.type, size: 'small', bordered: false }, { default: () => config.text })
      },
    },
    {
      title: '状态',
      key: 'auth',
      width: 82,
      align: 'center',
      render(row) {
        const statusMap: Record<
          number,
          { text: string; type: 'success' | 'warning' | 'error' | 'default' }
        > = {
          1: { text: '公开', type: 'success' },
          2: { text: '私有', type: 'warning' },
        }
        const status = statusMap[row.auth] || { text: '未知', type: 'default' }
        return h(NTag, { type: status.type, size: 'small', bordered: false }, { default: () => status.text })
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 184,
      fixed: 'right',
      render(row) {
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
                  onClick: () => router.push({ name: 'AdminProblemEdit', params: { id: row.id } }),
                },
                { default: () => '编辑' },
              ),
              h(
                NButton,
                {
                  size: 'tiny',
                  type: 'warning',
                  secondary: true,
                  onClick: () => handleExportSingle(row),
                },
                { default: () => '导出' },
              ),
              ...(userStore.isAdmin
                ? [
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
                              disabled: busy.value,
                            },
                            { default: () => '删除' },
                          ),
                        default: () => '确定删除该题目吗？',
                      },
                    ),
                  ]
                : []),
            ],
          },
        )
      },
    },
  ]

  // 导出相关
  const exportSearchKeyword = ref('')
  const exportTableData = ref<AdminProblemTableRow[]>([])
  const exportColumns: DataTableColumns<AdminProblemTableRow> = [
    { type: 'selection' },
    { title: 'PID', key: 'problemId', width: 110, render: (row) => h('span', { class: 'oj-mono' }, row.problemId) },
    { title: '标题', key: 'title', ellipsis: { tooltip: true } },
  ]
  const selectedExportRows = ref<string[]>([])

  watch(showExportModal, (val) => {
    if (val) {
      exportSearchKeyword.value = ''
      selectedExportRows.value = []
      exportTableData.value = []
      void handleExportSearch()
    }
  })

  const handleExportSearch = () =>
    run(async () => {
      const res = await pageData<ProblemRow>('/admin/problems', {
        q: exportSearchKeyword.value.trim(),
        size: 100,
      })
      exportTableData.value = rows(res.rows)
    })

  const handleExportSelection = (keys: Array<string | number>) => {
    selectedExportRows.value = keys.map(String)
  }

  const handleExport = () => {
    if (selectedExportRows.value.length === 0) {
      message.warning('请选择要导出的题目')
      return
    }
    run(async () => {
      await downloadPackage(selectedExportRows.value)
      showExportModal.value = false
      selectedExportRows.value = []
    })
  }

  return {
    importProblems,
    showImportModal,
    showExportModal,
    searchKeyword,
    visibility,
    selectedRows,
    busy,
    setVisibility,
    updateVisibility,
    canDelete: () => userStore.isAdmin,
    deleteSelected,
    loading,
    error,
    fetchProblems,
    tableData,
    pagination,
    columns,
    handleSearch,
    exportSearchKeyword,
    exportTableData,
    exportColumns,
    selectedExportRows,
    handleExportSearch,
    handleExportSelection,
    handleExport,
  }
}
