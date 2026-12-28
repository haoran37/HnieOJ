import { api, allPages, confirmAction, loadData } from '@/utils/api'
import type { User, Post } from '@/utils/dto'
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useClassFilters } from '@/composables/oj/useClassFilters'
import { useMessage } from 'naive-ui'
import { formatFullTime } from '@/composables/useTime'

// 类型定义
export type NoticeType = 'SYSTEM' | 'URGENT' | 'ACTIVITY' | 'ACADEMIC'
export type TargetMode =
  'BROADCAST_ROLE' | 'BROADCAST_COLLEGE' | 'BROADCAST_MAJOR' | 'BROADCAST_CLASS' | 'SPECIFIC_USER'

export type UserRole = 'STUDENT' | 'TA' | 'TEACHER' | 'ADMIN'

export interface UserNode {
  id: string
  name: string
  role: UserRole
  label: string
  value: string
}

export interface SystemNotice {
  id: string
  title: string
  type: NoticeType
  content: string
  targetMode: TargetMode
  targetSummary: string
  publisher: string
  publishTime: number
  delivered?: number
  readCount?: number
  targetDetailList?: string[]
}

export const NOTICE_TYPE_LABEL: Record<NoticeType, string> = {
  SYSTEM: '系统通知',
  URGENT: '紧急通知',
  ACTIVITY: '活动通知',
  ACADEMIC: '教务通知',
}

