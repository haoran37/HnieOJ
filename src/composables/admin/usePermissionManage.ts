import { api, pageData, loadData } from '@/utils/api'
import type { BoundClass, User } from '@/utils/dto'
import { computed, ref, reactive } from 'vue'
import { useMessage, useDialog } from 'naive-ui'
import { UserRole } from '@/stores/userStore'

export interface PermissionUserItem {
  uid: string
  username: string
  name: string
  college: string
  majorClass: string
  email: string
  phone: string
  role: UserRole
  boundClasses: BoundClass[]
}

export interface SearchUserItem {
  uid: string
  username: string
  name: string
  majorClass: string
  college: string
  role: UserRole
}

export function usePermissionManage() {
  const message = useMessage()
  const dialog = useDialog()

  const loading = ref(false)
  const error = ref('')
  const searchLoading = ref(false)
  const submitting = ref(false)

  const showAddModal = ref(false)
  const showEditModal = ref(false)
  const showBindModal = ref(false)

  const classCatalog = ref<BoundClass[]>([])
  const classOptions = computed(() =>
    classCatalog.value.map((c) => ({
      label: `${c.college} / ${c.grade} / ${c.name} (${c.id})`,
      value: c.id,
    })),
  )

  const ensureClasses = async () => {
    classCatalog.value = await api<BoundClass[]>('/classes')
  }

  const searchQuery = ref('')
  const searchResultList = ref<SearchUserItem[]>([])
  const searchPagination = reactive({
    page: 1,
    pageSize: 10,
    itemCount: 0,
    onChange: (page: number) => {
      searchPagination.page = page
      void handleSearch()
    },
  })
  const selectedSearchUserIds = ref<string[]>([])
  const selectedPermission = ref<UserRole | null>(null)
  const selectedAddClassIds = ref<string[]>([])

  const permissionUserList = ref<PermissionUserItem[]>([])
  function row(u: User): PermissionUserItem {
    return {
      uid: String(u.id),
      username: u.username,
      name: u.name || '',
      majorClass: u.class || '',
      college: u.college || '',
      email: u.email || '',
      phone: u.extra?.phone || '',
      role: u.role as UserRole,
      boundClasses: u.boundClasses || [],
    }
  }
  const pagination = reactive({
    page: 1,
    pageSize: 10,
    itemCount: 0,
    onChange: (page: number) => {
      pagination.page = page
      void fetchPermissionUsers()
    },
  })

  const handlePageSizeChange = (size: number) => {
    pagination.pageSize = size
    pagination.page = 1
    void fetchPermissionUsers()
  }

  const selectedUserIds = ref<string[]>([])

  const editForm = reactive({
    uid: '',
    username: '',
    name: '',
    role: null as UserRole | null,
    classIds: [] as string[],
  })

  const bindForm = reactive({
    uid: '',
    username: '',
    name: '',
    role: UserRole.TEACHER,
    classIds: [] as string[],
  })

  const roleOptions = [
    { label: '助教 (TA)', value: UserRole.TA },
    { label: '教师 (TEACHER)', value: UserRole.TEACHER },
    { label: '管理员 (ADMIN)', value: UserRole.ADMIN },
  ]

  let listReqId = 0
  let searchReqId = 0

  const fetchPermissionUsers = async () => {
    const req = ++listReqId
    loading.value = true
    error.value = ''
    try {
      const r = await pageData<User>('/admin/users', {
        staff: 1,
        page: pagination.page,
        size: pagination.pageSize,
      })
      if (req !== listReqId) return
      const lastPage = Math.max(1, Math.ceil(r.total / pagination.pageSize))
      if (pagination.page > lastPage) {
        pagination.page = lastPage
        await fetchPermissionUsers()
        return
      }
      permissionUserList.value = r.rows.map(row)
      pagination.itemCount = r.total
    } catch (err) {
      if (req === listReqId) {
        error.value = (err as Error).message || '加载权限列表失败'
      }
    } finally {
      if (req === listReqId) loading.value = false
    }
  }

  const handleSearch = async () => {
    const req = ++searchReqId
    searchLoading.value = true
    try {
      const r = await pageData<User>('/admin/users', {
        state: 'active',
        q: searchQuery.value.trim(),
        page: searchPagination.page,
        size: searchPagination.pageSize,
      })
      if (req !== searchReqId) return
      searchResultList.value = r.rows.map(row)
      searchPagination.itemCount = r.total
    } catch (err) {
      if (req === searchReqId) message.error((err as Error).message || '搜索用户失败')
    } finally {
      if (req === searchReqId) searchLoading.value = false
    }
  }

  const triggerSearch = () => {
    searchPagination.page = 1
    void handleSearch()
  }

  const assign = (ids: string[], role: UserRole | null, classIds?: string[]) =>
    loadData(submitting, async () => {
      if (!ids.length || !role) return message.warning('请选择用户和权限')
      try {
        const body: { ids: number[]; role: UserRole; classIds?: string[] } = {
          ids: ids.map(Number),
          role,
        }
        if ((role === UserRole.TA || role === UserRole.TEACHER) && classIds !== undefined) {
          body.classIds = classIds
        }
        await api('/admin/permissions', body, 'PUT')
        message.success('权限已更新')
        showAddModal.value = showEditModal.value = false
        selectedUserIds.value = []
      } finally {
        await fetchPermissionUsers()
      }
    })

  const openAddModal = () => {
    searchQuery.value = ''
    searchResultList.value = []
    searchPagination.page = 1
    selectedSearchUserIds.value = []
    selectedPermission.value = null
    selectedAddClassIds.value = []
    showAddModal.value = true
    void Promise.all([handleSearch(), ensureClasses()])
  }

  const handleAddSubmit = () =>
    assign(
      selectedSearchUserIds.value,
      selectedPermission.value,
      selectedPermission.value === UserRole.TA || selectedPermission.value === UserRole.TEACHER
        ? selectedAddClassIds.value
        : undefined,
    )

  const openEditModal = (user: PermissionUserItem) => {
    editForm.uid = user.uid
    editForm.username = user.username
    editForm.name = user.name
    editForm.role = user.role
    editForm.classIds = user.boundClasses.map((c) => c.id)
    showEditModal.value = true
    void ensureClasses()
  }

  const handleEditSubmit = () =>
    assign(
      [editForm.uid],
      editForm.role,
      editForm.role === UserRole.TA || editForm.role === UserRole.TEACHER
        ? editForm.classIds
        : undefined,
    )

  const openBindModal = (user: PermissionUserItem) =>
    loadData(submitting, async () => {
      await ensureClasses()
      const bound = await api<BoundClass[]>('/admin/users/' + user.uid + '/classes')
      bindForm.uid = user.uid
      bindForm.username = user.username
      bindForm.name = user.name
      bindForm.role = user.role
      bindForm.classIds = bound.map((c) => c.id)
      showBindModal.value = true
    })

  const handleBindSubmit = () =>
    loadData(submitting, async () => {
      await api('/admin/users/' + bindForm.uid + '/classes', { classIds: bindForm.classIds }, 'PUT')
      message.success('负责班级已保存')
      showBindModal.value = false
      await fetchPermissionUsers()
    })

  const remove = (ids: string[]) =>
    dialog.warning({
      title: '撤销权限',
      content: '将选中用户恢复为学生账号？已绑定的负责班级也会一并清理。',
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: () => assign(ids, UserRole.STUDENT),
    })

  const handleDelete = (user: PermissionUserItem) => remove([user.uid])
  const handleBatchDelete = () => remove(selectedUserIds.value)

  return {
    loading,
    error,
    searchLoading,
    submitting,
    showAddModal,
    showEditModal,
    showBindModal,
    classOptions,
    searchQuery,
    searchResultList,
    searchPagination,
    selectedSearchUserIds,
    selectedPermission,
    selectedAddClassIds,
    permissionUserList,
    pagination,
    handlePageSizeChange,
    selectedUserIds,
    editForm,
    bindForm,
    roleOptions,
    fetchPermissionUsers,
    handleSearch,
    triggerSearch,
    openAddModal,
    handleAddSubmit,
    openEditModal,
    handleEditSubmit,
    openBindModal,
    handleBindSubmit,
    handleDelete,
    handleBatchDelete,
  }
}
