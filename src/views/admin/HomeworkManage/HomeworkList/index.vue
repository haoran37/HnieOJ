<template>
  <div class="homework-list-container">
    <n-card :bordered="false" title="作业列表">
      <template #header-extra>
        <n-button type="primary" size="small" @click="router.push({ name: 'AdminHomeworkAdd' })">
          添加作业
        </n-button>
      </template>

      <n-space vertical :size="12">
        <div class="toolbar">
          <div class="toolbar-left">
            <n-select
              :value="collegeId"
              :options="colleges"
              :loading="collegesLoading"
              :consistent-menu-width="false"
              placeholder="选择学院"
              size="small"
              clearable
              class="college-select"
              @update:value="handleCollegeChange"
            />
            <n-select
              :value="grade"
              :options="grades"
              :disabled="!collegeId"
              :loading="gradesLoading"
              placeholder="选择年级"
              size="small"
              clearable
              class="grade-select"
              @update:value="handleGradeChange"
            />
            <n-select
              :value="classId"
              :options="classes"
              :disabled="!grade"
              :loading="classesLoading"
              :consistent-menu-width="false"
              placeholder="选择班级"
              size="small"
              clearable
              class="class-select"
              @update:value="handleClassChange"
            />
            <n-select
              v-model:value="statusFilter"
              :options="STATUS_OPTIONS"
              placeholder="全部状态"
              size="small"
              clearable
              class="status-select"
              @update:value="handleFilterChange"
            />
            <n-input-group class="search-bar">
              <n-input
                v-model:value="searchKeyword"
                placeholder="搜索作业标题..."
                size="small"
                clearable
                @keyup.enter="handleSearch"
                @clear="handleSearch"
              />
              <n-button type="primary" size="small" @click="handleSearch">搜索</n-button>
            </n-input-group>
            <n-button v-if="hasActiveFilters" size="small" secondary @click="resetFilters">
              重置
            </n-button>
          </div>

          <div class="toolbar-right">
            <span v-if="selected.length" class="selected-count oj-tabular">已选 {{ selected.length }} 项</span>
            <n-button
              size="small"
              secondary
              :disabled="loading || !selected.length"
              @click="publishSelected(true)"
            >
              批量发布
            </n-button>
            <n-button
              size="small"
              secondary
              :disabled="loading || !selected.length"
              @click="publishSelected(false)"
            >
              批量撤下
            </n-button>
          </div>
        </div>

        <n-alert v-if="error" type="error">
          {{ error }}
          <n-button text @click="fetchHomeworks">重试</n-button>
        </n-alert>

        <div class="oj-paginated-shell">
          <div
            class="oj-paginated-body"
            :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
          >
            <n-data-table
              remote
              size="small"
              :columns="[{ type: 'selection' }, ...columns]"
              v-model:checked-row-keys="selected"
              :data="tableData"
              :loading="loading"
              :row-key="(row) => row.id"
              :scroll-x="1320"
            />
          </div>

          <AdminPagination
            :page="pagination.page"
            :page-size="pagination.pageSize"
            :total="pagination.itemCount"
            :page-sizes="[10, 20, 50]"
            unit="项作业"
            @update:page="pagination.onChange"
            @update:page-size="pagination.onUpdatePageSize"
          />
        </div>
      </n-space>
    </n-card>
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { NAlert, NCard, NButton, NSpace, NInput, NInputGroup, NDataTable, NSelect } from 'naive-ui'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { useHomeworkList } from '@/composables/admin/useHomeworkManage'
import { useBulkActivityPublication } from '@/composables/admin/activity'

const STATUS_OPTIONS = [
  { label: '进行中', value: 'running' },
  { label: '未开始', value: 'upcoming' },
  { label: '已截止', value: 'ended' },
]

const router = useRouter()
const {
  loading,
  error,
  tableData,
  pagination,
  columns,
  searchKeyword,
  statusFilter,
  collegeId,
  grade,
  classId,
  colleges,
  grades,
  classes,
  collegesLoading,
  gradesLoading,
  classesLoading,
  handleSearch,
  handleCollegeChange,
  handleGradeChange,
  handleClassChange,
  handleFilterChange,
  resetFilters,
  fetchHomeworks,
} = useHomeworkList()

const { selected, publishSelected } = useBulkActivityPublication(
  '作业',
  tableData,
  loading,
  fetchHomeworks,
)

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.itemCount, pagination.pageSize),
)

const hasActiveFilters = computed(() =>
  Boolean(
    searchKeyword.value.trim() || statusFilter.value || collegeId.value || grade.value || classId.value,
  ),
)

onMounted(() => {
  void fetchHomeworks()
})
</script>

<style scoped lang="less">
.homework-list-container {
  .toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }

  .toolbar-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .toolbar-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .selected-count {
    font-size: 12.5px;
    color: var(--oj-text-tertiary);
  }

  .college-select {
    width: 176px;
  }

  .grade-select {
    width: 112px;
  }

  .class-select {
    width: 132px;
  }

  .status-select {
    width: 112px;
  }

  .search-bar {
    width: 220px;
  }

  :deep(.n-data-table-td.col-secondary) {
    color: var(--oj-text-secondary);
    font-size: 13px;
  }

  :deep(.n-data-table-td.col-title .homework-title-link) {
    color: var(--oj-color-primary);
    text-decoration: none;
    font-weight: 500;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
