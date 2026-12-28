<template>
  <div class="achievement-manage-page">
    <n-card :bordered="false" title="成就认证审核">
      <template #header-extra>
        <n-space :size="8">
          <n-button size="small" @click="showGrant = true">授予成就</n-button>
          <n-button
            size="small"
            type="success"
            secondary
            :disabled="selectedIds.length === 0"
            @click="handleBatchApprove"
          >
            <template #icon><n-icon><CheckmarkCircleOutline /></n-icon></template>
            批量通过
          </n-button>
        </n-space>
      </template>

      <n-space :size="8" align="center" wrap class="filters">
        <n-input
          v-model:value="filters.keyword"
          size="small"
          placeholder="用户名 / UID / 事项名称"
          clearable
          style="width: 240px"
        />
        <n-select
          v-model:value="filters.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 120px"
        />
        <n-select
          v-model:value="filters.college"
          size="small"
          placeholder="学院"
          clearable
          filterable
          :consistent-menu-width="false"
          :options="collegeOptions"
          style="width: 190px"
        />
        <n-button size="small" secondary @click="resetFilters">重置</n-button>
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
            :row-key="(row: AchievementApplication) => row.id"
            v-model:checked-row-keys="selectedIds"
            :scroll-x="1480"
          />
        </div>

        <AdminPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :total="totalCount"
          :page-sizes="[10, 20, 50]"
          unit="条申请"
          @update:page="pagination.onChange"
          @update:page-size="pagination.onUpdatePageSize"
        />
      </div>
    </n-card>

    <n-modal
      v-model:show="showGrant"
      preset="card"
      title="授予成就"
      :mask-closable="false"
      style="width: min(500px, 92vw)"
    >
      <n-form label-placement="left" :label-width="80">
        <n-form-item label="获奖账号" required>
          <n-input v-model:value="grantForm.username" placeholder="请输入登录账号" />
        </n-form-item>
        <n-form-item label="成就标题" required>
          <n-input v-model:value="grantForm.title" placeholder="请输入成就名称" />
        </n-form-item>
        <n-form-item label="说明">
          <n-input type="textarea" v-model:value="grantForm.body" :rows="3" placeholder="可填写奖项说明" />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showGrant = false">取消</n-button>
          <n-button size="small" type="primary" :loading="submitting" @click="grant">确认授予</n-button>
        </n-space>
      </template>
    </n-modal>

    <n-modal
      v-model:show="showRejectModal"
      preset="card"
      title="打回申请"
      style="width: min(500px, 92vw)"
      :mask-closable="false"
    >
      <n-form label-placement="left" :label-width="80">
        <n-form-item label="打回原因" required>
          <n-input
            v-model:value="rejectReason"
            type="textarea"
            placeholder="请输入打回原因"
            :rows="4"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showRejectModal = false">取消</n-button>
          <n-button size="small" type="error" :loading="submitting" @click="handleRejectSubmit">
            确认打回
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <n-modal
      v-model:show="showFileModal"
      preset="card"
      title="证明文件预览"
      style="width: min(820px, 92vw)"
    >
      <div class="file-preview">
        <img v-if="previewFileType === 'image'" :src="previewFileUrl" alt="证明文件" style="max-width: 100%" />
        <iframe v-else-if="previewFileType === 'pdf'" :src="previewFileUrl" style="width: 100%; height: 600px; border: none;"></iframe>
        <div v-else>不支持预览的文件类型</div>
      </div>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import { NButton, NTag, NSpace, NIcon, type DataTableColumns } from 'naive-ui'
import { CheckmarkCircleOutline, EyeOutline } from '@vicons/ionicons5'
import { formatFullTime } from '@/composables/useTime'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import {
  useAchievementManage,
  type AchievementApplication,
} from '@/composables/admin/useAchievementManage'

const {
  grantForm,
  showGrant,
  grant,
  loading,
  error,
  refresh,
  submitting,
  selectedIds,
  showRejectModal,
  rejectReason,
  showFileModal,
  previewFileUrl,
  previewFileType,
  filters,
  pagination,
  paginatedList,
  totalCount,
  statusOptions,
  collegeOptions,
  resetFilters,
  handlePreview,
  handleApprove,
  openRejectModal,
  handleRejectSubmit,
  handleBatchApprove,
} = useAchievementManage()

const tableMinHeight = computed(() =>
  calcTableMinHeight(totalCount.value, pagination.pageSize),
)

const columns: DataTableColumns<AchievementApplication> = [
  {
    type: 'selection',
    disabled: (row) => row.status !== 'pending',
  },
  {
    title: 'UID',
    key: 'uid',
    width: 84,
    render: (row) =>
      h(
        'a',
        {
          href: `/user/${row.uid}`,
          target: '_blank',
          class: 'oj-link oj-mono oj-tabular',
        },
        row.uid,
      ),
  },
  {
    title: '账号',
    key: 'username',
    width: 120,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { class: 'oj-mono' }, row.username),
  },
  {
    title: '专业班级',
    key: 'class',
    width: 140,
    ellipsis: { tooltip: true },
    render: (row) => row.class || '-',
  },
  {
    title: '学院',
    key: 'college',
    width: 170,
    ellipsis: { tooltip: true },
    render: (row) => row.college || '-',
  },
  {
    title: '比赛/事项名称',
    key: 'title',
    width: 210,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { style: 'font-weight: 500' }, row.title),
  },
  {
    title: '证明文件',
    key: 'file',
    width: 96,
    align: 'center',
    render: (row) =>
      h(
        NButton,
        {
          size: 'tiny',
          secondary: true,
          type: 'info',
          onClick: () => handlePreview(row),
        },
        { icon: () => h(EyeOutline), default: () => '查看' },
      ),
  },
  {
    title: '详情',
    key: 'description',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row) => row.description || '-',
  },
  {
    title: '提交时间',
    key: 'submitTime',
    width: 160,
    render: (row) => h('span', { class: 'oj-tabular' }, formatFullTime(row.submitTime)),
  },
  {
    title: '状态',
    key: 'status',
    width: 88,
    align: 'center',
    render: (row) => {
      const type = ({ approved: 'success', rejected: 'error', pending: 'warning', revoked: 'default' } as const)[row.status]
      const label = { approved: '通过', rejected: '打回', pending: '待处理', revoked: '已撤销' }[row.status]
      return h(NTag, { type, size: 'small', bordered: false }, () => label)
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 112,
    fixed: 'right',
    render: (row) => {
      if (row.status !== 'pending') return null

      return h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'success',
                secondary: true,
                onClick: () => handleApprove(row),
              },
              { default: () => '通过' },
            ),
            h(
              NButton,
              {
                size: 'tiny',
                type: 'error',
                secondary: true,
                onClick: () => openRejectModal(row),
              },
              { default: () => '打回' },
            ),
          ],
        },
      )
    },
  },
]
</script>

<style scoped lang="less">
.achievement-manage-page {
  .filters {
    margin-bottom: 12px;
  }

  .mb-3 {
    margin-bottom: 12px;
  }
}

.file-preview {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 160px;
}
</style>
