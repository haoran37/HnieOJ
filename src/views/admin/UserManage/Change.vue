<template>
  <div class="change-page">
    <n-card :bordered="false" title="信息修改审核">
      <template #header-extra>
        <n-space :size="8">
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
              placeholder="账号、姓名或 UID"
              clearable
              style="width: 220px"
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
            :row-key="(row: ChangeItem) => row.id"
            v-model:checked-row-keys="selectedIds"
            :scroll-x="1320"
            :row-props="handleRowProps"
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
          <n-input :value="rejectForm.username + ' (' + rejectForm.uid + ')'" disabled />
        </n-form-item>
        <n-form-item label="邮箱">
          <n-input :value="rejectForm.email" disabled />
        </n-form-item>
        <n-form-item label="打回原因" required>
          <n-input
            v-model:value="rejectForm.reason"
            type="textarea"
            placeholder="请输入打回原因。申请人可在个人设置查看"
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
import { NButton, NSpace, NTag, NIcon, type DataTableColumns } from 'naive-ui'
import { CheckmarkDoneOutline } from '@vicons/ionicons5'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { profileDifferences, profileReviewStatus } from '@/utils/profileReview'
import { useUserChange, type ChangeItem } from '@/composables/admin/useUserChange'

const {
  loading,
  submitting,
  paginatedList,
  state,
  searchText,
  search,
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
  formatFullTime,
} = useUserChange()

const tableMinHeight = computed(() => calcTableMinHeight(totalCount.value, pageSize.value))

const getStatusType = (status: string) => {
  if (status === 'approved') return 'success'
  if (status === 'rejected') return 'error'
  if (status === 'withdrawn') return 'default'
  return 'warning'
}

const states = [
  { label: '全部状态', value: '' },
  ...['pending', 'approved', 'rejected', 'withdrawn'].map((value) => ({
    label: profileReviewStatus(value),
    value,
  })),
]

const renderContent = (row: ChangeItem, side: 'before' | 'after') => {
  const fields = profileDifferences(row)
  return fields.map((field) => `${field.label}：${field[side] || '—'}`).join('，') || '—'
}

const handleRowProps = (row: ChangeItem) => {
  return {
    style: row.state !== 'pending' ? 'opacity: 0.72;' : undefined,
  }
}

const columns: DataTableColumns<ChangeItem> = [
  {
    type: 'selection',
    disabled(row: ChangeItem) {
      return row.state !== 'pending'
    },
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
    title: '申请原因',
    key: 'justification',
    width: 150,
    ellipsis: { tooltip: true },
  },
  {
    title: '原先内容',
    key: 'originalContent',
    width: 210,
    ellipsis: { tooltip: true },
    render: (row) => renderContent(row, 'before'),
  },
  {
    title: '修改内容',
    key: 'modifiedContent',
    width: 210,
    ellipsis: { tooltip: true },
    render: (row) => renderContent(row, 'after'),
  },
  {
    title: '提交时间',
    key: 'submitTime',
    width: 160,
    render: (row) => h('span', { class: 'oj-tabular' }, formatFullTime(row.created * 1000)),
  },
  {
    title: '状态',
    key: 'status',
    width: 88,
    align: 'center',
    render: (row) =>
      h(NTag, { size: 'small', type: getStatusType(row.state), bordered: false }, () =>
        profileReviewStatus(row.state),
      ),
  },
  {
    title: '操作',
    key: 'actions',
    width: 130,
    fixed: 'right',
    ellipsis: { tooltip: true },
    render(row) {
      if (row.state === 'pending') {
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
      return row.state === 'rejected' ? row.reason : '—'
    },
  },
]
</script>

<style scoped lang="less">
.change-page {
  .filters {
    margin-bottom: 12px;
  }

  .mb-3 {
    margin-bottom: 12px;
  }
}
</style>
