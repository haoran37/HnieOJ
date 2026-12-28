<template>
  <div class="homework-page-container">
    <div v-if="!userStore.isLogin" class="flat-card guest-gate">
      <n-result
        status="info"
        title="请登录后查看所属班级作业"
        description="作业按账号所属学院、年级和行政班级自动匹配，登录后即可查看本人或负责班级的全部作业。"
      >
        <template #footer>
          <n-button
            type="primary"
            size="small"
            @click="router.push({ path: '/login', query: { redirect: route.fullPath } })"
          >
            去登录
          </n-button>
        </template>
      </n-result>
    </div>

    <template v-else>
      <div class="flat-card filter-card">
        <div class="filter-header">
          <div class="header-left">
            <n-icon :size="18" class="header-icon"><SearchIcon /></n-icon>
            <span class="title">作业筛选</span>
          </div>

          <div v-if="isStudent" class="scope-pill-wrap">
            <span v-if="studentClassLabel" class="scope-pill">
              <n-icon :size="14"><SchoolIcon /></n-icon>
              <span>我的班级：{{ studentClassLabel }}</span>
            </span>
            <span v-else-if="!myClassesLoading" class="scope-pill is-warn">
              <span>未绑定行政班级</span>
              <n-button text type="primary" size="tiny" @click="router.push('/user/setting')">
                前往个人设置绑定
              </n-button>
            </span>
          </div>

          <div v-else-if="userStore.isLogin" class="scope-pill-wrap">
            <span class="scope-pill">{{ roles[userStore.userInfo.role] }}</span>
          </div>
        </div>

        <!-- 学生视图：隐式班级匹配，仅保留状态 / 任课教师 / 关键词 -->
        <n-grid v-if="isStudent" :x-gap="16" :y-gap="12" cols="1 s:2 m:3" responsive="screen">
          <n-grid-item>
            <div class="filter-item">
              <span class="label">状态</span>
              <n-select
                :value="statusFilter"
                :options="STATUS_OPTIONS"
                placeholder="全部状态"
                size="small"
                clearable
                @update:value="handleStatusChange"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">任课教师</span>
              <n-select
                :value="teacherId"
                :options="teachers"
                placeholder="全部任课教师"
                size="small"
                :loading="teachersLoading"
                :disabled="!studentClassId"
                clearable
                @update:value="handleTeacherChange"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">关键词</span>
              <div class="search-action">
                <n-input
                  v-model:value="searchKeyword"
                  placeholder="搜索作业标题..."
                  size="small"
                  clearable
                  @keydown.enter="handleSearch"
                  @clear="handleSearch"
                />
                <n-button type="primary" size="small" class="search-btn" @click="handleSearch">
                  <template #icon><n-icon><SearchIcon /></n-icon></template>
                  查询
                </n-button>
                <n-button v-if="hasActiveFilters" size="small" secondary @click="resetFilters">
                  重置
                </n-button>
              </div>
            </div>
          </n-grid-item>
        </n-grid>

        <!-- 教师 / 助教视图：分步懒加载 学院 → 年级 → 行政班级 + 状态 + 关键词 -->
        <n-grid v-else-if="isTeacherOrTA" :x-gap="14" :y-gap="12" cols="1 s:2 m:3 l:5" responsive="screen">
          <n-grid-item>
            <div class="filter-item">
              <span class="label">所属学院</span>
              <n-select
                :value="collegeId"
                :options="colleges"
                :loading="filterLoading"
                :consistent-menu-width="false"
                placeholder="请选择学院"
                size="small"
                clearable
                @update:value="setCollege"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">年级</span>
              <n-select
                :value="grade"
                :options="grades"
                :disabled="!collegeId"
                :loading="gradesLoading"
                placeholder="请选择年级"
                size="small"
                clearable
                @update:value="setGrade"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">行政班级</span>
              <n-select
                :value="classId"
                :options="classes"
                :disabled="!grade"
                :loading="classesLoading"
                :consistent-menu-width="false"
                placeholder="请选择班级"
                size="small"
                clearable
                @update:value="setClass"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">状态</span>
              <n-select
                :value="statusFilter"
                :options="STATUS_OPTIONS"
                placeholder="全部状态"
                size="small"
                clearable
                @update:value="handleStatusChange"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">关键词</span>
              <div class="search-action">
                <n-input
                  v-model:value="searchKeyword"
                  placeholder="搜索作业标题..."
                  size="small"
                  clearable
                  @keydown.enter="handleSearch"
                  @clear="handleSearch"
                />
                <n-button type="primary" size="small" class="search-btn" @click="handleSearch">
                  <template #icon><n-icon><SearchIcon /></n-icon></template>
                  查询
                </n-button>
                <n-button v-if="hasActiveFilters" size="small" secondary @click="resetFilters">
                  重置
                </n-button>
              </div>
            </div>
          </n-grid-item>
        </n-grid>

        <!-- 管理员视图：完整学院 / 年级 / 行政班级 / 任课教师懒加载级联 + 状态 + 关键词 -->
        <n-grid v-else :x-gap="14" :y-gap="12" cols="1 s:2 m:3 l:6" responsive="screen">
          <n-grid-item>
            <div class="filter-item">
              <span class="label">所属学院</span>
              <n-select
                :value="collegeId"
                :options="colleges"
                :loading="filterLoading"
                :consistent-menu-width="false"
                placeholder="请选择学院"
                size="small"
                clearable
                @update:value="setCollege"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">年级</span>
              <n-select
                :value="grade"
                :options="grades"
                placeholder="请选择年级"
                size="small"
                :disabled="!collegeId"
                :loading="gradesLoading"
                clearable
                @update:value="setGrade"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">行政班级</span>
              <n-select
                :value="classId"
                :options="classes"
                :consistent-menu-width="false"
                placeholder="请选择班级"
                size="small"
                :disabled="!grade"
                :loading="classesLoading"
                clearable
                @update:value="setClass"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">任课教师</span>
              <n-select
                :value="teacherId"
                :options="teachers"
                placeholder="全部教师"
                size="small"
                :loading="teachersLoading"
                :disabled="!classId"
                clearable
                @update:value="handleTeacherChange"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">状态</span>
              <n-select
                :value="statusFilter"
                :options="STATUS_OPTIONS"
                placeholder="全部状态"
                size="small"
                clearable
                @update:value="handleStatusChange"
              />
            </div>
          </n-grid-item>

          <n-grid-item>
            <div class="filter-item">
              <span class="label">关键词</span>
              <div class="search-action">
                <n-input
                  v-model:value="searchKeyword"
                  placeholder="作业标题..."
                  size="small"
                  clearable
                  @keydown.enter="handleSearch"
                  @clear="handleSearch"
                />
                <n-button type="primary" size="small" class="search-btn" @click="handleSearch">
                  <template #icon><n-icon><SearchIcon /></n-icon></template>
                  查询
                </n-button>
              </div>
            </div>
          </n-grid-item>
        </n-grid>
      </div>

      <n-alert v-if="listError || filterError || myClassesError || teachersError" type="error">
        {{ listError || filterError || myClassesError || teachersError }}
        <n-button text @click="retry">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell list-section" :class="{ 'is-multi-page': total > pageSize }">
        <n-spin :show="listLoading" class="oj-paginated-body">
          <div class="homework-grid">
            <template v-if="listData.length > 0">
              <ContestItem
                v-for="item in listData"
                :key="item.id"
                :title="item.title"
                :tags="item.tags"
                :source="resolveSourceText(item)"
                :begin-time="item.beginTime"
                :end-time="item.endTime"
                :participant-count="item.participantCount"
                :show-follow="false"
                :show-participants="false"
                :ended-label="'已截止'"
                :source-label="'课程 / 班级：'"
                :meta-text="formatProgressText(item)"
                @click="handleItemClick(item.id)"
              />
            </template>
            <div v-else-if="!listLoading" class="empty-state flat-card">
              <n-empty :description="emptyDescription">
                <template v-if="hasActiveFilters" #extra>
                  <n-button size="small" secondary @click="resetFilters">重置筛选条件</n-button>
                </template>
              </n-empty>
            </div>
          </div>
        </n-spin>

        <div class="oj-pagination-footer">
          <n-pagination
            v-model:page="page"
            v-model:page-size="pageSize"
            :item-count="Math.max(total, 0)"
            :page-count="Math.max(1, Math.ceil(total / pageSize))"
            :page-sizes="[10, 20, 50]"
            show-size-picker
            @update:page-size="page = 1"
          >
            <template #prefix>
              <span class="pagination-prefix">共 {{ total }} 项作业</span>
            </template>
          </n-pagination>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { SearchOutline as SearchIcon, SchoolOutline as SchoolIcon } from '@vicons/ionicons5'
