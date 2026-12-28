import { computed, ref } from 'vue'
import { query, useData } from '@/utils/api'

export interface ClassGroup {
  id: string
  name: string
  collegeId: string
  college: string
  grade: string
}

interface CollegeOption {
  id: string
  name: string
}

export interface ClassFilterOptions {
  enabled?: () => boolean
  endpoint?: () => string
}

export function useClassFilters(options?: (() => boolean) | ClassFilterOptions) {
  const enabled = typeof options === 'function' ? options : options?.enabled ?? (() => true)
  const endpoint =
    typeof options === 'function' ? () => '/classes' : options?.endpoint ?? (() => '/classes')

  const collegeId = ref<string | null>(null)
  const grade = ref<string | null>(null)
  const classId = ref<string | null>(null)

  const {
    data: collegesRaw,
    loading,
    error: collegesError,
    reload: reloadColleges,
  } = useData<CollegeOption[]>(() => (enabled() ? endpoint() + query({ view: 'colleges' }) : ''))

  const {
    data: gradesRaw,
    loading: gradesLoading,
    error: gradesError,
    reload: reloadGrades,
  } = useData<string[]>(() =>
    enabled() && collegeId.value
      ? endpoint() + query({ view: 'grades', collegeId: collegeId.value })
      : '',
  )

  const {
    data: classesRaw,
    loading: classesLoading,
    error: classesError,
    reload: reloadClasses,
  } = useData<ClassGroup[]>(() =>
    enabled() && collegeId.value && grade.value
      ? endpoint() + query({ view: 'classes', collegeId: collegeId.value, grade: grade.value })
      : '',
  )

  const colleges = computed(() =>
    (collegesRaw.value ?? []).map((item) => ({ value: item.id, label: item.name })),
  )
  const grades = computed(() =>
    collegeId.value ? (gradesRaw.value ?? []).map((value) => ({ value, label: value })) : [],
  )
  const classes = computed(() =>
    collegeId.value && grade.value
      ? (classesRaw.value ?? []).map((group) => ({ value: group.id, label: group.name }))
      : [],
  )

  const error = computed(() => collegesError.value || gradesError.value || classesError.value)

  function selectCollege(value: string | null) {
    collegeId.value = value
    grade.value = null
    classId.value = null
  }

  function selectGrade(value: string | null) {
    grade.value = value
    classId.value = null
  }

  async function reload() {
    if (collegesError.value) await reloadColleges()
    if (gradesError.value) await reloadGrades()
    if (classesError.value) await reloadClasses()
  }

  return {
    collegeId,
    grade,
    classId,
    colleges,
    grades,
    classes,
    selectCollege,
    selectGrade,
    loading,
    gradesLoading,
    classesLoading,
    error,
    reload,
  }
}
