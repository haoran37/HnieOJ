import { api, allPages, loadData } from '@/utils/api'
import type { Review } from '@/utils/dto'
import { ref, reactive, computed, watch } from 'vue'
import { useMessage, useDialog } from 'naive-ui'

export interface AchievementApplication {
  id: string
  uid: string
  username: string
  college: string
  class: string
  title: string
  fileUrl: string
  fileType: 'image' | 'pdf'
  description: string
  status: 'pending' | 'approved' | 'rejected' | 'revoked'
  submitTime: number
}

export function useAchievementManage() {
  const message = useMessage()
  const dialog = useDialog()

  const loading = ref(false)
  const error = ref('')
  const submitting = ref(false)
  const selectedIds = ref<string[]>([])
  const showRejectModal = ref(false)
  const rejectReason = ref('')
  const currentRejectId = ref<string | null>(null)

  const showFileModal = ref(false)
  const previewFileUrl = ref('')
  const previewFileType = ref<'image' | 'pdf'>('image')

  const filters = reactive({
    keyword: '',
    status: null as string | null,
    college: null as string | null,
  })

  const pagination = reactive({
    page: 1,
    pageSize: 10,
    showSizePicker: true,
    pageSizes: [10, 20, 50],
    onChange: (page: number) => {
      pagination.page = page
    },
    onUpdatePageSize: (pageSize: number) => {
      pagination.pageSize = pageSize
      pagination.page = 1
    },
  })

  const list = ref<AchievementApplication[]>([])
  const refresh = async () => {
    error.value = ''
    try {
      const requests = await allPages<Review>('/requests', { all: 1, kind: 'award' })
      list.value = requests.map((r) => ({
        id: String(r.id),
        uid: String(r.uid),
        username: r.username,
        college: r.college,
        class: r.class,
        title: r.title,
        fileUrl: r.file ? '/api/resources/' + r.file : '',
        fileType: r.mime === 'application/pdf' ? 'pdf' : 'image',
        description: r.body,
        status: r.state as AchievementApplication['status'],
        submitTime: r.created * 1000,
      }))
    } catch (err) {
      error.value = (err as Error).message || '加载成就申请失败'
    }
  }
  loadData(loading, refresh)

  const statusOptions = [
    { label: '待处理', value: 'pending' },
    { label: '通过', value: 'approved' },
    { label: '打回', value: 'rejected' },
    { label: '已撤销', value: 'revoked' },
  ]

  const collegeOptions = computed(() =>
    Array.from(new Set(list.value.map((r) => r.college).filter(Boolean)), (value) => ({
      label: value,
      value,
    })),
  )
  const filteredList = computed(() => {
    return list.value.filter((item) => {
      if (filters.keyword) {
        const kw = filters.keyword.toLowerCase()
        if (
          !item.username.toLowerCase().includes(kw) &&
          !item.uid.includes(kw) &&
          !item.title.toLowerCase().includes(kw)
        ) {
          return false
        }
      }
      if (filters.status && item.status !== filters.status) return false
      if (filters.college && item.college !== filters.college) return false
      return true
    })
  })

  const totalCount = computed(() => filteredList.value.length)
  const paginatedList = computed(() => {
    const start = (pagination.page - 1) * pagination.pageSize
    return filteredList.value.slice(start, start + pagination.pageSize)
  })

  watch(
    () => [filters.keyword, filters.status, filters.college],
    () => {
      pagination.page = 1
    },
  )
  watch(totalCount, (total) => {
    const lastPage = Math.max(1, Math.ceil(total / pagination.pageSize))
    if (pagination.page > lastPage) pagination.page = lastPage
  })

  const resetFilters = () => {
    filters.keyword = ''
    filters.status = null
    filters.college = null
  }

  const handlePreview = (row: AchievementApplication) => {
    if (!row.fileUrl) return dialog.info({ title: row.title, content: row.description || '无附件' })
    previewFileUrl.value = row.fileUrl
    previewFileType.value = row.fileType
    showFileModal.value = true
  }
  const review = (ids: string[], approve = true) =>
    loadData(submitting, async () => {
      if (!ids.length) return message.warning('请选择待审核申请')
      try {
        await api(
          '/admin/requests/batch',
          {
            ids: ids.map(Number),
            approve,
            reason: approve ? '' : rejectReason.value,
          },
          'PUT',
        )
        message.success('已审核')
        selectedIds.value = []
        showRejectModal.value = false
      } finally {
        await refresh()
      }
    })
  const handleApprove = (row: AchievementApplication) => review([row.id])
  const openRejectModal = (row: AchievementApplication) => {
    currentRejectId.value = row.id
    rejectReason.value = ''
    showRejectModal.value = true
  }
  const handleRejectSubmit = () => review([currentRejectId.value!], false)
  const handleBatchApprove = () =>
    dialog.warning({
      title: '通过申请',
      content: '确认通过选中的成就申请？',
      positiveText: '确认',
      negativeText: '取消',
      onPositiveClick: () => review(selectedIds.value),
    })

  const grantForm = reactive({ username: '', title: '', body: '' })
  const showGrant = ref(false)
  const grant = () =>
    loadData(submitting, async () => {
      await api('/admin/awards', grantForm)
      Object.assign(grantForm, { username: '', title: '', body: '' })
      showGrant.value = false
      await refresh()
    })

  return {
    grantForm,
    showGrant,
    grant,
    loading,
    error,
    refresh,
    submitting,
    selectedIds,
    showRejectModal,
    rejectReason,
    showFileModal,
    previewFileUrl,
    previewFileType,
    filters,
    pagination,
    list,
    filteredList,
    paginatedList,
    totalCount,
    statusOptions,
    collegeOptions,
    resetFilters,
    handlePreview,
    handleApprove,
    openRejectModal,
    handleRejectSubmit,
    handleBatchApprove,
  }
}