import ContestItem from '@/components/ContestItem.vue'
import { useClassFilters, type ClassGroup } from '@/composables/oj/useClassFilters'
import { useHomeworkList } from '@/composables/oj/useHomeworkList'
import { useUserStore, UserRole } from '@/stores/userStore'
import { roles } from '@/utils/dto'
import { useData } from '@/utils/api'

const STATUS_OPTIONS = [
  { label: '进行中', value: 'running' },
  { label: '未开始', value: 'upcoming' },
  { label: '已截止', value: 'ended' },
]

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const isStudent = computed(
  () => userStore.isLogin && userStore.userInfo.role === UserRole.STUDENT,
)
const isTA = computed(() => userStore.isLogin && userStore.userInfo.role === UserRole.TA)
const isTeacherOrTA = computed(
  () => userStore.isLogin && !userStore.isAdmin && !isStudent.value,
)

const searchKeyword = ref('')
const teacherId = ref<string | null>(null)
const statusFilter = ref<string | null>(null)

const {
  collegeId,
  grade,
  classId,
  colleges,
  grades,
  classes,
  selectCollege,
  selectGrade,
  loading: filterLoading,
  gradesLoading,
  classesLoading,
  error: filterError,
  reload: reloadFilters,
} = useClassFilters({
  enabled: () => userStore.isLogin && !isStudent.value,
  endpoint: () => (userStore.isAdmin ? '/classes' : '/me/classes'),
})

