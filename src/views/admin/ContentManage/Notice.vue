<template>
  <div class="notice-manage-page">
    <n-card :bordered="false" title="通知管理">
      <template #header-extra>
        <n-button size="small" type="primary" @click="openCreateModal">
          <template #icon><n-icon><MegaphoneOutline /></n-icon></template>
          发布新通知
        </n-button>
      </template>

      <n-space :size="8" align="center" wrap class="filters">
        <n-input
          v-model:value="filterKeyword"
          size="small"
          clearable
          placeholder="搜索通知标题或发布者"
          style="width: 240px"
        />
        <n-select
          v-model:value="filterType"
          size="small"
          clearable
          placeholder="全部类型"
          :options="typeOptions"
          style="width: 124px"
        />
        <n-button v-if="filterKeyword || filterType" size="small" secondary @click="resetFilters">
          重置
        </n-button>
      </n-space>

      <n-alert v-if="error" type="error" class="mb-3">
        {{ error }}
        <n-button text @click="refresh">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            :columns="columns"
            :data="paginatedList"
            :loading="loading"
            :row-key="(row: SystemNotice) => row.id"
            :scroll-x="980"
          />
        </div>

        <AdminPagination
          :page="currentPage"
          :page-size="pageSize"
          :total="totalCount"
          :page-sizes="[10, 20, 50]"
          unit="条通知"
          @update:page="currentPage = $event"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </n-card>

    <n-modal
      v-model:show="showModal"
      preset="card"
      title="发布系统通知"
      style="width: min(1240px, 94vw); height: min(85vh, 820px);"
      :mask-closable="false"
      :content-style="{ padding: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }"
    >
      <div class="modal-body-layout">
        <div class="left-panel">
          <div class="panel-scroll-content">
            <n-form label-placement="top" :model="formModel" size="small">
              <n-form-item label="通知标题" required>
                <n-input v-model:value="formModel.title" placeholder="请输入标题" />
              </n-form-item>
              <n-form-item label="通知类型" required>
                <n-select v-model:value="formModel.type" :options="typeOptions" />
              </n-form-item>

              <n-divider style="margin: 6px 0 14px 0" />

              <n-form-item label="发送范围" required>
                <n-radio-group v-model:value="formModel.targetMode">
                  <n-space vertical :size="6">
                    <n-radio value="BROADCAST_ROLE">按角色广播</n-radio>
                    <n-radio value="BROADCAST_COLLEGE">按学院广播</n-radio>
                    <n-radio value="BROADCAST_MAJOR">按年级广播</n-radio>
                    <n-radio value="BROADCAST_CLASS">按班级广播</n-radio>
                    <n-radio value="SPECIFIC_USER">选择特定用户</n-radio>
                  </n-space>
                </n-radio-group>
              </n-form-item>

              <div class="dynamic-selection-area">
                <n-alert v-if="broadcastState.error" type="error">
                  {{ broadcastState.error }}
                  <n-button text @click="broadcastState.reload">重试</n-button>
                </n-alert>
                <div v-if="formModel.targetMode === 'BROADCAST_ROLE'">
                  <n-checkbox-group v-model:value="formModel.selectedRoles">
                    <n-space>
                      <n-checkbox value="STUDENT" label="全体学生" />
                      <n-checkbox value="TA" label="全体助教" />
                      <n-checkbox value="TEACHER" label="全体教师" />
                      <n-checkbox value="ADMIN" label="全体管理" />
                    </n-space>
                  </n-checkbox-group>
                </div>

                <div v-else-if="formModel.targetMode === 'BROADCAST_COLLEGE'">
                  <div class="scrollable-checkbox-group">
                    <n-checkbox-group v-model:value="broadcastState.selectedCollegeIds">
                      <n-grid :cols="1" :y-gap="8">
                        <n-grid-item v-for="col in broadcastState.colleges" :key="col.value">
                          <n-checkbox :value="col.value" :label="col.label" />
                        </n-grid-item>
                      </n-grid>
                    </n-checkbox-group>
                  </div>
                </div>

                <div v-else-if="formModel.targetMode === 'BROADCAST_MAJOR'">
                  <n-form-item :show-label="false" class="mb-2">
                    <n-select
                      :value="broadcastState.collegeId"
                      :options="broadcastState.colleges"
                      :loading="broadcastState.loading"
                      :consistent-menu-width="false"
                      placeholder="请选择学院"
                      @update:value="broadcastState.selectCollege"
                    />
                  </n-form-item>
                  <n-card size="small" embedded v-if="broadcastState.collegeId">
                    <div class="scrollable-checkbox-group">
                      <n-checkbox-group v-model:value="broadcastState.selectedMajorIds">
                        <n-space vertical>
                          <n-checkbox v-for="m in broadcastState.grades" :key="m.value" :value="m.value" :label="m.label" />
                        </n-space>
                      </n-checkbox-group>
                    </div>
                  </n-card>
                </div>

                <div v-else-if="formModel.targetMode === 'BROADCAST_CLASS'">
                  <n-space vertical class="mb-2" :size="10">
                    <n-select
                      :value="broadcastState.collegeId"
                      :options="broadcastState.colleges"
                      :loading="broadcastState.loading"
                      :consistent-menu-width="false"
                      placeholder="请选择学院"
                      @update:value="broadcastState.selectCollege"
                    />
                    <n-select
                      :value="broadcastState.grade"
                      :options="broadcastState.grades"
                      :loading="broadcastState.gradesLoading"
                      placeholder="请选择年级"
                      :disabled="!broadcastState.collegeId"
                      @update:value="broadcastState.selectGrade"
                    />
                  </n-space>
                  <n-card size="small" embedded v-if="broadcastState.grade">
                    <div class="scrollable-checkbox-group">
                      <n-checkbox-group v-model:value="broadcastState.selectedClassIds">
                        <n-space vertical>
                          <n-checkbox v-for="c in broadcastState.classes" :key="c.value" :value="c.value" :label="c.label" />
                        </n-space>
                      </n-checkbox-group>
                    </div>
                  </n-card>
                </div>

                <div v-else-if="formModel.targetMode === 'SPECIFIC_USER'">
                  <n-space class="mb-2">
                    <n-button size="small" dashed type="info" @click="openStudentModal">
                      <template #icon><n-icon><SchoolOutline /></n-icon></template>
                      添加学生
                    </n-button>
                    <n-button size="small" dashed type="success" @click="openStaffModal">
                      <template #icon><n-icon><BriefcaseOutline /></n-icon></template>
                      添加教职工
                    </n-button>
                  </n-space>
                  <div class="user-tags-wrapper">
                    <n-empty v-if="!formModel.selectedSpecificUsers.length" description="暂未选择用户" size="small" />
                    <n-space v-else :size="[4, 4]">
                      <n-tag
                        v-for="(u, idx) in formModel.selectedSpecificUsers"
                        :key="u.value"
                        closable
                        size="small"
                        :bordered="false"
                        :type="getRoleTagType(u.role)"
                        @close="removeUserTag(idx)"
                      >
                        {{ u.name }}
                      </n-tag>
                    </n-space>
                  </div>
                </div>
              </div>
            </n-form>
          </div>
        </div>

        <div class="right-panel">
          <div class="editor-header">通知内容 *</div>
          <div class="editor-wrapper">
            <v-md-editor v-model="formModel.content" height="100%" placeholder="请输入通知内容..." />
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <n-space justify="end">
          <n-button size="small" @click="showModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="loading" @click="handleSubmit">确认发布</n-button>
        </n-space>
      </div>
    </n-modal>

    <n-modal v-model:show="showStudentModal" preset="card" title="添加学生" style="width: min(800px, 92vw)">
      <n-space vertical :size="12">
        <n-grid :x-gap="8" :cols="3">
          <n-grid-item>
            <n-select
              :value="studentState.collegeId"
              clearable
              :loading="studentState.loading"
              size="small"
              :options="studentState.colleges"
              :consistent-menu-width="false"
              placeholder="学院"
              @update:value="studentState.selectCollege"
            />
          </n-grid-item>
          <n-grid-item>
            <n-select
              :value="studentState.grade"
              clearable
              :consistent-menu-width="false"
              :loading="studentState.gradesLoading"
              size="small"
              :options="studentState.grades"
              placeholder="年级"
              :disabled="!studentState.collegeId"
              @update:value="studentState.selectGrade"
            />
          </n-grid-item>
          <n-grid-item>
            <n-select
              v-model:value="studentState.classId"
              size="small"
              :options="studentState.classes"
              :consistent-menu-width="false"
              placeholder="班级"
              clearable
              :loading="studentState.classesLoading"
              :disabled="!studentState.grade"
            />
          </n-grid-item>
        </n-grid>
        <n-alert v-if="studentState.error" type="error">
          {{ studentState.error }}
          <n-button text @click="studentState.reload">重试</n-button>
        </n-alert>
        <n-alert v-if="recipientsError" type="error">
          {{ recipientsError }}
          <n-button text @click="loadRecipients">重试</n-button>
        </n-alert>
        <div v-else-if="recipientsLoading" class="recipients-loading"><n-spin size="small" />正在加载学生…</div>
        <n-transfer
          v-else
          v-model:value="studentState.tempSelectedIds"
          :show-selected="false"
          :options="studentTransferOptions"
          source-title="可选学生"
          target-title="已选学生"
          filterable
          virtual-scroll
          style="height: 380px"
        />
      </n-space>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showStudentModal = false">取消</n-button>
          <n-button size="small" type="primary" :disabled="recipientsLoading || !!recipientsError" @click="confirmRecipients">确定</n-button>
        </n-space>
      </template>
    </n-modal>

    <n-modal v-model:show="showStaffModal" preset="card" title="添加教职工" style="width: min(700px, 92vw)">
      <n-space justify="space-between" align="center" wrap class="mb-2">
        <n-radio-group v-model:value="staffState.activeTab" size="small">
          <n-radio-button value="TEACHER" label="教师" />
          <n-radio-button value="TA" label="助教" />
          <n-radio-button value="ADMIN" label="管理员" />
        </n-radio-group>

        <n-input
          v-model:value="staffState.keyword"
          size="small"
          clearable
          placeholder="搜索姓名或登录账号"
          style="width: 210px"
        >
          <template #suffix><n-icon><SearchOutline /></n-icon></template>
        </n-input>
      </n-space>

      <div class="staff-select-box">
        <n-alert v-if="recipientsError" type="error">
          {{ recipientsError }}
          <n-button text @click="loadRecipients">重试</n-button>
        </n-alert>
        <div v-else-if="recipientsLoading" class="recipients-loading"><n-spin size="small" />正在加载教职工…</div>
        <n-empty v-else-if="!staffOptions.length" :description="staffState.keyword.trim() ? '没有匹配的教职工' : '此角色暂无可选账号'" />
        <n-checkbox-group v-else v-model:value="staffState.tempSelectedIds">
          <n-grid :cols="2" :y-gap="10">
            <n-grid-item v-for="u in staffOptions" :key="u.value">
              <n-checkbox :value="u.value" :label="u.label" />
            </n-grid-item>
          </n-grid>
        </n-checkbox-group>
      </div>

      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showStaffModal = false">取消</n-button>
          <n-button size="small" type="primary" :disabled="recipientsLoading || !!recipientsError" @click="confirmRecipients">确定添加所有选中</n-button>
        </n-space>
      </template>
    </n-modal>

    <n-modal v-model:show="showDetailModal" preset="card" title="通知详情" style="width: min(700px, 92vw)">
      <div v-if="currentDetail">
        <div class="detail-header">
          <h2 class="detail-title">
            <n-tag :type="getTypeTag(currentDetail.type)" :bordered="false" size="small">
              {{ getTypeLabel(currentDetail.type) }}
            </n-tag>
            <span>{{ currentDetail.title }}</span>
          </h2>
          <div class="detail-meta">
            <span><n-icon><PersonOutline /></n-icon> {{ currentDetail.publisher }}</span>
            <span class="oj-tabular"><n-icon><TimeOutline /></n-icon> {{ formatFullTime(currentDetail.publishTime) }}</span>
          </div>
        </div>
        <n-divider />
        <div class="detail-target-section">
          <div class="label">接收对象（{{ currentDetail.targetSummary }}）：</div>
          <div class="target-list-box">
            <n-scrollbar style="max-height: 150px">
              <n-space :size="[6, 6]" v-if="currentDetail.targetDetailList?.length">
                <n-tag v-for="name in currentDetail.targetDetailList" :key="name" size="small" :bordered="false" type="info">
                  {{ name }}
                </n-tag>
              </n-space>
              <span v-else class="text-gray">无详细列表</span>
            </n-scrollbar>
          </div>
        </div>
        <n-divider />
        <div class="detail-content">
          <v-md-preview :text="currentDetail.content" />
        </div>
      </div>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, h, ref, watch } from 'vue'
