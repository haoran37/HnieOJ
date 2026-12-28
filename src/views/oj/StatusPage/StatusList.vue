<template>
  <div class="status-page-container">
    <n-card :bordered="false" size="small" class="filter-card">
      <div class="filter-row">
        <n-tooltip trigger="hover">
          <template #trigger>
            <n-button
              secondary
              circle
              size="small"
              class="refresh-btn"
              aria-label="刷新状态列表"
              @click="handleRefresh"
            >
              <template #icon><n-icon><RefreshIcon /></n-icon></template>
            </n-button>
          </template>
          刷新列表
        </n-tooltip>

        <div class="filter-inputs">
          <n-input
            v-model:value="filters.problem"
            placeholder="题目 ID（如 P1001）"
            size="small"
            clearable
            style="width: 170px"
            @keydown.enter="handleSearch"
            @clear="handleSearch"
          />
          <n-input
            v-model:value="filters.user"
            placeholder="学号 / 用户名"
            size="small"
            clearable
            style="width: 165px"
            @keydown.enter="handleSearch"
            @clear="handleSearch"
          />
          <n-select
            v-model:value="filters.language"
            :options="langOptions"
            :consistent-menu-width="false"
            placeholder="语言"
            size="small"
            clearable
            style="width: 112px"
            @update:value="handleSearch"
          />
          <n-select
            v-model:value="filters.status"
            :options="statusOptions"
            :consistent-menu-width="false"
            :menu-props="{ style: { minWidth: '240px' } }"
            placeholder="状态"
            size="small"
            clearable
            style="width: 236px"
            @update:value="handleSearch"
          />
          <n-tag
            v-if="contestId"
            size="small"
            type="info"
            :bordered="false"
            :closable="!userStore.isNavRestricted"
            class="contest-chip"
            @close="clearContestFilter"
          >
            活动 #{{ contestId }}
          </n-tag>
        </div>

        <div class="filter-actions">
          <n-button v-if="hasActiveFilters" secondary size="small" @click="resetFilters">
            重置
          </n-button>
          <n-button type="primary" size="small" @click="handleSearch">
            <template #icon><n-icon><SearchIcon /></n-icon></template>
            搜索
          </n-button>
        </div>
      </div>
    </n-card>

    <n-alert v-if="error" type="error">
      {{ error }}
      <n-button text @click="handleRefresh">重试</n-button>
    </n-alert>

    <div class="table-wrapper">
      <n-card :bordered="false" content-style="padding: 0;" class="table-card">
        <div class="oj-paginated-shell">
          <div
            class="oj-paginated-body status-table-body"
            :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
          >
            <n-data-table
              :columns="columns"
              :data="listData"
              :loading="loading"
              :row-key="(row: { id: string | number }) => row.id"
              :striped="true"
              :single-line="false"
              :scroll-x="1254"
              size="small"
              class="status-table"
            />
          </div>

          <div class="pagination-bar oj-pagination-footer">
            <n-pagination
              v-model:page="page"
              v-model:page-size="pageSize"
              :page-count="Math.max(1, Math.ceil(total / pageSize))"
              :page-sizes="[20, 50, 100]"
              :page-slot="7"
              show-size-picker
              size="small"
              @update:page="handlePageChange"
              @update:page-size="handlePageSizeChange"
            >
              <template #prefix>共 {{ total }} 条记录</template>
            </n-pagination>
          </div>
        </div>
      </n-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { RefreshOutline as RefreshIcon, SearchOutline as SearchIcon } from '@vicons/ionicons5'
import { useStatusList } from '@/composables/oj/useStatusList'
import { useUserStore } from '@/stores/userStore'
import { createStatusColumns } from '@/utils/statusColumns'

const {
  loading,
  error,
  listData,
  total,
  page,
  pageSize,
  filters,
  contestId,
  fetchStatus,
  handlePageChange,
  handlePageSizeChange,
  handleSearch,
  handleRefresh,
  resetFilters,
  clearContestFilter,
} = useStatusList()

const router = useRouter()
const userStore = useUserStore()
const columns = createStatusColumns(router)

const hasActiveFilters = computed(() =>
  Boolean(
    filters.value.problem.trim() ||
      filters.value.user.trim() ||
      filters.value.language ||
      filters.value.status,
  ),
)

// 仅在多页切换时按页数锁高，单页不留空白行
const tableMinHeight = computed(() =>
  total.value > pageSize.value ? Math.round(39.2 + pageSize.value * 39.2) : 0,
)

const langOptions = [
  { label: 'C', value: 'c' },
  { label: 'C++', value: 'cpp' },
  { label: 'Java', value: 'java' },
  { label: 'Python3', value: 'python' },
  { label: 'Go', value: 'go' },
]

const statusOptions = [
  { label: 'Accepted', value: 'Accepted' },
  { label: 'Wrong Answer', value: 'Wrong Answer' },
  { label: 'Time Limit Exceeded', value: 'Time Limit Exceeded' },
  { label: 'Memory Limit Exceeded', value: 'Memory Limit Exceeded' },
  { label: 'Output Limit Exceeded', value: 'Output Limit Exceeded' },
  { label: 'Compile Error', value: 'Compile Error' },
  { label: 'Runtime Error', value: 'Runtime Error' },
  { label: 'System Error', value: 'System Error' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Running', value: 'Running' },
]

onMounted(() => {
  void fetchStatus()
})
</script>

<style scoped lang="less">
.status-page-container {
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.n-card.filter-card,
.n-card.table-card {
  border: none;
  box-shadow: none;
  border-radius: var(--oj-radius-sm);
}

.filter-card {
  .filter-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .refresh-btn {
    flex-shrink: 0;
  }

  .filter-inputs {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .contest-chip {
    flex-shrink: 0;
  }

  .filter-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
}

.table-wrapper {
  overflow: hidden;

  .pagination-bar {
    display: flex;
    justify-content: flex-end;
    padding: 12px 16px;
    border-top: 1px solid var(--oj-border-subtle);
  }
}

// 参照原仓库表格样式（14px 字号、8px 12px 内边距），列内着色仅写在单元格选择器下以防暗色 tooltip 字体被覆盖
:deep(.status-table) {
  .n-data-table-th {
    font-size: 14px;
    font-weight: 600;
    padding: 8px 12px;
    white-space: nowrap;
  }

  .n-data-table-td {
    font-size: 14px;
    line-height: 1.6;
    padding: 8px 12px;
    white-space: nowrap;
  }

  .n-data-table-td.col-name {
    color: var(--oj-text-primary);
    font-weight: 500;
  }

  .n-data-table-td.col-pid,
  .n-data-table-td.col-time {
    color: var(--oj-text-secondary);
  }

  .n-data-table-td .status-cell-link {
    color: var(--oj-color-primary);
    text-decoration: none;
    cursor: pointer;
    transition: color 0.16s ease;

    &.is-medium {
      font-weight: 500;
    }

    &:hover {
      color: var(--oj-color-primary-hover);
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  }
}
</style>
