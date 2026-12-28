<template>
  <div class="org-page">
    <n-alert v-if="error" type="error" class="mb-3">
      {{ error }}
      <n-button text @click="refreshAll">重试</n-button>
    </n-alert>

    <div class="org-grid">
      <n-card :bordered="false" title="学院目录" class="org-sidebar">
        <template #header-extra>
          <n-button size="small" secondary type="primary" @click="openCreateCollege">
            <template #icon><n-icon><AddOutline /></n-icon></template>
            新建学院
          </n-button>
        </template>
        <n-input v-model:value="collegeQuery" clearable size="small" placeholder="搜索学院">
          <template #prefix><n-icon><SearchOutline /></n-icon></template>
        </n-input>
        <nav class="college-list" aria-label="学院目录">
          <button class="college-item" :aria-pressed="!selectedCollegeId" @click="selectCollege('')">
            <n-icon><GridOutline /></n-icon>
            <strong>全部学院</strong><span class="count">{{ colleges.length }}</span>
          </button>
          <button
            v-for="col in visibleColleges" :key="col.id"
            class="college-item" :aria-pressed="selectedCollegeId === col.id"
            @click="selectCollege(col.id)"
          >
            <n-icon><SchoolOutline /></n-icon>
            <span class="college-detail">
              <strong :title="col.name">{{ col.name }}</strong>
              <small>{{ col.gradeCount }} 个年级 · {{ col.classCount }} 个班级</small>
            </span>
            <n-icon v-if="selectedCollegeId === col.id"><ChevronForwardOutline /></n-icon>
          </button>
          <n-empty v-if="colleges.length && !visibleColleges.length" size="small" description="未找到学院" />
        </nav>
      </n-card>

      <n-card :bordered="false" class="org-main">
        <template #header>
          <div class="scope-title">
            <span>{{ currentCollege?.name || '全部班级' }}</span>
            <n-dropdown v-if="currentCollege" trigger="click" :options="collegeActions" @select="manageCollege">
              <n-button size="tiny" quaternary title="管理学院" aria-label="管理学院">
                <template #icon><n-icon><EllipsisHorizontalOutline /></n-icon></template>
              </n-button>
            </n-dropdown>
          </div>
        </template>
        <template #header-extra>
          <n-space :size="8" v-if="colleges.length">
            <n-button size="small" secondary @click="openCreateGrade()">新建年级</n-button>
            <n-button size="small" type="primary" @click="openCreateClass">
              <template #icon><n-icon><AddOutline /></n-icon></template>
              新建班级
            </n-button>
          </n-space>
        </template>

        <div v-if="currentCollege" class="grade-bar">
          <button :aria-pressed="!selectedGrade" @click="selectCollege(selectedCollegeId)">
            全部年级 <span>{{ currentCollege.classCount }}</span>
          </button>
          <button
            v-for="gr in filteredGrades" :key="gr.grade"
            :aria-pressed="selectedGrade === gr.grade"
            @click="selectCollege(selectedCollegeId, gr.grade)"
          >
            {{ gr.grade }} <span>{{ gr.classCount }}</span>
          </button>
          <n-dropdown v-if="currentGrade" trigger="click" :options="gradeActions" @select="manageGrade">
            <n-button text size="small">管理年级 <n-icon><ChevronDownOutline /></n-icon></n-button>
          </n-dropdown>
        </div>
        <div class="class-tools">
          <span class="summary">{{ classKeyword ? '搜索结果' : '行政班级' }}</span>
          <n-input
            :value="classKeyword" size="small" clearable placeholder="搜索班级、学院或年级"
            @update:value="searchClasses"
          >
            <template #prefix><n-icon><SearchOutline /></n-icon></template>
          </n-input>
        </div>
        <div class="oj-paginated-shell">
          <div class="oj-paginated-body" :style="tableMinHeight ? { minHeight: tableMinHeight + 'px' } : undefined">
            <n-data-table
              size="small" remote :columns="columns" :data="classes" :loading="loading"
              :row-key="(row: AdminClassItem) => row.id" :scroll-x="690"
            >
              <template #empty>
                <n-empty v-if="!loading && !error" :description="emptyText">
                  <template #extra>
                    <n-button v-if="classKeyword" size="small" @click="searchClasses('')">清空搜索</n-button>
                    <n-button v-else-if="!colleges.length" size="small" type="primary" @click="openCreateCollege">
                      创建第一个学院
                    </n-button>
                    <n-button v-else size="small" @click="openCreateClass">添加班级</n-button>
                  </template>
                </n-empty>
              </template>
            </n-data-table>
          </div>
          <AdminPagination
            :page="pagination.page" :page-size="pagination.pageSize" :total="pagination.itemCount"
            :page-sizes="[10, 20, 50]" unit="个班级"
            @update:page="pagination.onChange" @update:page-size="pagination.onUpdatePageSize"
          />
        </div>
      </n-card>
    </div>

    <!-- 学院弹窗 -->
    <n-modal
      v-model:show="showCollegeModal"
      preset="card"
      :title="collegeMode === 'create' ? '新建学院' : '重命名学院'"
      :mask-closable="false"
      style="width: min(440px, 92vw)"
    >
      <n-form label-placement="left" label-width="84" size="small" :disabled="submitting">
        <n-form-item label="学院名称" required>
          <n-input v-model:value="collegeForm.name" placeholder="例如：计算机学院" />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showCollegeModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="submitting" @click="submitCollege">
            保存
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 年级弹窗 -->
    <n-modal
      v-model:show="showGradeModal"
      preset="card"
      :title="gradeMode === 'create' ? '新建年级' : '重命名年级'"
      :mask-closable="false"
      style="width: min(440px, 92vw)"
    >
      <n-form label-placement="left" label-width="84" size="small" :disabled="submitting">
        <n-form-item label="所属学院" required>
          <n-select
            v-model:value="gradeForm.collegeId"
            :options="collegeOptions"
            :consistent-menu-width="false"
            :disabled="gradeMode === 'edit'"
            filterable
            placeholder="请选择学院"
          />
        </n-form-item>
        <n-form-item label="年级名称" required>
          <n-input v-model:value="gradeForm.grade" placeholder="例如：2024" />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showGradeModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="submitting" @click="submitGrade">
            保存
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 班级弹窗 -->
    <n-modal
      v-model:show="showClassModal"
      preset="card"
      :title="classMode === 'create' ? '新建班级' : '编辑班级'"
      :mask-closable="false"
      style="width: min(480px, 92vw)"
    >
      <n-form label-placement="left" label-width="84" size="small" :disabled="submitting">
        <n-form-item label="所属学院" required>
          <n-select
            :value="classForm.collegeId"
            @update:value="(value: string) => { classForm.collegeId = value; classForm.grade = '' }"
            :options="collegeOptions"
            :consistent-menu-width="false"
            filterable
            placeholder="请选择学院"
          />
        </n-form-item>
        <n-form-item label="所属年级" required>
          <n-select
            v-model:value="classForm.grade"
            :options="classFormGradeOptions"
            :consistent-menu-width="false"
            :disabled="!classForm.collegeId"
            filterable
            tag
            placeholder="选择年级，或输入新年级后按回车"
          />
        </n-form-item>
        <n-form-item label="班级名称" required>
          <n-input v-model:value="classForm.name" placeholder="例如：软工2401" />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showClassModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="submitting" @click="submitClass">
            保存
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 班级教务人员弹窗 -->
    <n-modal
      v-model:show="showStaffModal"
      preset="card"
      title="配置班级教务人员"
      :mask-closable="false"
      style="width: min(500px, 92vw)"
    >
      <n-form label-placement="top" size="small" :disabled="submitting">
        <n-form-item label="目标班级">
          <n-input :value="staffForm.classLabel" disabled />
        </n-form-item>
        <n-form-item label="任课教师">
          <n-select
            v-model:value="staffForm.teacher"
            :options="teacherOptions"
            clearable
            filterable
            placeholder="选择任课教师（可留空）"
          />
        </n-form-item>
        <n-form-item label="助教团队">
          <n-select
            v-model:value="staffForm.assistants"
            :options="taOptions"
            multiple
            clearable
            filterable
            placeholder="选择助教账号（可多选）"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showStaffModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="submitting" @click="submitStaff">
            保存
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 迁移学生弹窗 -->
    <n-modal
      v-model:show="showMigrateModal"
      preset="card"
      title="迁移班级学生"
      :mask-closable="false"
      style="width: min(520px, 92vw)"
    >
      <n-space vertical :size="12">
        <n-alert type="warning" :bordered="false">
          将原班级下所有绑定的 {{ migrateForm.studentCount }} 个账号一并迁移至目标班级，同步更新用户的学院、年级和班级展示信息。
        </n-alert>
        <n-form label-placement="top" size="small" :disabled="submitting">
          <n-form-item label="原班级">
            <n-input :value="migrateForm.sourceLabel" disabled />
          </n-form-item>
          <n-form-item label="目标班级" required>
            <n-select
              v-model:value="migrateForm.targetClassId"
              :options="migrateTargetOptions"
              filterable
              :consistent-menu-width="false"
              placeholder="请选择目标班级"
            />
          </n-form-item>
        </n-form>
      </n-space>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showMigrateModal = false">取消</n-button>
          <n-button
            size="small"
            type="primary"
            :loading="submitting"
            :disabled="!migrateForm.targetClassId"
            @click="submitMigrate"
          >
            确认迁移
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, h, ref, watch } from 'vue'
import { NButton, NSpace, NTag, NTooltip, NDropdown, type DataTableColumns } from 'naive-ui'
import { AddOutline, ChevronDownOutline, ChevronForwardOutline, EllipsisHorizontalOutline, GridOutline, SchoolOutline, SearchOutline } from '@vicons/ionicons5'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { copyToClipboard } from '@/utils/clipboard'
import { useOrganization } from '@/composables/admin/useOrganization'
import type { AdminClassItem } from '@/utils/dto'