import { NTag, NButton, NSpace, NIcon, type DataTableColumns } from 'naive-ui'
import {
  MegaphoneOutline,
  EyeOutline,
  PersonOutline,
  TimeOutline,
  SchoolOutline,
  BriefcaseOutline,
  SearchOutline,
} from '@vicons/ionicons5'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight, getRoleTagType } from '@/utils/adminUi'
import { useNotice, NOTICE_TYPE_LABEL, type SystemNotice, type NoticeType } from '@/composables/admin/useNotice'

const {
  loading,
  error,
  refresh,
  showModal,
  showStudentModal,
  showStaffModal,
  showDetailModal,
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
  handleSubmit,
  openDetailModal,
  deleteNotice,
  formatFullTime,
} = useNotice()

const filterKeyword = ref('')
const filterType = ref<NoticeType | null>(null)
const currentPage = ref(1)
const pageSize = ref(10)

const filteredList = computed(() => {
  const kw = filterKeyword.value.trim().toLowerCase()
  return noticeList.value.filter((item) => {
    if (filterType.value && item.type !== filterType.value) return false
    if (kw && !item.title.toLowerCase().includes(kw) && !item.publisher.toLowerCase().includes(kw)) {
      return false
    }
    return true
  })
})

const totalCount = computed(() => filteredList.value.length)
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredList.value.slice(start, start + pageSize.value)
})
const tableMinHeight = computed(() => calcTableMinHeight(totalCount.value, pageSize.value))