const {
  data: myClassesData,
  loading: myClassesLoading,
  error: myClassesError,
  reload: reloadMyClasses,
} = useData<{ staffClasses: ClassGroup[]; studentClass: ClassGroup | null }>(() =>
  userStore.isLogin && !userStore.isAdmin ? '/me/classes' : '',
)

const staffClasses = computed(() => myClassesData.value?.staffClasses ?? [])
const studentClass = computed(() => myClassesData.value?.studentClass ?? null)
const studentClassId = computed(() => studentClass.value?.id ?? '')

const studentClassLabel = computed(() => {
  if (studentClass.value) {
    return `${studentClass.value.college} · ${studentClass.value.grade}级 · ${studentClass.value.name}`
  }
  if (userStore.userInfo.class) {
    return userStore.userInfo.college
      ? `${userStore.userInfo.college} · ${userStore.userInfo.class}`
      : userStore.userInfo.class
  }
  return ''
})

const myClassOptions = computed(() => {
  const seen = new Set<string>()
  const ids: string[] = []
  for (const c of staffClasses.value) {
    seen.add(c.id)
    ids.push(c.id)
  }
  if (isTA.value && studentClass.value && !seen.has(studentClass.value.id)) {
    ids.push(studentClass.value.id)
  }
  return ids
})

const activeClassIdForTeachers = computed(() => {
  if (isStudent.value) return studentClassId.value
  if (userStore.isAdmin) return classId.value || ''
  return ''
})

const {
  data: staff,
  loading: teachersLoading,
  error: teachersError,
  reload: reloadTeachers,
} = useData<{ id: number; role: string; username: string; name: string }[]>(() =>
  userStore.isLogin && activeClassIdForTeachers.value
    ? '/classes/' + encodeURIComponent(activeClassIdForTeachers.value) + '/staff'
    : '',
)

const teachers = computed(() =>
  (staff.value ?? [])
    .filter((user) => user.role === 'TEACHER')
    .map((user) => ({ label: user.name || user.username, value: String(user.id) })),
)

const param = (name: string) =>
  typeof route.query[name] === 'string' ? String(route.query[name]) : undefined

const {
  listData,
  total,
  page,
  pageSize,
  loading: listLoading,
  error: listError,
  reload,
} = useHomeworkList(
  () => ({
    collegeId: !isStudent.value ? param('collegeId') : undefined,
    grade: !isStudent.value ? param('grade') : undefined,
    classId: !isStudent.value ? param('classId') : undefined,
    teacherId: userStore.isLogin ? param('teacherId') : undefined,
    status: param('status'),
    q: param('q'),
  }),
  () => userStore.isLogin,
)

const hasActiveFilters = computed(() =>
  Boolean(
    searchKeyword.value.trim() ||
      statusFilter.value ||
      teacherId.value ||
      classId.value ||
      collegeId.value ||
      grade.value,
  ),
)

const emptyDescription = computed(() => {
  if (hasActiveFilters.value) return '未找到符合筛选条件的作业'
  if (isStudent.value && !studentClassLabel.value) {
    return '账号尚未绑定行政班级，绑定后将自动匹配所属作业'
  }
  if (isTeacherOrTA.value && myClassOptions.value.length === 0) {
    return '暂未分配负责班级，请联系管理员配置班级任课信息'
  }
  return '暂无相关作业'
})

