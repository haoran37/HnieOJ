import { computed, onMounted, onScopeDispose, reactive, ref } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import { api, allPages, loadData, pageData } from '@/utils/api'
import type { AdminClassItem, CollegeItem, GradeItem, User } from '@/utils/dto'

export function useOrganization() {
  const message = useMessage()
  const dialog = useDialog()

  const loading = ref(false)
  const submitting = ref(false)
  const error = ref('')

  const colleges = ref<CollegeItem[]>([])
  const grades = ref<GradeItem[]>([])
  const classes = ref<AdminClassItem[]>([])
  const allClasses = ref<AdminClassItem[]>([])
  const staffCandidates = ref<User[]>([])

  const selectedCollegeId = ref('')
  const selectedGrade = ref('')
  const classKeyword = ref('')

  const pagination = reactive({
    page: 1,
    pageSize: 10,
    itemCount: 0,
    onChange: (page: number) => {
      pagination.page = page
      void fetchClasses()
    },
    onUpdatePageSize: (size: number) => {
      pagination.pageSize = size
      pagination.page = 1
      void fetchClasses()
    },
  })

  const filteredGrades = computed(() =>
    selectedCollegeId.value
      ? grades.value.filter((g) => g.collegeId === selectedCollegeId.value)
      : grades.value,
  )

  const collegeOptions = computed(() =>
    colleges.value.map((c) => ({ label: c.name, value: c.id })),
  )

  const teacherOptions = computed(() =>
    staffCandidates.value
      .filter((u) => u.role === 'TEACHER')
      .map((u) => ({ label: `${u.name || u.username} (${u.username})`, value: u.username })),
  )

  const taOptions = computed(() =>
    staffCandidates.value
      .filter((u) => u.role === 'TA')
      .map((u) => ({ label: `${u.name || u.username} (${u.username})`, value: u.username })),
  )

  let classReqId = 0

  async function fetchCollegesAndGrades() {
    const [cList, gList] = await Promise.all([
      api<CollegeItem[]>('/admin/colleges'),
      api<GradeItem[]>('/admin/grades'),
    ])
    colleges.value = cList
    grades.value = gList
  }

  async function fetchClasses() {
    const req = ++classReqId
    loading.value = true
    error.value = ''
    try {
      const res = await pageData<AdminClassItem>('/admin/classes', {
        collegeId: selectedCollegeId.value,
        grade: selectedGrade.value,
        q: classKeyword.value.trim(),
        page: pagination.page,
        size: pagination.pageSize,
      })
      if (req !== classReqId) return
      const last = Math.max(1, Math.ceil(res.total / pagination.pageSize))
      if (pagination.page > last) {
        pagination.page = last
        await fetchClasses()
        return
      }
      classes.value = res.rows
      pagination.itemCount = res.total
    } catch (err) {
      if (req === classReqId) error.value = (err as Error).message || '加载班级列表失败'
    } finally {
      if (req === classReqId) loading.value = false
    }
  }

  async function fetchAllClasses() {
    allClasses.value = await allPages<AdminClassItem>('/admin/classes')
  }

  async function fetchStaffCandidates() {
    const users = await allPages<User>('/admin/users', { staff: 1, state: 'active' })
    staffCandidates.value = users.filter((u) => u.role === 'TEACHER' || u.role === 'TA')
  }

  async function refreshAll() {
    error.value = ''
    try {
      await Promise.all([fetchCollegesAndGrades(), fetchClasses()])
    } catch (err) {
      error.value = (err as Error).message || '加载组织架构失败'
    }
  }

  let searchTimer: ReturnType<typeof setTimeout> | undefined
  onScopeDispose(() => clearTimeout(searchTimer))

  function setScope(collegeId: string, grade = '') {
    clearTimeout(searchTimer)
    selectedCollegeId.value = collegeId
    selectedGrade.value = grade
    classKeyword.value = ''
    pagination.page = 1
  }

  function selectCollege(id: string, grade = '') {
    setScope(id, grade)
    void fetchClasses()
  }

  function searchClasses(value: string) {
    classKeyword.value = value
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      pagination.page = 1
      void fetchClasses()
    }, 250)
  }

  // College Modal
  const showCollegeModal = ref(false)
  const collegeMode = ref<'create' | 'edit'>('create')
  const collegeForm = reactive({ id: '', name: '' })

  function openCreateCollege() {
    collegeMode.value = 'create'
    collegeForm.id = ''
    collegeForm.name = ''
    showCollegeModal.value = true
  }

  function openEditCollege(item: CollegeItem) {
    collegeMode.value = 'edit'
    collegeForm.id = item.id
    collegeForm.name = item.name
    showCollegeModal.value = true
  }

  const submitCollege = () =>
    loadData(submitting, async () => {
      const id = collegeForm.id.trim()
      const name = collegeForm.name.trim()
      if (!name) throw new Error('请输入学院名称')
      if (collegeMode.value === 'create') {
        const created = await api<{ id: string }>('/admin/colleges', { name })
        setScope(created.id)
        message.success('学院已创建')
      } else {
        await api('/admin/colleges/' + encodeURIComponent(id) + '/name', { name }, 'PUT')
        message.success('学院名称已更新，已同步关联班级与用户')
      }
      showCollegeModal.value = false
      await refreshAll()
    })

  function removeCollege(item: CollegeItem) {
    dialog.warning({
      title: '删除学院',
      content: `确定删除学院「${item.name}」吗？若仍有班级或账号绑定，操作将被拦截。`,
      positiveText: '删除',
      negativeText: '取消',
      onPositiveClick: () =>
        loadData(submitting, async () => {
          await api('/admin/colleges/' + encodeURIComponent(item.id), undefined, 'DELETE')
          if (selectedCollegeId.value === item.id) {
            selectedCollegeId.value = ''
            selectedGrade.value = ''
          }
          message.success('学院已删除')
          await refreshAll()
        }),
    })
  }

  // Grade Modal
  const showGradeModal = ref(false)
  const gradeMode = ref<'create' | 'edit'>('create')
  const gradeForm = reactive({ collegeId: '', oldGrade: '', grade: '' })

  function openCreateGrade(collegeId?: string) {
    gradeMode.value = 'create'
    gradeForm.collegeId = collegeId || selectedCollegeId.value || (colleges.value.length === 1 ? colleges.value[0]!.id : '')
    gradeForm.oldGrade = ''
    gradeForm.grade = ''
    showGradeModal.value = true
  }

  function openEditGrade(item: GradeItem) {
    gradeMode.value = 'edit'
    gradeForm.collegeId = item.collegeId
    gradeForm.oldGrade = item.grade
    gradeForm.grade = item.grade
    showGradeModal.value = true
  }

  const submitGrade = () =>
    loadData(submitting, async () => {
      const grade = gradeForm.grade.trim()
      if (!gradeForm.collegeId || !grade) throw new Error('请选择学院并填写年级')
      if (gradeMode.value === 'create') {
        await api('/admin/grades', { collegeId: gradeForm.collegeId, grade })
        setScope(gradeForm.collegeId, grade)
        message.success('年级已创建')
      } else {
        await api(
          '/admin/grades/rename',
          { collegeId: gradeForm.collegeId, oldGrade: gradeForm.oldGrade, newGrade: grade },
          'PUT',
        )
        if (selectedCollegeId.value === gradeForm.collegeId && selectedGrade.value === gradeForm.oldGrade) {
          selectedGrade.value = grade
        }
        message.success('年级已重命名，已同步关联班级与用户')
      }
      showGradeModal.value = false
      await refreshAll()
    })

  function removeGrade(item: GradeItem) {
    dialog.warning({
      title: '删除年级',
      content: `确定删除「${item.college} / ${item.grade}」吗？若仍有班级或账号绑定，操作将被拦截。`,
      positiveText: '删除',
      negativeText: '取消',
      onPositiveClick: () =>
        loadData(submitting, async () => {
          await api(
            `/admin/grades?collegeId=${encodeURIComponent(item.collegeId)}&grade=${encodeURIComponent(item.grade)}`,
            undefined,
            'DELETE',
          )
          if (selectedCollegeId.value === item.collegeId && selectedGrade.value === item.grade) {
            selectedGrade.value = ''
          }
          message.success('年级已删除')
          await refreshAll()
        }),
    })
  }

  // Class Modal
  const showClassModal = ref(false)
  const classMode = ref<'create' | 'edit'>('create')
  const classForm = reactive({ id: '', collegeId: '', grade: '', name: '' })

  const classFormGradeOptions = computed(() =>
    grades.value
      .filter((g) => g.collegeId === classForm.collegeId)
      .map((g) => ({ label: g.grade, value: g.grade })),
  )

  function openCreateClass() {
    classMode.value = 'create'
    classForm.id = ''
    classForm.collegeId = selectedCollegeId.value || (colleges.value.length === 1 ? colleges.value[0]!.id : '')
    classForm.grade = selectedGrade.value || (classFormGradeOptions.value.length === 1 ? classFormGradeOptions.value[0]!.value : '')
    classForm.name = ''
    showClassModal.value = true
  }

  function openEditClass(item: AdminClassItem) {
    classMode.value = 'edit'
    classForm.id = item.id
    classForm.collegeId = item.collegeId
    classForm.grade = item.grade
    classForm.name = item.name
    showClassModal.value = true
  }

  const submitClass = () =>
    loadData(submitting, async () => {
      const id = classForm.id.trim()
      const grade = classForm.grade.trim()
      const name = classForm.name.trim()
      const collegeId = classForm.collegeId
      if (!collegeId || !grade || !name) throw new Error('请选择学院、年级并填写班级名称')
      await api('/admin/classes', [{ id: id || undefined, collegeId, grade, name }], 'PUT')
      if (!id || (selectedCollegeId.value && selectedCollegeId.value !== collegeId) ||
          (selectedGrade.value && selectedGrade.value !== grade)) setScope(collegeId, grade)
      showClassModal.value = false
      message.success(classMode.value === 'create' ? '班级已创建' : '班级已更新')
      await refreshAll()
    })

  function removeClass(item: AdminClassItem) {
    dialog.warning({
      title: '删除班级',
      content: `确定删除班级「${item.name}」吗？若仍有用户、作业或待审变动引用，操作将被拦截。`,
      positiveText: '删除',
      negativeText: '取消',
      onPositiveClick: () =>
        loadData(submitting, async () => {
          await api('/admin/classes/' + encodeURIComponent(item.id), undefined, 'DELETE')
          message.success('班级已删除')
          await refreshAll()
        }),
    })
  }

  // Class Staff Modal
  const showStaffModal = ref(false)
  const staffForm = reactive({
    classId: '',
    classLabel: '',
    teacher: '' as string | null,
    assistants: [] as string[],
  })

  const openStaffModal = (item: AdminClassItem) =>
    loadData(submitting, async () => {
      await fetchStaffCandidates()
      staffForm.classId = item.id
      staffForm.classLabel = `${item.college} / ${item.grade} / ${item.name}`
      staffForm.teacher = item.teachers[0]?.username || null
      staffForm.assistants = item.assistants.map((a) => a.username)
      showStaffModal.value = true
    })

  const submitStaff = () =>
    loadData(submitting, async () => {
      await api(
        '/admin/classes/' + encodeURIComponent(staffForm.classId) + '/staff',
        { teacher: staffForm.teacher || '', assistants: staffForm.assistants },
        'PUT',
      )
      showStaffModal.value = false
      message.success('班级教务人员已保存')
      await fetchClasses()
    })

  // Migrate Students Modal
  const showMigrateModal = ref(false)
  const migrateForm = reactive({
    sourceId: '',
    sourceLabel: '',
    studentCount: 0,
    targetClassId: null as string | null,
  })

  const migrateTargetOptions = computed(() =>
    allClasses.value
      .filter((c) => c.id !== migrateForm.sourceId)
      .map((c) => ({ label: `${c.college} / ${c.grade} / ${c.name}`, value: c.id })),
  )

  const openMigrateModal = (item: AdminClassItem) =>
    loadData(submitting, async () => {
      await fetchAllClasses()
      migrateForm.sourceId = item.id
      migrateForm.sourceLabel = `${item.college} / ${item.grade} / ${item.name}`
      migrateForm.studentCount = item.studentCount
      migrateForm.targetClassId = null
      showMigrateModal.value = true
    })

  const submitMigrate = () =>
    loadData(submitting, async () => {
      if (!migrateForm.targetClassId) throw new Error('请选择目标班级')
      const res = await api<{ migrated: number }>(
        '/admin/classes/' + encodeURIComponent(migrateForm.sourceId) + '/migrate',
        { targetClassId: migrateForm.targetClassId },
      )
      showMigrateModal.value = false
      message.success(`已迁移 ${res.migrated} 名用户至目标班级`)
      await refreshAll()
    })

  onMounted(() => {
    void refreshAll()
  })

  return {
    loading,
    submitting,
    error,
    colleges,
    grades,
    filteredGrades,
    classes,
    pagination,
    selectedCollegeId,
    selectedGrade,
    classKeyword,
    collegeOptions,
    teacherOptions,
    taOptions,
    refreshAll,
    selectCollege,
    searchClasses,
    showCollegeModal,
    collegeMode,
    collegeForm,
    openCreateCollege,
    openEditCollege,
    submitCollege,
    removeCollege,
    showGradeModal,
    gradeMode,
    gradeForm,
    openCreateGrade,
    openEditGrade,
    submitGrade,
    removeGrade,
    showClassModal,
    classMode,
    classForm,
    classFormGradeOptions,
    openCreateClass,
    openEditClass,
    submitClass,
    removeClass,
    showStaffModal,
    staffForm,
    openStaffModal,
    submitStaff,
    showMigrateModal,
    migrateForm,
    migrateTargetOptions,
    openMigrateModal,
    submitMigrate,
  }
}