watch([filterKeyword, filterType], () => {
  currentPage.value = 1
})
watch(totalCount, (total) => {
  const lastPage = Math.max(1, Math.ceil(total / pageSize.value))
  if (currentPage.value > lastPage) currentPage.value = lastPage
})

const handlePageSizeChange = (size: number) => {
  pageSize.value = size
  currentPage.value = 1
}

const resetFilters = () => {
  filterKeyword.value = ''
  filterType.value = null
}

const typeOptions = [
  { label: '系统通知', value: 'SYSTEM' },
  { label: '紧急通知', value: 'URGENT' },
  { label: '活动通知', value: 'ACTIVITY' },
  { label: '教务通知', value: 'ACADEMIC' },
]

const getTypeLabel = (type: string) => NOTICE_TYPE_LABEL[type as NoticeType] || type

const getTypeTag = (type: string) => {
  switch (type) {
    case 'URGENT':
      return 'error'
    case 'SYSTEM':
      return 'info'
    case 'ACADEMIC':
      return 'warning'
    default:
      return 'success'
  }
}

const columns: DataTableColumns<SystemNotice> = [
  {
    title: '序号',
    key: 'index',
    width: 68,
    align: 'center',
    render: (_, i) => h('span', { class: 'oj-tabular' }, (currentPage.value - 1) * pageSize.value + i + 1),
  },
  { title: '标题', key: 'title', minWidth: 240, ellipsis: { tooltip: true } },
  {
    title: '类型',
    key: 'type',
    width: 96,
    align: 'center',
    render: (row) =>
      h(NTag, { size: 'small', bordered: false, type: getTypeTag(row.type) }, () => getTypeLabel(row.type)),
  },
  { title: '接收对象', key: 'targetSummary', width: 200, ellipsis: { tooltip: true } },
  {
    title: '已读进度',
    key: 'readProgress',
    width: 100,
    align: 'center',
    render: (row) =>
      row.delivered && row.delivered > 0
        ? h('span', { class: 'oj-tabular' }, `${row.readCount ?? 0} / ${row.delivered}`)
        : h('span', { class: 'text-gray' }, '-'),
  },
  { title: '发布者', key: 'publisher', width: 110, ellipsis: { tooltip: true } },
  {
    title: '发布时间',
    key: 'publishTime',
    width: 164,
    render: (row) => h('span', { class: 'oj-tabular' }, formatFullTime(row.publishTime)),
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 6 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                secondary: true,
                type: 'primary',
                onClick: () => openDetailModal(row),
              },
              { icon: () => h(EyeOutline), default: () => '详情' },
            ),
            h(
              NButton,
              {
                size: 'tiny',
                secondary: true,
                type: 'error',
                onClick: () => deleteNotice(row),
              },
              { default: () => '删除' },
            ),
          ],
        },
      )
    },
  },
]
</script>

