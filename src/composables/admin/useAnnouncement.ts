import { api, loadData, useAction } from '@/utils/api'
import { computed, ref, reactive } from 'vue'
import { useMessage } from 'naive-ui'
import { useContentList } from './useContentList'

export type AnnounceType = 'NORMAL' | 'MAINTENANCE' | 'CONTEST'

export interface GeneralAnnouncement {
  id: string
  title: string
  type: AnnounceType
  content: string
  startTime: number | null
  endTime: number | null
  requireRead: boolean
  ackCount: number
  pinned: boolean
  author: string
  updateTime: number
  isDisabled: boolean
}

export function useAnnouncement() {
  const message = useMessage()
  const savingConfig = ref(false)
  const showModal = ref(false)
  const modalMode = ref<'create' | 'edit'>('create')

  const newUserConfig = reactive({ enabled: false, content: '', requireRead: false })
  const { busy: submitting, run } = useAction()
  const list = useContentList('announcement', 5)
  const generalAnnouncements = computed<GeneralAnnouncement[]>(() =>
    (list.data.value?.rows ?? []).map((p) => ({
      id: String(p.id),
      title: p.title,
      author: p.author,
      content: p.body,
      type: (p.category || 'NORMAL') as AnnounceType,
      requireRead: p.requireRead,
      ackCount: p.ackCount ?? 0,
      pinned: p.pinned,
      startTime: p.starts * 1000 || null,
      endTime: p.ends * 1000 || null,
      updateTime: p.modified * 1000,
      isDisabled: !p.published,
    })),
  )
  loadData(savingConfig, async () => {
    const c = await api<{ welcomeEnabled?: boolean; welcomeRequired?: boolean; welcomeBody?: string }>(
      '/admin/config',
    )
    newUserConfig.content = c.welcomeBody || ''
    newUserConfig.enabled = !!c.welcomeEnabled
    newUserConfig.requireRead = !!c.welcomeRequired
  })

  const formModel = reactive({
    id: '',
    title: '',
    type: 'NORMAL' as AnnounceType,
    timeRange: null as [number, number] | null,
    legacyStartTime: null as number | null,
    legacyEndTime: null as number | null,
    timeRangeTouched: false,
    published: false,
    pinned: false,
    requireRead: false,
    content: '',
  })

  const hasLegacySingleBound = computed(
    () =>
      !formModel.timeRangeTouched &&
      ((formModel.legacyStartTime !== null) !== (formModel.legacyEndTime !== null)),
  )

  const onTimeRangeChange = (value: [number, number] | null) => {
    formModel.timeRange = value
    formModel.timeRangeTouched = true
  }

  const getStatus = (row: GeneralAnnouncement) => {
    if (row.isDisabled) return { label: '未公开', type: 'default' as const }

    const now = Date.now()
    if (row.startTime && now < row.startTime) return { label: '未开始', type: 'warning' as const }
    if (row.endTime && now >= row.endTime) return { label: '已过期', type: 'default' as const }

    return { label: '生效中', type: 'success' as const }
  }

  const openCreateModal = () => {
    modalMode.value = 'create'
    formModel.id = ''
    formModel.title = ''
    formModel.content = ''
    formModel.type = 'NORMAL'
    formModel.requireRead = false
    formModel.timeRange = null
    formModel.legacyStartTime = null
    formModel.legacyEndTime = null
    formModel.timeRangeTouched = false
    formModel.published = false
    formModel.pinned = false
    showModal.value = true
  }

  const handleEdit = (row: GeneralAnnouncement) => {
    modalMode.value = 'edit'
    formModel.id = row.id
    formModel.title = row.title
    formModel.content = row.content
    formModel.type = row.type
    formModel.requireRead = row.requireRead
    formModel.pinned = row.pinned
    formModel.legacyStartTime = row.startTime
    formModel.legacyEndTime = row.endTime
    formModel.timeRangeTouched = false
    formModel.timeRange =
      row.startTime && row.endTime ? [row.startTime, row.endTime] : null
    showModal.value = true
  }

  function handleSubmit() {
    return run(async () => {
      const row = formModel
      if (!row.title.trim()) throw new Error('请输入公告标题')
      if (!row.content.trim()) throw new Error('请输入公告内容')

      let startMs = 0
      let endMs = 0
      if (row.timeRange) {
        ;[startMs, endMs] = row.timeRange
        if (endMs <= startMs) throw new Error('停止展示时间必须晚于开始展示时间')
      } else if (!row.timeRangeTouched && hasLegacySingleBound.value) {
        startMs = row.legacyStartTime || 0
        endMs = row.legacyEndTime || 0
      }

      await api(
        '/posts' + (row.id ? '/' + row.id : ''),
        {
          kind: 'announcement',
          title: row.title.trim(),
          category: row.type,
          body: row.content,
          requireRead: row.requireRead,
          pinned: row.pinned,
          starts: Math.floor(startMs / 1000),
          ends: Math.floor(endMs / 1000),
          published: row.id ? undefined : row.published,
        },
        row.id ? 'PUT' : 'POST',
      )
      showModal.value = false
      message.success('公告已保存')
      await list.refresh()
    })
  }
  const toggleActive = (row: GeneralAnnouncement) =>
    run(() => list.setPublished(row.id, row.isDisabled), '发布状态已保存')
  const handleDelete = (id: string) =>
    run(async () => {
      await api('/posts/' + id, undefined, 'DELETE')
      await list.refresh()
    })
  const saveNewUserConfig = () =>
    loadData(savingConfig, async () => {
      await api(
        '/admin/config',
        {
          welcomeEnabled: newUserConfig.enabled,
          welcomeBody: newUserConfig.content,
          welcomeRequired: newUserConfig.requireRead,
        },
        'PUT',
      )
      message.success('已保存')
    })

  return {
    ...list,
    submitting,
    savingConfig,
    showModal,
    modalMode,
    newUserConfig,
    generalAnnouncements,
    formModel,
    hasLegacySingleBound,
    onTimeRangeChange,
    openCreateModal,
    handleEdit,
    toggleActive,
    handleSubmit,
    handleDelete,
    saveNewUserConfig,
    getStatus,
  }
}
