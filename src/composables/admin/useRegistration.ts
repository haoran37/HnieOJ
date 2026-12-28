import { importSheet, api, query, useData, loadData } from '@/utils/api'
import { downloadFromApi } from '@/utils/adminUi'
import type { User } from '@/utils/dto'
import { ref, reactive, computed, watch } from 'vue'
import { useMessage, useDialog } from 'naive-ui'
import { formatFullTime } from '@/composables/useTime'

export interface RegistrationItem {
  uid: string
  name: string
  username: string
  major: string
  college: string
  qq: string
  phone: string
  email: string
  ip: string
  submitTime: number
  approveTime: number
  status: 'pending' | 'approved' | 'rejected'
  rejectReason?: string
}

export function useRegistration() {
  const message = useMessage()
  const dialog = useDialog()

  const submitting = ref(false)

  const showRejectModal = ref(false)
  const rejectForm = reactive({
    uid: '',
    name: '',
    email: '',
    reason: '',
  })

  const selectedIds = ref<Array<string | number>>([])
  const currentPage = ref(1)
  const pageSize = ref(15)

  const searchText = ref('')
  const keyword = ref('')
  const state = ref('pending')
  watch([state, pageSize, keyword], () => { currentPage.value = 1 }, { flush: 'sync' })
  watch([state, currentPage, pageSize, keyword], () => { selectedIds.value = [] }, { flush: 'sync' })
  type Registration = User & {
    ip: string
    reviewed: number
    state: RegistrationItem['status']
    reason: string
  }
  const { data, loading, error, reload } = useData<{ rows: Registration[]; total: number }>(() =>
    '/admin/registrations' + query({
      q: keyword.value, state: state.value, paged: 1, page: currentPage.value, size: pageSize.value,
    }),
    undefined,
    { keepPrevious: true },
  )
  const paginatedList = computed<RegistrationItem[]>(() => (data.value?.rows ?? []).map((u) => ({
    uid: String(u.id),
    username: u.username,
    name: u.name,
    major: u.class || '',
    college: u.college || '',
    qq: u.extra?.qq || '',
    phone: u.extra?.phone || '',
    email: u.email || '',
    ip: u.ip,
    submitTime: (u.created || 0) * 1000,
    approveTime: u.reviewed * 1000,
    status: u.state,
    rejectReason: u.reason,
  })))
  const totalCount = computed(() => data.value?.total ?? 0)
  const search = () => {
    currentPage.value = 1
    keyword.value = searchText.value.trim()
  }
  const refresh = async () => {
    await reload()
    const lastPage = Math.max(1, Math.ceil(totalCount.value / pageSize.value))
    if (currentPage.value > lastPage) currentPage.value = lastPage
  }
  const decide = (ids: Array<string | number>, approve: boolean) =>
    loadData(submitting, async () => {
      if (!ids.length) return message.warning('请选择申请')
      if (!approve && !rejectForm.reason.trim()) return message.warning('请填写打回原因')
      try {
        await api(
          '/admin/registrations',
          { ids: ids.map(Number), approve, reason: approve ? '' : rejectForm.reason },
          'PUT',
        )
        showRejectModal.value = false
        selectedIds.value = []
        message.success('审核已完成')
      } finally {
        await refresh()
      }
    })
  const handleApprove = (item: RegistrationItem) => decide([item.uid], true)

  const openRejectModal = (item: RegistrationItem) => {
    rejectForm.uid = item.uid
    rejectForm.name = item.name
    rejectForm.email = item.email
    rejectForm.reason = ''
    showRejectModal.value = true
  }

  const handleRejectSubmit = () => decide([rejectForm.uid], false)
  const handleBatchApprove = () =>
    dialog.warning({
      title: '批量通过',
      content: '确认通过所选注册申请吗？',
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: () => decide(selectedIds.value, true),
    })
  const handleUploadExcel = (file: File) =>
    loadData(submitting, async () => {
      await importSheet('registrations', file)
      await refresh()
    })
  const handleDownloadTemplate = () =>
    loadData(submitting, () =>
      downloadFromApi('/api/admin/import/registrations', 'registrations-template.xlsx'),
    )

  return {
    loading,
    submitting,
    searchText,
    search,
    state,
    error,
    refresh,
    paginatedList,
    totalCount,
    selectedIds,
    currentPage,
    pageSize,
    showRejectModal,
    rejectForm,
    handleApprove,
    openRejectModal,
    handleRejectSubmit,
    handleBatchApprove,
    handleUploadExcel,
    handleDownloadTemplate,
    formatFullTime,
  }
}