<style scoped lang="less">
.filters {
  margin-bottom: 12px;
}

.mb-3 {
  margin-bottom: 12px;
}

.mb-2 {
  margin-bottom: 8px;
}

.detail-content {
  :deep(.github-markdown-body) {
    padding: 0 !important;
  }
}

.modal-body-layout {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.left-panel {
  width: 400px;
  flex-shrink: 0;
  border-right: 1px solid var(--oj-border-color);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-scroll-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.right-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 16px;
  background-color: var(--oj-bg-muted);
  overflow: hidden;
}

.editor-header {
  font-weight: 600;
  margin-bottom: 8px;
  font-size: 13.5px;
  color: var(--oj-text-primary);
  flex-shrink: 0;
}

.editor-wrapper {
  flex: 1;
  min-height: 220px;
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  overflow: hidden;
}

.dynamic-selection-area {
  background-color: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-color);
  padding: 12px;
  border-radius: var(--oj-radius-sm);
  min-height: 88px;
}

.scrollable-checkbox-group {
  max-height: 220px;
  overflow-y: auto;
  padding: 6px;
  background: var(--oj-bg-card);
  border-radius: var(--oj-radius-xs);
  border: 1px solid var(--oj-border-subtle);
}

.user-tags-wrapper {
  margin-top: 8px;
  max-height: 140px;
  overflow-y: auto;
}

