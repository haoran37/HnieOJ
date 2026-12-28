<template>
  <div class="training-list-container page-shell">
    <div class="flat-card filter-section">
      <div class="filter-rows">
        <div class="search-row">
          <span class="fixed-label">查找题单</span>
          <n-input-group class="search-input-group">
            <n-input
              v-model:value="searchParams.keyword"
              placeholder="输入题单名称关键词..."
              size="small"
              clearable
              @keydown.enter="() => handleSearch()"
              @clear="() => handleSearch()"
            />
            <n-button type="primary" size="small" @click="() => handleSearch()">搜索</n-button>
          </n-input-group>
        </div>

        <div class="type-row">
          <div class="type-left">
            <span class="fixed-label">题单类型</span>
            <div class="type-tabs" role="tablist" aria-label="题单类型">
              <button
                type="button"
                role="tab"
                :aria-selected="searchParams.type === 'OFFICIAL'"
                class="type-btn"
                :class="{ 'is-active': searchParams.type === 'OFFICIAL' }"
                @click="toggleType('OFFICIAL')"
              >
                官方精选
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="searchParams.type === 'USER'"
                class="type-btn"
                :class="{ 'is-active': searchParams.type === 'USER' }"
                @click="toggleType('USER')"
              >
                用户分享
              </button>
            </div>
          </div>

          <div class="result-info">
            共计 <span class="count oj-mono oj-tabular">{{ total }}</span> 个题单
          </div>
        </div>
      </div>
    </div>

    <div class="table-wrapper flat-card oj-paginated-shell">
      <div
        class="oj-paginated-body training-table-body"
        :style="{ minHeight: `${tableMinHeight}px` }"
      >
        <n-data-table
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :row-key="(row: { id: string }) => row.id"
          :bordered="false"
          :scroll-x="920"
          class="custom-table"
        />
      </div>

      <div class="pagination-bar oj-pagination-footer">
        <n-pagination
          v-model:page="page"
          :page-count="Math.max(1, Math.ceil(total / pageSize))"
          :page-slot="7"
          @update:page="handlePageChange"
        >
          <template #prefix>
            <span class="pagination-prefix">共 {{ total }} 个题单</span>
          </template>
        </n-pagination>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useTrainingList } from '@/composables/oj/useTrainingList'
import { createTrainingColumns } from '@/utils/trainingColumns'

const router = useRouter()
const {
  tableData,
  loading,
  total,
  page,
  pageSize,
  searchParams,
  fetchTrainingSheets,
  handlePageChange,
  handleSearch,
  toggleType,
} = useTrainingList()

const tableMinHeight = computed(() =>
  total.value > pageSize.value ? Math.max(400, 46 + pageSize.value * 48) : 400,
)

const handleTitleClick = (id: string) => {
  router.push(`/training/${id}`)
}

const columns = createTrainingColumns(handleTitleClick)

onMounted(() => {
  void fetchTrainingSheets()
})
</script>

<style scoped lang="less">
.training-list-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.filter-section {
  padding: 14px 18px;

  .filter-rows {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .fixed-label {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--oj-text-primary);
    width: 64px;
    flex-shrink: 0;
  }

  .search-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;

    .search-input-group {
      width: 340px;
      max-width: 100%;
    }
  }

  .type-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;

    .type-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .type-tabs {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .type-btn {
      height: 28px;
      padding: 0 14px;
      font-size: 13px;
      font-weight: 500;
      font-family: inherit;
      color: var(--oj-text-secondary);
      background: var(--oj-bg-muted);
      border: 1px solid var(--oj-border-color);
      border-radius: var(--oj-radius-sm);
      cursor: pointer;
      transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;

      &:hover {
        color: var(--oj-color-primary);
        border-color: var(--oj-color-primary-border);
      }

      &.is-active {
        color: var(--oj-text-inverse);
        background: var(--oj-color-primary);
        border-color: var(--oj-color-primary);
        font-weight: 600;
      }

      &:focus-visible {
        outline: 2px solid var(--oj-color-primary);
        outline-offset: 2px;
      }
    }
  }

  .result-info {
    font-size: 13px;
    color: var(--oj-text-secondary);
    white-space: nowrap;

    .count {
      font-weight: 600;
      color: var(--oj-text-primary);
      margin: 0 2px;
    }
  }
}

.table-wrapper {
  overflow: hidden;

  .training-table-body {
    min-height: 400px;
  }

  .pagination-bar {
    padding: 12px 18px;
    border-top: 1px solid var(--oj-border-subtle);
  }

  .pagination-prefix {
    color: var(--oj-text-secondary);
    font-size: 13px;
  }
}
</style>