const {
  loading,
  submitting,
  error,
  colleges,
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
} = useOrganization()

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.itemCount, pagination.pageSize),
)

const copyCode = (code: string) => {
  void copyToClipboard(code, `已复制编号 ${code}`)
}

const collegeQuery = ref('')
watch(selectedCollegeId, () => { collegeQuery.value = '' })
const visibleColleges = computed(() =>
  colleges.value.filter((c) => c.name.toLowerCase().includes(collegeQuery.value.trim().toLowerCase())),
)
const currentCollege = computed(() => colleges.value.find((c) => c.id === selectedCollegeId.value))
const currentGrade = computed(() => filteredGrades.value.find((g) => g.grade === selectedGrade.value))
const emptyText = computed(() => {
  if (classKeyword.value) return '没有匹配的班级'
  if (!colleges.value.length) return '先创建学院，再为学院添加年级和班级'
  return '这里还没有班级'
})
const collegeActions = [
  { key: 'rename', label: '重命名学院' },
  { key: 'copy', label: '复制学院编号' },
  { key: 'delete', label: '删除学院' },
]
const gradeActions = [
  { key: 'rename', label: '重命名年级' },
  { key: 'delete', label: '删除年级' },
]

function manageCollege(action: string) {
  const college = currentCollege.value
  if (!college) return
  if (action === 'rename') openEditCollege(college)
  if (action === 'copy') copyCode(college.id)
  if (action === 'delete') removeCollege(college)
}

