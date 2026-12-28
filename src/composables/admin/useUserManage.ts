import { importSheet, api, allPages, loadData } from '@/utils/api'
import { downloadFromApi } from '@/utils/adminUi'
import type { Award, User } from '@/utils/dto'
import { ref, reactive, computed } from 'vue'
import { useMessage, useDialog } from 'naive-ui'
import { formatFullTime } from '@/composables/useTime'
import { UserRole } from '@/stores/userStore'

// 用户数据接口
export interface UserItem {
  uid: string
  username: string
  name: string
  email: string
  role: UserRole
  accountType: 'personal' | 'team'
  contestId?: number
  contestBatch?: string
  teamMembers?: { id: number; username: string; name: string }[]
  status: 'normal' | 'disabled'
  college?: string
  grade?: string
  class?: string
  achievementCount: number
  lastLogin: number
  registerTime: number
  ipWhitelist?: string[]
  ipRestricted?: boolean
}

// 筛选条件
export interface FilterParams {
  keyword: string
  email: string
  role: UserRole | null
  accountType: 'personal' | 'contest_personal' | 'contest_team' | null
  contestBatch: string | null
  status: 'normal' | 'disabled' | null
  registerTimeRange: [number, number] | null
  college: string
  grade: string
  class: string
}

export function useUserManage() {
  const message = useMessage()
  const dialog = useDialog()

  const loading = ref(false)
  const error = ref('')
  const submitting = ref(false)

  // 模态框状态
  const showEditModal = ref(false)
  const showPasswordModal = ref(false)
  const showTransferModal = ref(false)
  const showAchievementModal = ref(false)
  const showIpModal = ref(false)
  const showAddUserModal = ref(false)
  const showImportModal = ref(false)

  // 筛选条件
  const filters = reactive<FilterParams>({
    keyword: '',
    email: '',
    role: null,
    accountType: null,
    contestBatch: null,
    status: null,
    registerTimeRange: null,
    college: '',
    grade: '',
    class: '',
  })

  const userList = ref<UserItem[]>([])
  const byId = new Map<string, User>()
  async function refresh() {
    error.value = ''
    try {
      const users = await allPages<User>('/admin/users')
      byId.clear()
      userList.value = users
        .filter((u) => u.state !== 'pending')
        .map((u) => {
          const uid = String(u.id)
          byId.set(uid, u)
          return {
            uid,
            username: u.username,
            name: u.name || '',
            role: u.role as UserRole,
            accountType: u.accountType || 'personal',
            contestId: u.contestId || 0,
            contestBatch: u.contestBatch || '',
            teamMembers: u.teamMembers || [],
            email: u.email || '',
            status: u.state === 'disabled' ? 'disabled' : 'normal',
            college: u.college || '',
            class: u.class || '',
            grade: u.extra?.grade || '',
            ipWhitelist: u.ips,
            ipRestricted: u.restricted,
            achievementCount: u.awardCount || 0,
            lastLogin: (u.lastLogin || 0) * 1000,
            registerTime: (u.created || 0) * 1000,
          }
        })
    } catch (err) {
      error.value = (err as Error).message || '加载用户列表失败'
      throw err
    }
  }
  loadData(loading, refresh)

  const selectedUserIds = ref<string[]>([])

  // 编辑表单
  const editForm = reactive({
    uid: '',
    username: '',
    name: '',
    email: '',
    status: 'normal' as 'normal' | 'disabled',
    college: '',
    grade: '',
    class: '',
  })

  // 添加用户表单
  const addUserForm = reactive({
    password: '',
    uid: '',
    username: '',
    email: '',
    college: '',
    grade: '',
    class: '',
  })

  // 导入表单
  const importForm = reactive({
    file: null as File | null,
  })

  // 密码表单
  const passwordForm = reactive({
    uid: '',
    username: '',
    newPassword: '',
  })

  // 转移源码表单
  const transferForm = reactive({
    sourceUid: '',
    sourceUsername: '',
    targetUid: '',
    deleteOriginal: false,
  })

  // 成就表单
  const achievementForm = reactive({
    uid: '',
    username: '',
    achievements: [] as Award[],
    newContent: '',
    newDate: null as number | null,
  })

  // IP 限制表单
  const ipForm = reactive({
    uid: '',
    username: '',
    ipRestricted: false,
    ipWhitelist: '',
  })

  // 学院、年级、班级选项
  const collegeOptions = ref<Array<{ label: string; value: string }>>([])
  const gradeOptions = ref<Array<{ label: string; value: string }>>([])
  const classOptions = ref<Array<{ label: string; value: string }>>([])

  const filterGradeOptions = computed(() =>
    options(groups.value.filter((g) => g.collegeId === filters.college).map((g) => g.grade)),
  )
  const filterClassOptions = computed(() =>
    groups.value.filter((g) => g.collegeId === filters.college && g.grade === filters.grade)
      .map((g) => ({ value: g.id, label: g.name })),
  )

  const batchOptions = computed(() => {
    const set = new Set<string>()
    for (const u of userList.value) {
      if (u.contestBatch) set.add(u.contestBatch)
    }
    return Array.from(set).sort().reverse().map((v) => ({ label: v, value: v }))
  })

  // 筛选后的用户列表
  const filteredUserList = computed(() => {
    return userList.value.filter((user) => {
      const saved = byId.get(user.uid)
      if (
        filters.keyword &&
        !user.username.includes(filters.keyword) &&
        !user.uid.includes(filters.keyword) &&
        !saved?.name.includes(filters.keyword) &&
        !(user.contestBatch || '').includes(filters.keyword)
      ) {
        return false
      }
      if (filters.email && !user.email.includes(filters.email)) {
        return false
      }
      if (filters.role && user.role !== filters.role) {
        return false
      }
      if (filters.accountType === 'personal') {
        if (user.accountType !== 'personal' || (user.contestId && user.contestId > 0)) return false
      } else if (filters.accountType === 'contest_personal') {
        if (user.accountType !== 'personal' || !(user.contestId && user.contestId > 0)) return false
      } else if (filters.accountType === 'contest_team') {
        if (user.accountType !== 'team') return false
      }
      if (filters.contestBatch && user.contestBatch !== filters.contestBatch) {
        return false
      }
      if (filters.status && user.status !== filters.status) {
        return false
      }
      if (filters.registerTimeRange) {
        const [start, end] = filters.registerTimeRange
        if (user.registerTime < start || user.registerTime > end) {
          return false
        }
      }
      if (filters.college && saved?.extra?.collegeId !== filters.college) {
        return false
      }
      if (filters.grade && user.grade !== filters.grade) {
        return false
      }
      if (filters.class && saved?.extra?.classId !== filters.class) {
        return false
      }
      return true
    })
  })

  // 获取学院列表
  type Group = { id: string; collegeId: string; college: string; name: string; grade: string }
  const groups = ref<Group[]>([])
  const options = (a: string[]) =>
    Array.from(new Set(a.filter(Boolean)), (value) => ({ label: value, value }))
  const fetchColleges = () =>
    loadData(loading, async () => {
      groups.value = await api<Group[]>('/classes')
      collegeOptions.value = Array.from(
        new Map(
          groups.value.map((g) => [g.collegeId, { value: g.collegeId, label: g.college }]),
        ).values(),
      )
    })
  const fetchGradesByCollege = async (college: string) => {
    gradeOptions.value = options(groups.value.filter((g) => g.collegeId === college).map((g) => g.grade))
  }
  const fetchClassesByCollegeAndGrade = async (college: string, grade: string) => {
    classOptions.value = groups.value
      .filter((g) => g.collegeId === college && g.grade === grade)
      .map((g) => ({ value: g.id, label: g.name }))
  }
  async function update(uid: string, changes: Partial<User> & { password?: string; teamMemberUsernames?: string[] }) {
    const u = byId.get(uid)
    if (!u) throw Error('用户不存在')
    await api('/admin/users/' + uid, { ...u, ...changes }, 'PUT')
  }
  const saving = (action: () => Promise<void>) =>
    loadData(submitting, async () => {
      try {
        await action()
        message.success('已保存')
      } finally {
        await refresh()
      }
    })

  const openEditModal = async (user: UserItem) => {
    editForm.uid = user.uid
    editForm.username = user.username
    editForm.name = byId.get(user.uid)?.name || ''
    editForm.email = user.email
    editForm.status = user.status
    await fetchColleges()
    const saved = byId.get(user.uid)?.extra
    editForm.college = saved?.collegeId || ''
    editForm.grade = saved?.grade || ''
    editForm.class = saved?.classId || ''
    if (editForm.college) {
      await fetchGradesByCollege(editForm.college)
      if (editForm.grade) {
        await fetchClassesByCollegeAndGrade(editForm.college, editForm.grade)
      }
    }

    showEditModal.value = true
  }

  // 提交编辑
  const handleEditSubmit = () =>
    saving(async () => {
      const saved = byId.get(editForm.uid)?.extra
      const classId = editForm.class || ''
      const collegeId = editForm.college || ''
      const grade = editForm.grade || ''
      const changedDirectory = classId !== (saved?.classId || '') ||
        collegeId !== (saved?.collegeId || '') || grade !== (saved?.grade || '')
      await update(editForm.uid, {
        name: editForm.name,
        email: editForm.email,
        ...(changedDirectory ? {
          class: '',
          college: '',
          extra: { ...saved, classId, collegeId, grade },
        } : {}),
        state: editForm.status === 'normal' ? 'active' : 'disabled',
      })
      showEditModal.value = false
    })

  const openPasswordModal = (user: UserItem) => {
    passwordForm.uid = user.uid
    passwordForm.username = user.username
    passwordForm.newPassword = ''
    showPasswordModal.value = true
  }

  // 提交密码修改
  const handlePasswordSubmit = () =>
    saving(async () => {
      if (!passwordForm.newPassword) throw Error('请输入新密码')
      await update(passwordForm.uid, { password: passwordForm.newPassword })
      showPasswordModal.value = false
      passwordForm.newPassword = ''
    })

  const openTransferModal = (user: UserItem) => {
    transferForm.sourceUid = user.uid
    transferForm.sourceUsername = user.username
    transferForm.targetUid = ''
    transferForm.deleteOriginal = false
    showTransferModal.value = true
  }

  // 提交转移源码
  const handleTransferSubmit = () =>
    dialog.warning({
      title: '确认转移全部提交记录',
      content: '记录将归属目标用户，双方排名可能发生变化。',
      positiveText: '转移',
      negativeText: '取消',
      onPositiveClick: () =>
        saving(async () => {
          const r = await api<{ count: number }>(
            '/admin/users/' + transferForm.sourceUid + '/transfer',
            { target: Number(transferForm.targetUid), deleteOriginal: false },
          )
          message.info('已转移 ' + r.count + ' 条提交')
          showTransferModal.value = false
        }),
    })
  async function fetchAwards() {
    achievementForm.achievements = await allPages<Award>('/admin/users/' + achievementForm.uid + '/awards')
  }
  const openAchievementModal = (user: UserItem) =>
    loadData(loading, async () => {
      achievementForm.uid = user.uid
      achievementForm.username = user.username
      achievementForm.newContent = ''
      achievementForm.newDate = null
      await fetchAwards()
      showAchievementModal.value = true
    })
  const handleAddAchievement = () =>
    saving(async () => {
      await api('/admin/awards', {
        uid: Number(achievementForm.uid),
        title: achievementForm.newContent,
        awarded: achievementForm.newDate === null ? 0 : Math.floor(achievementForm.newDate / 1000),
      })
      achievementForm.newContent = ''
      achievementForm.newDate = null
      await fetchAwards()
      await refresh()
    })
  const handleDeleteAchievement = (award: Award) =>
    dialog.warning({
      title: '撤销成就',
      content: `确认撤销「${award.title}」吗？撤销后个人主页会移除此成就。`,
      positiveText: '撤销成就',
      negativeText: '取消',
      onPositiveClick: () => saving(async () => {
        await api('/admin/awards/' + award.id, undefined, 'DELETE')
        await fetchAwards()
        await refresh()
      }),
    })

  const openIpModal = (user: UserItem) => {
    ipForm.uid = user.uid
    ipForm.username = user.username
    ipForm.ipRestricted = user.ipRestricted || false
    ipForm.ipWhitelist = user.ipWhitelist?.join('\n') || ''
    showIpModal.value = true
  }

  // 提交 IP 限制
  const handleIpSubmit = () =>
    saving(async () => {
      await api(
        '/admin/users/' + ipForm.uid + '/ip',
        {
          restricted: ipForm.ipRestricted,
          ips: ipForm.ipWhitelist.split(/[\s,，]+/).filter(Boolean),
        },
        'PUT',
      )
      showIpModal.value = false
    })
  const batch = (ids: string[], action: 'active' | 'disabled' | 'delete') => {
    if (!ids.length) return message.warning('请选择用户')
    const verb = { active: '启用', disabled: '停用', delete: '删除' }[action]
    dialog.warning({
      title: verb + '用户',
      content: '确定' + verb + '选中的 ' + ids.length + ' 位用户吗？',
      positiveText: '确认',
      negativeText: '取消',
      onPositiveClick: () =>
        saving(async () => {
          await api('/admin/users/batch', { ids: ids.map(Number), action })
          selectedUserIds.value = []
        }),
    })
  }
  const handleDelete = (user: UserItem) => batch([user.uid], 'delete')
  const handleBatchDisable = () => batch(selectedUserIds.value, 'disabled')
  const handleBatchEnable = () => batch(selectedUserIds.value, 'active')
  const handleBatchDelete = () => batch(selectedUserIds.value, 'delete')
  const handleKickSessions = (user: UserItem) =>
    dialog.warning({
      title: '强制下线',
      content: `确定将「${user.username}」的所有在线会话强制下线吗？`,
      positiveText: '确认下线',
      negativeText: '取消',
      onPositiveClick: () =>
        saving(async () => {
          const r = await api<{ kicked: number }>('/admin/users/' + user.uid + '/kick-sessions', {})
          message.info(`已下线 ${r.kicked} 个在线会话`)
        }),
    })
  const handleAddUser = () =>
    saving(async () => {
      const { uid, username, password, email, college, class: group } = addUserForm
      const result = await api<{ initialPassword?: string }>('/admin/users', {
        username: uid,
        name: username,
        password,
        email,
        accountType: 'personal',
        extra: { collegeId: college || '', classId: group || '', grade: addUserForm.grade || '' },
      })
      if (result.initialPassword)
        dialog.info({ title: '仅显示一次的临时密码', content: result.initialPassword })
      addUserForm.password = ''
      showAddUserModal.value = false
    })
  const handleImport = () =>
    loadData(submitting, async () => {
      if (!importForm.file) throw Error('请选择 Excel 文件')
      await importSheet('users', importForm.file)
      showImportModal.value = false
      await refresh()
    })
  const handleDownloadTemplate = () =>
    loadData(submitting, () => downloadFromApi('/api/admin/import/users', 'users-template.xlsx'))

  const openAddUserModal = async () => {
    await fetchColleges()
    showAddUserModal.value = true
  }

  // 重置筛选
  const resetFilters = () => {
    filters.keyword = ''
    filters.email = ''
    filters.role = null
    filters.accountType = null
    filters.contestBatch = null
    filters.status = null
    filters.registerTimeRange = null
    filters.college = ''
    filters.grade = ''
    filters.class = ''
  }

  return {
    loading,
    error,
    submitting,
    userList,
    filteredUserList,
    batchOptions,
    selectedUserIds,
    refresh,
    filters,
    showEditModal,
    showPasswordModal,
    showTransferModal,
    showAchievementModal,
    showIpModal,
    showAddUserModal,
    showImportModal,
    editForm,
    passwordForm,
    transferForm,
    achievementForm,
    ipForm,
    addUserForm,
    importForm,
    collegeOptions,
    gradeOptions,
    classOptions,
    filterGradeOptions,
    filterClassOptions,
    fetchColleges,
    fetchGradesByCollege,
    fetchClassesByCollegeAndGrade,
    openEditModal,
    handleEditSubmit,
    openPasswordModal,
    handlePasswordSubmit,
    openTransferModal,
    handleTransferSubmit,
    openAchievementModal,
    handleAddAchievement,
    handleDeleteAchievement,
    openIpModal,
    handleIpSubmit,
    handleDelete,
    handleBatchDisable,
    handleBatchEnable,
    handleBatchDelete,
    handleKickSessions,
    openAddUserModal,
    handleAddUser,
    handleImport,
    handleDownloadTemplate,
    resetFilters,
    formatFullTime,
  }
}
