<template>
  <div class="problem-list-container">
    <n-card :bordered="false" class="main-card">
      <div class="header-row">
        <div class="title">题目列表</div>
        <div class="actions">
          <n-space :size="8">
            <n-button size="small" type="primary" @click="router.push({ name: 'AdminProblemAdd' })">
              <template #icon><n-icon><AddOutline /></n-icon></template>
              添加
            </n-button>
            <n-button size="small" type="info" secondary @click="showImportModal = true">
              <template #icon><n-icon><CloudUploadOutline /></n-icon></template>
              导入
            </n-button>
            <n-button size="small" type="warning" secondary @click="showExportModal = true">
              <template #icon><n-icon><CloudDownloadOutline /></n-icon></template>
              导出
            </n-button>
          </n-space>
        </div>
      </div>

      <div class="toolbar-row">
        <n-space class="publication-actions" align="center" :size="8" wrap>
          <n-select
            size="small"
            :value="visibility"
            :options="visibilityOptions"
            style="width: 120px"
            @update:value="setVisibility"
          />
          <n-input-group style="width: 260px">
            <n-input
              v-model:value="searchKeyword"
              size="small"
              clearable
              placeholder="输入题目或PID搜索"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
            <n-button size="small" type="primary" secondary @click="handleSearch">
              <template #icon><n-icon><SearchOutline /></n-icon></template>
            </n-button>
          </n-input-group>
          <n-button
            size="small"
            secondary
            :disabled="busy || !selectedRows.length"
            @click="updateVisibility(true)"
          >
            批量公开
          </n-button>
          <n-button
            size="small"
            secondary
            :disabled="busy || !selectedRows.length"
            @click="updateVisibility(false)"
          >
            批量设为私有
          </n-button>
          <n-button
            v-if="canDelete()"
            size="small"
            secondary
            type="error"
            :disabled="busy || !selectedRows.length"
            @click="deleteSelected"
          >
            批量删除
          </n-button>
        </n-space>
      </div>

      <n-alert v-if="error" type="error" class="mb-3">
        {{ error }}
        <n-button text @click="fetchProblems">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            remote
            :row-key="(row: AdminProblemTableRow) => row.id"
            v-model:checked-row-keys="selectedRows"
            :columns="columns"
            :data="tableData"
            :loading="loading"
            :scroll-x="1240"
            class="problem-table"
          />
        </div>

        <AdminPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.itemCount"
          :page-sizes="[10, 20, 50]"
          unit="道题目"
          @update:page="pagination.onChange"
          @update:page-size="pagination.onUpdatePageSize"
        />
      </div>
    </n-card>

    <!-- 导入模态框 -->
    <n-modal
      v-model:show="showImportModal"
      preset="card"
      title="导入题目"
      style="width: min(560px, 92vw)"
    >
      <n-alert type="info" :bordered="false" class="mb-3">
        支持 HNIEOJ 导出的 JSON 和 ZIP。遇到同名题号时整批取消。
      </n-alert>
      <div class="upload-drop-area">
        <n-icon :size="28" color="var(--oj-text-tertiary)"><CloudUploadOutline /></n-icon>
        <p class="upload-hint">请选择要导入的题包文件（.json / .zip）</p>
        <input
          ref="importInput"
          type="file"
          accept=".json,.zip"
          class="import-file-input"
          @change="importProblems"
        />
      </div>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showImportModal = false">关闭</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 导出模态框 -->
    <n-modal
      v-model:show="showExportModal"
      preset="card"
      title="导出题目"
      style="width: min(820px, 92vw)"
    >
      <div class="export-filter">
        <n-input
          v-model:value="exportSearchKeyword"
          size="small"
          clearable
          placeholder="输入题目或PID搜索"
          @keyup.enter="handleExportSearch"
          @clear="handleExportSearch"
        />
        <n-button size="small" type="primary" @click="handleExportSearch">搜索</n-button>
      </div>
      <n-data-table
        size="small"
        :columns="exportColumns"
        :data="exportTableData"
        :checked-row-keys="selectedExportRows"
        :row-key="(row: AdminProblemTableRow) => row.id"
        :max-height="360"
        @update:checked-row-keys="handleExportSelection"
      />
      <template #footer>
        <div class="export-footer">
          <span class="selected-hint oj-tabular">已选 {{ selectedExportRows.length }} 题</span>
          <n-space :size="8">
            <n-button size="small" type="primary" @click="handleExport">导出 ZIP（含图片和测试数据）</n-button>
          </n-space>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  AddOutline,
  CloudUploadOutline,
  CloudDownloadOutline,
  SearchOutline,
} from '@vicons/ionicons5'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { useProblemManage, type AdminProblemTableRow } from '@/composables/admin/useProblemManage'

const router = useRouter()
const visibilityOptions = [
  { label: '全部状态', value: '' },
  { label: '公开', value: 'public' },
  { label: '私有', value: 'private' },
]
const {
  importProblems,
  showImportModal,
  showExportModal,
  searchKeyword,
  visibility,
  selectedRows,
  busy,
  setVisibility,
  updateVisibility,
  canDelete,
  deleteSelected,
  loading,
  error,
  fetchProblems,
  tableData,
  pagination,
  columns,
  handleSearch,
  exportSearchKeyword,
  exportTableData,
  exportColumns,
  selectedExportRows,
  handleExportSearch,
  handleExportSelection,
  handleExport,
} = useProblemManage()

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.itemCount, pagination.pageSize),
)
</script>

<style scoped lang="less">
.problem-list-container {
  display: flex;
  flex-direction: column;
}

.main-card {
  display: flex;
  flex-direction: column;
}

.header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  gap: 12px;
  flex-wrap: wrap;

  .title {
    font-size: 17px;
    font-weight: 700;
    color: var(--oj-text-primary);
  }

  .actions {
    display: flex;
    align-items: center;
  }
}

.toolbar-row {
  margin-bottom: 12px;
}

.mb-3 {
  margin-bottom: 12px;
}

.upload-drop-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 24px 16px;
  border: 1px dashed var(--oj-border-strong);
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-muted);

  .upload-hint {
    margin: 0;
    font-size: 13px;
    color: var(--oj-text-secondary);
  }

  .import-file-input {
    font-size: 13px;
    color: var(--oj-text-secondary);
  }
}

.export-filter {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.export-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;

  .selected-hint {
    font-size: 13px;
    color: var(--oj-text-secondary);
  }
}
</style>