function manageGrade(action: string) {
  const grade = currentGrade.value
  if (!grade) return
  if (action === 'rename') openEditGrade(grade)
  if (action === 'delete') removeGrade(grade)
}

const columns: DataTableColumns<AdminClassItem> = [
  {
    title: '班级 / 所属组织',
    key: 'name',
    minWidth: 172,
    render(row) {
      const detail = row.college + ' · ' + row.grade
      return h('div', { class: 'class-label' }, [
        h('strong', { title: row.name }, row.name),
        h('small', { title: detail }, detail),
      ])
    },
  },
  {
    title: '学生数',
    key: 'studentCount',
    width: 76,
    align: 'center',
    render: (row) => h('span', { class: 'oj-tabular' }, row.studentCount),
  },
  {
    title: '关联作业',
    key: 'homeworkCount',
    width: 84,
    align: 'center',
    render: (row) => h('span', { class: 'oj-tabular' }, row.homeworkCount),
  },
  {
    title: '任课教师 / 助教',
    key: 'staff',
    minWidth: 190,
    render(row) {
      const items = [
        ...row.teachers.map((u) => ({ label: `师 ${u.name || u.username}`, type: 'info' as const })),
        ...row.assistants.map((u) => ({ label: `助 ${u.name || u.username}`, type: 'success' as const })),
      ]
      if (!items.length) return h('span', { class: 'muted-cell' }, '未分配')
      const visible = items.slice(0, 2)
      const rest = items.slice(2)
      return h(
        NSpace,
        { size: 4, align: 'center', wrap: false },
        () => [
          ...visible.map((it) =>
            h(NTag, { size: 'small', bordered: false, type: it.type }, () => it.label),
          ),
          rest.length
            ? h(
                NTooltip,
                null,
                {
                  trigger: () => h(NTag, { size: 'small', bordered: false }, () => `+${rest.length}`),
                  default: () => rest.map((r) => r.label).join('、'),
                },
              )
            : null,
        ],
      )
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 164,

    render(row) {
      return h(NSpace, { size: 6, wrap: false }, () => [
        h(NButton, { size: 'tiny', secondary: true, type: 'primary', onClick: () => openEditClass(row) }, () => '编辑'),
        h(NButton, { size: 'tiny', secondary: true, onClick: () => openStaffModal(row) }, () => '教务'),
        h(NDropdown, {
          trigger: 'click',
          options: [
            { label: '迁移学生', key: 'move', disabled: !row.studentCount },
            { label: '复制班级编号', key: 'copy' },
            { label: '删除班级', key: 'delete' },
          ],
          onSelect(key: string) {
            if (key === 'move') void openMigrateModal(row)
            if (key === 'copy') copyCode(row.id)
            if (key === 'delete') removeClass(row)
          },
        }, () => h(NButton, { size: 'tiny', secondary: true }, () => '更多')),
      ])
    },
  },
]
</script>

<style scoped lang="less">
.mb-3 { margin-bottom: 12px; }
.org-grid {
  display: grid;
  grid-template-columns: minmax(240px, 24%) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.org-main, .org-sidebar { min-width: 0; }
.college-list {
  margin-top: 12px;
  display: grid;
  gap: 4px;
  max-height: 62vh;
  overflow: auto;
}
.college-item, .grade-bar button[aria-pressed] {
  cursor: pointer;
  background: transparent;
  border: 0;
  font: inherit;
  color: var(--oj-text-secondary);
  border-radius: var(--oj-radius-sm);
  &:hover { background: var(--oj-bg-hover); }
  &[aria-pressed='true'] {
    color: var(--oj-color-primary);
    background: var(--oj-color-primary-soft);
  }
}
.college-item {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  align-items: center;
  text-align: left;
  padding: 11px 12px;
  gap: 10px;
  .n-icon { font-size: 17px; }
}
.college-detail, :deep(.class-label) {
  display: grid;
  gap: 3px;
  min-width: 0;
  strong, small {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  small { font-size: 12px; color: var(--oj-text-tertiary); }
}
.scope-title, .grade-bar, .class-tools {
  display: flex;
  gap: 8px;
  align-items: center;
}
.scope-title { overflow-wrap: anywhere; }
.grade-bar {
  flex-wrap: wrap;
  border-bottom: 1px solid var(--oj-border-color);
  padding-bottom: 14px;
  margin-bottom: 16px;
  button[aria-pressed] {
    padding: 5px 12px;
    span { margin-left: 5px; font-size: 12px; opacity: .8; }
  }
  .n-button { margin-left: auto; }
}
.class-tools {
  justify-content: space-between;
  margin-bottom: 12px;
  .n-input { width: min(265px, 68%); }
}
.summary, :deep(.muted-cell) { color: var(--oj-text-tertiary); }

@media (max-width: 1040px) {
  .org-grid { grid-template-columns: minmax(0, 1fr); }
  .college-list { grid-template-columns: repeat(auto-fit, minmax(min(195px, 100%), 1fr)); max-height: 190px; }
}
@media (max-width: 600px) {
  .org-main :deep(.n-card-header) { flex-wrap: wrap; gap: 12px; }
  .org-sidebar :deep(.n-card-header) { flex-wrap: wrap; gap: 6px; }
  .org-main :deep(.n-card-header__main) { flex-basis: 100%; }
  .org-main :deep(.n-card-header__extra) { margin-left: 0; }
  .org-main :deep(.n-pagination) { flex-wrap: wrap; gap: 6px 0; }
  .org-main :deep(.admin-pagination-prefix) { white-space: nowrap; }
}
</style>