.modal-footer {
  padding: 14px 20px;
  border-top: 1px solid var(--oj-border-color);
  background: var(--oj-bg-card);
  flex-shrink: 0;
}

.recipients-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 380px;
  color: var(--oj-text-secondary);
}

.staff-select-box .recipients-loading {
  height: 100%;
}

.staff-select-box {
  height: 320px;
  overflow-y: auto;
  border: 1px solid var(--oj-border-color);
  padding: 14px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-muted);
}

.text-gray {
  color: var(--oj-text-tertiary);
  font-size: 12px;
}

.detail-header {
  .detail-title {
    margin: 0 0 8px 0;
    font-size: 18px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .detail-meta {
    font-size: 13px;
    color: var(--oj-text-tertiary);
    display: flex;
    gap: 16px;

    span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
  }
}

.detail-target-section {
  .label {
    font-weight: 600;
    color: var(--oj-text-secondary);
    font-size: 13.5px;
    margin-bottom: 6px;
  }

  .target-list-box {
    background: var(--oj-bg-muted);
    padding: 10px;
    border-radius: var(--oj-radius-sm);
    border: 1px solid var(--oj-border-color);
  }
}

@media (max-width: 960px) {
  .modal-body-layout {
    flex-direction: column;
    overflow-y: auto;
  }

  .left-panel {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--oj-border-color);
    overflow: visible;
  }

  .panel-scroll-content {
    overflow: visible;
  }

  .right-panel {
    min-height: 340px;
  }
}
</style>
