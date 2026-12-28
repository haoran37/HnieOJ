import { computed, ref, reactive, watch } from 'vue'
import { useMessage } from 'naive-ui'
import { api, query, useAction, useData } from '@/utils/api'
import { date } from '@/utils/dto'

interface RejudgeRecord {
  id: number
  problemId: string
  problemTitle: string
  submitter: string
  created: number
  since: number
  until: number
  totalCount: number
  processedCount: number
  changeCount: number
  supersededCount: number
}
export type RejudgeTask = RejudgeRecord & {
  submitTime: string
  range: string
  status: 'processing' | 'finished'
}

export interface RejudgeDetail {
  runId: number
  uid: number
  username: string
  originalStatus: string
  currentStatus: string
  language: string
  pending: boolean
  superseded: boolean
  changed: boolean
}

type Page<T> = { rows: T[]; total: number }

export function useRejudge() {
  const message = useMessage()
  const page = ref(1)
  const pageSize = ref(10)
  const { data, loading, error, reload } = useData<Page<RejudgeRecord>>(
    () => '/admin/rejudge' + query({ paged: 1, page: page.value, size: pageSize.value }),
    (result) => (result.rows.some((row) => row.processedCount < row.totalCount) ? 3000 : 0),
    { keepPrevious: true },
  )
  const pagination = computed(() => ({
    page: page.value,
    pageSize: pageSize.value,
    itemCount: data.value?.total ?? 0,
    onChange: (value: number) => {
      page.value = value
    },
    onUpdatePageSize: (size: number) => {
      pageSize.value = size
      page.value = 1
    },
  }))
  const rejudgeList = computed<RejudgeTask[]>(() =>
    (data.value?.rows ?? []).map((item) => ({
      ...item,
      status: item.processedCount >= item.totalCount ? 'finished' : 'processing',
      submitTime: date(item.created),
      range: item.since
        ? date(item.since) + ' 至 ' + (item.until ? date(item.until) : '现在')
        : '全部时间',
    })),
  )

  const showAddModal = ref(false)
  const addForm = reactive({
    target: 'problem',
    value: '',
    range: null as [number, number] | null,
    rangeType: 'all',
  })
  const { run, busy } = useAction()
  const handleAddRejudge = () =>
    run(async () => {
      const value = addForm.value.trim()
      if (!value || (addForm.rangeType === 'custom' && !addForm.range)) {
        return message.warning('请填写重判对象和时间范围')
      }
      const id = Number(value)
      if (addForm.target !== 'problem' && (!Number.isSafeInteger(id) || id <= 0)) {
        return message.warning('请输入有效的编号')
      }
      const range = addForm.rangeType === 'custom' ? addForm.range : null
      const result = await api<{ count: number }>('/admin/rejudge', {
        problem: addForm.target === 'problem' ? value : '',
        id: addForm.target === 'submission' ? id : 0,
        activity: addForm.target === 'activity' ? id : 0,
        since: range ? Math.floor(range[0] / 1000) : 0,
        until: range ? Math.floor(range[1] / 1000) : 0,
      })
      message.success('已加入队列，共 ' + result.count + ' 条')
      showAddModal.value = false
      if (page.value === 1) await reload()
      else page.value = 1
    })

  const showDetailModal = ref(false)
  const taskID = ref(0)
  const detailPage = ref(1)
  const detailSize = ref(20)
  const all = ref(true)
  watch([all, detailSize], () => {
    detailPage.value = 1
  }, { flush: 'sync' })
  const {
    data: details,
    loading: detailLoading,
    error: detailError,
    reload: reloadDetails,
  } = useData<Page<RejudgeDetail>>(
    () =>
      showDetailModal.value
        ? '/admin/rejudge/' +
          taskID.value +
          query({
            all: all.value ? 1 : 0,
            paged: 1,
            page: detailPage.value,
            size: detailSize.value,
          })
        : '',
    () => 3000,
    { keepPrevious: true },
  )
  const handleShowDetails = (task: RejudgeTask) => {
    taskID.value = task.id
    all.value = true
    detailPage.value = 1
    showDetailModal.value = true
  }

  return {
    loading,
    error,
    reload,
    rejudgeList,
    pagination,
    showAddModal,
    addForm,
    busy,
    showDetailModal,
    details,
    detailLoading,
    detailError,
    reloadDetails,
    detailPage,
    detailSize,
    all,
    handleAddRejudge,
    handleShowDetails,
  }
}
