<template>
  <div class="registration-page">
    <n-card :bordered="false" title="注册审核">
      <template #header-extra>
        <n-space :size="8">
          <n-button
            size="small"
            tag="a"
            href="/api/admin/import/registrations"
            :loading="submitting"
            @click.prevent="handleDownloadTemplate"
          >
            下载模板
          </n-button>
          <n-upload
            :max="1"
            accept=".xlsx"
            :show-file-list="false"
            :custom-request="handleExcelUpload"
          >
            <n-button size="small" type="primary">
              <template #icon>
                <n-icon :size="16"><CloudUploadOutline /></n-icon>
              </template>
              上传名单自动通过
            </n-button>
          </n-upload>
          <n-button
            size="small"
            type="success"
            secondary
            :disabled="submitting || selectedIds.length === 0"
            @click="handleBatchApprove"
          >
            <template #icon>
              <n-icon :size="16"><CheckmarkDoneOutline /></n-icon>
            </template>
            批量通过
          </n-button>
        </n-space>
      </template>

      <n-space class="filters" :size="8" align="center">
        <n-select v-model:value="state" size="small" :options="states" style="width: 124px" />
        <form @submit.prevent="search">
          <n-input-group>
            <n-input
              v-model:value="searchText"
              size="small"
              placeholder="账号、姓名、邮箱或班级"
              clearable
              style="width: 240px"
              @clear="search"
            />
            <n-button size="small" attr-type="submit" type="primary">查询</n-button>
          </n-input-group>
        </form>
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
            :row-key="(row: RegistrationItem) => row.uid"
            v-model:checked-row-keys="selectedIds"
            :scroll-x="1560"
          />
        </div>

        <AdminPagination
          :page="currentPage"
          :page-size="pageSize"
          :total="totalCount"
          :page-sizes="[10, 15, 20, 30, 50]"
          unit="条申请"
          @update:page="currentPage = $event"
          @update:page-size="pageSize = $event"
        />
      </div>
    </n-card>

    <n-modal
      v-model:show="showRejectModal"
      preset="card"
      title="打回申请"
      :mask-closable="false"
      style="width: min(560px, 92vw)"
    >
      <n-form label-placement="left" :label-width="80">
        <n-form-item label="用户">
          <n-input :value="`${rejectForm.name} (${rejectForm.uid})`" disabled />
        </n-form-item>
        <n-form-item label="邮箱">
          <n-input :value="rejectForm.email" disabled />
        </n-form-item>
        <n-form-item label="打回原因" required>
          <n-input
            v-model:value="rejectForm.reason"
            type="textarea"
            placeholder="请输入打回原因。申请人登录时可查看"
            :rows="4"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showRejectModal = false">取消</n-button>
          <n-button size="small" type="error" :loading="submitting" @click="handleRejectSubmit">
            确定打回
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import {
  NButton,
  NSpace,
  NTag,
  NIcon,
  type DataTableColumns,
  type UploadCustomRequestOptions,
} from 'naive-ui'
import { CloudUploadOutline, CheckmarkDoneOutline } from '@vicons/ionicons5'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { useRegistration, type RegistrationItem } from '@/composables/admin/useRegistration'

const {
  loading,
  submitting,
  paginatedList,
  searchText,
  search,
  state,
  error,
  refresh,
  totalCount,
  selectedIds,
  currentPage,
  pageSize,
  showRejectModal,
  rejectForm,
  handleApprove,
  openRejectModal,
  handleRejectSubmit,
  handleBatchApprove,
  handleUploadExcel,
  handleDownloadTemplate,
  formatFullTime,
} = useRegistration()

const tableMinHeight = computed(() => calcTableMinHeight(totalCount.value, pageSize.value))

const handleExcelUpload = async (options: UploadCustomRequestOptions) => {
  const { file } = options
  if (file.file) {
    await handleUploadExcel(file.file as File)
  }
}

const getStatusType = (status: string) => {
  if (status === 'approved') return 'success'
  if (status === 'rejected') return 'error'
  return 'warning'
}

const getStatusText = (status: string) => {
  if (status === 'approved') return '通过'
  if (status === 'rejected') return '打回'
  return '待处理'
}

const states = [
  { label: '待处理', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '已打回', value: 'rejected' },
  { label: '全部状态', value: '' },
]

const columns: DataTableColumns<RegistrationItem> = [
  { type: 'selection', disabled: (row) => row.status !== 'pending' },
  {
    title: 'UID',
    key: 'uid',
    width: 84,
    render: (row) => h('span', { class: 'oj-mono oj-tabular' }, row.uid),
  },
  {
    title: '账号',
    key: 'username',
    width: 130,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { class: 'oj-mono' }, row.username),
  },
  {
    title: '姓名',
    key: 'name',
    width: 100,
    ellipsis: { tooltip: true },
  },
  {
    title: '专业班级',
    key: 'major',
    width: 120,
    ellipsis: { tooltip: true },
  },
  {
    title: '学院',
    key: 'college',
    width: 160,
    ellipsis: { tooltip: true },
  },
  {
    title: 'QQ',
    key: 'qq',
    width: 110,
    ellipsis: { tooltip: true },
  },
  {
    title: '手机号',
    key: 'phone',
    width: 120,
    ellipsis: { tooltip: true },
  },
  {
    title: '邮箱',
    key: 'email',
    width: 180,
    ellipsis: { tooltip: true },
  },
  {
    title: 'IP',
    key: 'ip',
    width: 130,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { class: 'oj-mono oj-tabular' }, row.ip),
  },
  {
    title: '提交时间',
    key: 'submitTime',
    width: 160,
    render: (row) => h('span', { class: 'oj-tabular' }, formatFullTime(row.submitTime)),
  },
  {
    title: '审核时间',
    key: 'approveTime',
    width: 160,
    render: (row) =>
      h('span', { class: 'oj-tabular' }, row.approveTime ? formatFullTime(row.approveTime) : '-'),
  },
  {
    title: '状态',
    key: 'status',
    width: 84,
    align: 'center',
    render: (row) =>
      h(NTag, { size: 'small', type: getStatusType(row.status), bordered: false }, () =>
        getStatusText(row.status),
      ),
  },
  { title: '打回原因', key: 'rejectReason', width: 180, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 112,
    fixed: 'right',
    render(row) {
      if (row.status === 'pending') {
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
                  disabled: submitting.value,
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
      }
      return null
    },
  },
]
</script>

<style scoped lang="less">
.registration-page {
  .filters {
    margin-bottom: 12px;
  }

  .mb-3 {
    margin-bottom: 12px;
  }
}
</style>
