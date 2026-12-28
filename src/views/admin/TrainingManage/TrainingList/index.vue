<template>
  <div class="training-list-container">
    <n-card :bordered="false" title="题单管理">
      <template #header-extra>
        <n-button size="small" type="primary" @click="router.push({ name: 'AdminTrainingAdd' })">
          <template #icon><n-icon><AddOutline /></n-icon></template>
          添加题单
        </n-button>
      </template>

      <div class="toolbar">
        <n-input-group class="search-bar">
          <n-input
            v-model:value="searchKeyword"
            size="small"
            clearable
            placeholder="搜索题单名称"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <n-button size="small" type="primary" @click="handleSearch">搜索</n-button>
        </n-input-group>
        <n-space :size="8" align="center">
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
        </n-space>
      </div>

      <n-alert v-if="error" type="error" class="mb-3">
        {{ error }}
        <n-button text @click="fetchTrainings">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            remote
            :columns="[{ type: 'selection' }, ...columns]"
            v-model:checked-row-keys="selected"
            :row-key="(row: { id: number }) => row.id"
            :data="tableData"
            :loading="loading"
            :scroll-x="960"
          />
        </div>

        <AdminPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.itemCount"
          :page-sizes="[10, 20, 50]"
          unit="个题单"
          @update:page="handlePageChange"
          @update:page-size="pagination.onUpdatePageSize"
        />
      </div>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { AddOutline } from '@vicons/ionicons5'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { useTrainingManage } from '@/composables/admin/useTrainingManage'
import { useBulkActivityPublication } from '@/composables/admin/activity'

const router = useRouter()
const {
  loading,
  error,
  tableData,
  pagination,
  columns,
  handlePageChange,
  fetchTrainings,
  searchKeyword,
  handleSearch,
} = useTrainingManage()
const { selected, publishSelected } = useBulkActivityPublication('题单', tableData, loading, fetchTrainings)

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.itemCount, pagination.pageSize),
)

onMounted(() => {
  void fetchTrainings()
})
</script>

<style scoped lang="less">
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.search-bar {
  width: 280px;
  max-width: 100%;
}

.mb-3 {
  margin-bottom: 12px;
}

.selected-count {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}
</style>