watch(
  () => route.query,
  () => {
    collegeId.value = param('collegeId') || null
    grade.value = param('grade') || null
    classId.value = param('classId') || null
    teacherId.value = param('teacherId') || null
    statusFilter.value = param('status') || null
    searchKeyword.value = param('q') || ''
    page.value = 1
  },
  { immediate: true },
)

function updateQuery(patch: Record<string, string | undefined>) {
  page.value = 1
  const next: Record<string, string | undefined> = {
    q: searchKeyword.value.trim() || undefined,
    status: statusFilter.value || undefined,
    collegeId: !isStudent.value ? collegeId.value || undefined : undefined,
    grade: !isStudent.value ? grade.value || undefined : undefined,
    classId: !isStudent.value ? classId.value || undefined : undefined,
    teacherId: isStudent.value || userStore.isAdmin ? teacherId.value || undefined : undefined,
    ...patch,
  }
  return router.replace({ query: next })
}

function setCollege(value: string | null) {
  selectCollege(value)
  teacherId.value = null
  return updateQuery({
    collegeId: value || undefined,
    grade: undefined,
    classId: undefined,
    teacherId: undefined,
  })
}

function setGrade(value: string | null) {
  selectGrade(value)
  teacherId.value = null
  return updateQuery({
    grade: value || undefined,
    classId: undefined,
    teacherId: undefined,
  })
}

function setClass(value: string | null) {
  classId.value = value
  teacherId.value = null
  return updateQuery({
    classId: value || undefined,
    teacherId: undefined,
  })
}

function handleStatusChange(value: string | null) {
  statusFilter.value = value
  return updateQuery({ status: value || undefined })
}

function handleTeacherChange(value: string | null) {
  teacherId.value = value
  return updateQuery({ teacherId: value || undefined })
}

function handleSearch() {
  return updateQuery({ q: searchKeyword.value.trim() || undefined })
}

function resetFilters() {
  selectCollege(null)
  teacherId.value = null
  statusFilter.value = null
  searchKeyword.value = ''
  page.value = 1
  return router.replace({ query: {} })
}

function resolveSourceText(item: {
  source: string
  classNames: string[]
  legacyClass: string
}) {
  if (item.source) return item.source
  if (item.classNames.length > 0) return item.classNames.join(' / ')
  if (item.legacyClass) return item.legacyClass
  return '公开作业'
}

function formatProgressText(item: { count: number; solved: number }) {
  if (!item.count || item.count <= 0) return ''
  if (isStudent.value || isTA.value) {
    return `已完成 ${item.solved} / ${item.count} 题`
  }
  return `共 ${item.count} 题`
}

const handleItemClick = (id: string) => router.push('/homework/' + id)

async function retry() {
  if (listError.value) await reload()
  if (filterError.value) await reloadFilters()
  if (myClassesError.value) await reloadMyClasses()
  if (teachersError.value) await reloadTeachers()
}
</script>

<style scoped lang="less">
.homework-page-container {
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.guest-gate {
  padding: 56px 24px;
}

.filter-card {
  padding: 16px 20px;

  .filter-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 14px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--oj-border-subtle);

    .header-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .header-icon {
      color: var(--oj-color-primary);
    }

    .title {
      font-size: 15px;
      font-weight: 600;
      color: var(--oj-text-primary);
    }

    .scope-pill-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .scope-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12.5px;
      font-weight: 500;
      color: var(--oj-text-secondary);
      background: var(--oj-bg-muted);
      border: 1px solid var(--oj-border-color);
      border-radius: var(--oj-radius-pill);
      padding: 3px 10px;

      &.is-warn {
        color: var(--oj-color-warning);
        border-color: rgba(240, 160, 32, 0.4);
        background: rgba(240, 160, 32, 0.08);
      }
    }
  }

  .filter-item {
    display: flex;
    flex-direction: column;
    gap: 6px;

    .label {
      font-size: 12.5px;
      font-weight: 500;
      color: var(--oj-text-secondary);
    }
  }

  .search-action {
    display: flex;
    gap: 8px;

    .search-btn {
      flex-shrink: 0;
    }
  }
}

.list-section {
  display: flex;
  flex-direction: column;

  .homework-grid {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 18px;

    .empty-state {
      padding: 56px 20px;
    }
  }

  .pagination-prefix {
    font-size: 13px;
    color: var(--oj-text-tertiary);
    margin-right: 4px;
  }
}

.oj-paginated-shell.is-multi-page .oj-paginated-body {
  min-height: 440px;
}

.oj-pagination-footer {
  display: flex;
  justify-content: center;
  padding-bottom: 16px;
}
</style>