export function useNotice() {
  const message = useMessage()
  const loading = ref(false)
  const error = ref('')

  const showModal = ref(false)
  const showDetailModal = ref(false)
  const showStudentModal = ref(false)
  const showStaffModal = ref(false)

  const noticeList = ref<SystemNotice[]>([])
  const refresh = async () => {
    error.value = ''
    try {
      const rows = await allPages<Post>('/posts', { kind: 'notice', manage: 1 })
      noticeList.value = rows.map((p) => ({
        id: String(p.id),
        title: p.title,
        type: (p.category || 'SYSTEM') as NoticeType,
        content: p.body,
        targetMode: 'SPECIFIC_USER',
        targetSummary: p.recipient ? 'UID ' + p.recipient : p.delivered ? '已送达 ' + p.delivered + ' 人' : '站内通知',
        publisher: p.author,
        publishTime: p.created * 1000,
        delivered: p.delivered ?? 0,
        readCount: p.readCount ?? 0,
      }))
    } catch (err) {
      error.value = (err as Error).message || '加载通知列表失败'
    }
  }
  loadData(loading, refresh)

  const formModel = reactive({
    title: '',
    type: 'SYSTEM' as NoticeType,
    content: '',
    targetMode: 'BROADCAST_ROLE' as TargetMode,
    selectedRoles: [] as UserRole[],
    selectedSpecificUsers: [] as UserNode[],
  })

  const currentDetail = ref<SystemNotice | null>(null)

  const broadcastState = reactive({
    ...useClassFilters(
      () =>
        showModal.value &&
        ['BROADCAST_COLLEGE', 'BROADCAST_MAJOR', 'BROADCAST_CLASS'].includes(formModel.targetMode),
    ),
    selectedCollegeIds: [] as string[],
    selectedMajorIds: [] as string[],
    selectedClassIds: [] as string[],
  })

  // Clear hidden broadcast targets when their parent filter changes.
  watch(() => broadcastState.collegeId, () => {
    broadcastState.selectedMajorIds = []
    broadcastState.selectedClassIds = []
  })
  watch(() => broadcastState.grade, () => {
    broadcastState.selectedClassIds = []
  })

  const studentState = reactive({
    ...useClassFilters(() => showStudentModal.value),
    tempSelectedIds: [] as string[],
  })
  const staffState = reactive({
    activeTab: 'TEACHER' as Exclude<UserRole, 'STUDENT'>,
    keyword: '',
    tempSelectedIds: [] as string[],
  })

  // Each picker loads independently of the class cascade and the publish form.
  const recipients = shallowRef<User[]>([])
  const recipientsLoading = ref(false)
  const recipientsError = ref('')
  let requestId = 0
  const loadRecipients = async () => {
    const id = ++requestId
    const staff = showStaffModal.value
    recipients.value = []
    recipientsLoading.value = true
    recipientsError.value = ''
    try {
      const rows = await allPages<User>('/admin/users', {
        state: 'active',
        scope: 'site',
        ...(staff ? { staff: 1 } : {}),
      })
      if (id !== requestId) return
      recipients.value = rows.filter((u) =>
        staff ? ['TEACHER', 'TA', 'ADMIN'].includes(u.role) : u.role === 'STUDENT',
      )
    } catch (err) {
      if (id === requestId) recipientsError.value = (err as Error).message || '加载收件人失败'
    } finally {
      if (id === requestId) recipientsLoading.value = false
    }
  }

  const node = (u: User): UserNode => ({
    value: String(u.id),
    label: (u.name || u.username) + ' (' + u.username + ')',
    name: u.name || u.username,
    id: String(u.id),
    role: u.role as UserRole,
  })

  // The transfer needs selected options from other classes to render the right pane.
  const studentTransferOptions = computed(() => {
    const { collegeId, grade, classId, tempSelectedIds } = studentState
    const selected = new Set(tempSelectedIds)
    return recipients.value
      .filter((u) => selected.has(String(u.id)) || (
        (!collegeId || u.extra?.collegeId === collegeId) &&
        (!grade || u.extra?.grade === grade) &&
        (!classId || u.extra?.classId === classId)
      ))
      .map(node)
  })

  const staffOptions = computed(() => {
    const keyword = staffState.keyword.trim().toLowerCase()
    return recipients.value
      .filter((u) => u.role === staffState.activeTab &&
        (!keyword || `${u.name} ${u.username}`.toLowerCase().includes(keyword)))
      .map(node)
  })

  const openCreateModal = () => {
    formModel.title = ''
    formModel.content = ''
    formModel.type = 'SYSTEM'
    formModel.targetMode = 'BROADCAST_ROLE'
    formModel.selectedRoles = []
    formModel.selectedSpecificUsers = []
    broadcastState.selectedCollegeIds = []
    broadcastState.selectedMajorIds = []
    broadcastState.selectedClassIds = []
    broadcastState.selectCollege(null)
    showModal.value = true
  }

  const openStudentModal = () => {
    studentState.selectCollege(null)
    studentState.tempSelectedIds = formModel.selectedSpecificUsers
      .filter((u) => u.role === 'STUDENT')
      .map((u) => u.value)
    showStudentModal.value = true
    void loadRecipients()
  }

  const openStaffModal = () => {
    staffState.activeTab = 'TEACHER'
    staffState.keyword = ''
    staffState.tempSelectedIds = formModel.selectedSpecificUsers
      .filter((u) => u.role !== 'STUDENT')
      .map((u) => u.value)
    showStaffModal.value = true
    void loadRecipients()
  }

  const confirmRecipients = () => {
    if (recipientsLoading.value || recipientsError.value) return
    const staff = showStaffModal.value
    const ids = new Set(staff ? staffState.tempSelectedIds : studentState.tempSelectedIds)
    // Resolve against the full picker list, including other tabs and hidden search results.
    const selected = recipients.value.filter((u) => ids.has(String(u.id))).map(node)
    const other = formModel.selectedSpecificUsers.filter((u) =>
      staff ? u.role === 'STUDENT' : u.role !== 'STUDENT',
    )
    formModel.selectedSpecificUsers = [...other, ...selected]
    showStudentModal.value = false
    showStaffModal.value = false
  }

  const removeUserTag = (index: number) => {
    formModel.selectedSpecificUsers.splice(index, 1)
  }

  const deleteNotice = (row: SystemNotice) =>
    confirmAction('删除通知', `确定删除「${row.title}」吗？删除后收件箱将不再显示该通知。`, () =>
      loadData(loading, async () => {
        await api('/posts/' + row.id, undefined, 'DELETE')
        await refresh()
      }),
    )

  const handleSubmit = () =>
    loadData(loading, async () => {
      const targets = {
        BROADCAST_ROLE: { roles: formModel.selectedRoles },
        BROADCAST_COLLEGE: { collegeIDs: broadcastState.selectedCollegeIds },
        BROADCAST_MAJOR: {
          collegeID: broadcastState.collegeId || '',
          grades: broadcastState.selectedMajorIds,
        },
        BROADCAST_CLASS: { classIDs: broadcastState.selectedClassIds },
        SPECIFIC_USER: { recipients: formModel.selectedSpecificUsers.map((u) => Number(u.id)) },
      }
      const sent = await api<{ count: number }>('/admin/notices', {
        title: formModel.title,
        body: formModel.content,
        category: formModel.type,
        ...targets[formModel.targetMode],
      })
      message.success('已向 ' + sent.count + ' 人发送站内通知')
      showModal.value = false
      await refresh()
    })

  const openDetailModal = (row: SystemNotice) => {
    currentDetail.value = row
    if (!row.targetDetailList) {
      currentDetail.value.targetDetailList = [row.targetSummary]
    }
    showDetailModal.value = true
  }

  return {
    loading,
    error,
    refresh,
    showModal,
    showDetailModal,
    showStudentModal,
    showStaffModal,
    noticeList,
    formModel,
    broadcastState,
    studentState,
    staffState,
    studentTransferOptions,
    currentDetail,
    staffOptions,
    recipientsLoading,
    recipientsError,
    loadRecipients,
    openCreateModal,
    openStudentModal,
    openStaffModal,
    confirmRecipients,
    removeUserTag,
    deleteNotice,
    handleSubmit,
    openDetailModal,
    formatFullTime,
  }
}
