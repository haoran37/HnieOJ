import { api, query, useData, useAction } from '@/utils/api'
import type { Review } from '@/utils/dto'
import { computed, reactive, ref, watch } from 'vue'
import { useMessage, useDialog } from 'naive-ui'
import { formatFullTime } from '@/composables/useTime'

export type ChangeItem = Review

export function useUserChange() {
  const message = useMessage()
  const dialog = useDialog()
  const { busy: submitting, run } = useAction()
  const showRejectModal = ref(false)
  const rejectForm = reactive({ id: 0, uid: 0, username: '', email: '', reason: '' })
  const selectedIds = ref<Array<string | number>>([])
  const currentPage = ref(1)
  const pageSize = ref(15)
  const state = ref('pending')
  const searchText = ref('')
  const keyword = ref('')
  watch([state, pageSize, keyword], () => { currentPage.value = 1 }, { flush: 'sync' })
  watch([state, currentPage, pageSize, keyword], () => { selectedIds.value = [] }, { flush: 'sync' })

  const { data, loading, error, reload } = useData<{ rows: Review[]; total: number }>(() =>
    '/requests' + query({ all: 1, kind: 'class', state: state.value, q: keyword.value,
      paged: 1, page: currentPage.value, size: pageSize.value }),
    undefined,
    { keepPrevious: true },
  )
  const paginatedList = computed(() => data.value?.rows ?? [])
  const totalCount = computed(() => data.value?.total ?? 0)
  function search() {
    currentPage.value = 1
    keyword.value = searchText.value.trim()
  }
  async function refresh() {
    await reload()
    if (data.value) {
      const lastPage = Math.max(1, Math.ceil(data.value.total / pageSize.value))
      if (currentPage.value > lastPage) currentPage.value = lastPage
    }
  }
  function decide(ids: number[], approve: boolean) {
    return run(async () => {
      if (!ids.length) return message.warning('请选择待审核申请')
      const reason = approve ? '' : rejectForm.reason.trim()
      if (!approve && !reason) return message.warning('请填写打回原因')
      try {
        await api('/admin/requests/batch', { ids, approve, reason }, 'PUT')
        showRejectModal.value = false
        selectedIds.value = []
        message.success('审核已完成')
      } finally {
        await refresh()
      }
    })
  }
  const handleApprove = (item: ChangeItem) => decide([item.id], true)
  function openRejectModal(item: ChangeItem) {
    Object.assign(rejectForm, { id: item.id, uid: item.uid, username: item.username, email: item.email, reason: '' })
    showRejectModal.value = true
  }
  const handleRejectSubmit = () => decide([rejectForm.id], false)
  function handleBatchApprove() {
    const ids = selectedIds.value.map(Number)
    dialog.warning({
      title: '批量通过',
      content: '确认通过选中的资料变更申请吗？',
      positiveText: '确认',
      negativeText: '取消',
      onPositiveClick: () => decide(ids, true),
    })
  }

  return {
    loading, submitting, error, refresh, state, searchText, search, paginatedList,
    totalCount, selectedIds, currentPage, pageSize, showRejectModal, rejectForm,
    handleApprove, openRejectModal, handleRejectSubmit, handleBatchApprove, formatFullTime,
  }
}
