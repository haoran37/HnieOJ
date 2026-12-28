<template>
  <div class="rejudge-page">
    <n-card :bordered="false" title="重判题目">
      <template #header-extra>
        <n-button size="small" type="primary" @click="showAddModal = true">
          添加重判
        </n-button>
      </template>

      <n-alert v-if="error" type="error" class="mb-3">
        {{ error }}
        <n-button text @click="reload">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            remote
            :columns="columns"
            :data="rejudgeList"
            :loading="loading"
            :row-key="(row: RejudgeTask) => row.id"
            :scroll-x="1120"
          />
        </div>

        <AdminPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.itemCount"
          :page-sizes="[10, 20, 50]"
          unit="条任务"
          @update:page="pagination.onChange"
          @update:page-size="pagination.onUpdatePageSize"
        />
      </div>
    </n-card>

    <n-modal
      v-model:show="showAddModal"
      preset="card"
      title="添加重判任务"
      :mask-closable="false"
      style="width: min(520px, 92vw)"
    >
      <n-form label-placement="left" :label-width="80">
        <n-form-item label="重判对象">
          <n-select v-model:value="addForm.target" :options="targets" @update:value="addForm.value = ''" />
        </n-form-item>
        <n-form-item label="编号" required>
          <n-input v-model:value="addForm.value" :placeholder="targetPlaceholder" />
        </n-form-item>
        <n-form-item label="时间范围">
          <n-radio-group v-model:value="addForm.rangeType">
            <n-space>
              <n-radio value="all">全部时间</n-radio>
              <n-radio value="custom">自定义</n-radio>
            </n-space>
          </n-radio-group>
        </n-form-item>
        <n-form-item v-if="addForm.rangeType === 'custom'" label="选择时间">
          <n-date-picker
            v-model:value="addForm.range"
            type="datetimerange"
            clearable
            style="width: 100%"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showAddModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="busy" @click="handleAddRejudge">确认</n-button>
        </n-space>
      </template>
    </n-modal>

    <n-modal
      v-model:show="showDetailModal"
      preset="card"
      title="重判详情"
      style="width: min(920px, 94vw)"
    >
      <n-space vertical :size="12">
        <n-radio-group v-model:value="all" size="small">
          <n-radio-button :value="true">全部提交</n-radio-button>
          <n-radio-button :value="false">判决有变化</n-radio-button>
        </n-radio-group>

        <n-alert v-if="detailError" type="error">
          {{ detailError }}
          <n-button text @click="reloadDetails">重试</n-button>
        </n-alert>

        <n-data-table
          size="small"
          :columns="detailColumns"
          :data="details?.rows || []"
          :loading="detailLoading"
          :max-height="460"
          :scroll-x="780"
        />

        <AdminPagination
          :page="detailPage"
          :page-size="detailSize"
          :total="details?.total || 0"
          :page-sizes="[10, 20, 50]"
          unit="条提交"
          @update:page="detailPage = $event"
          @update:page-size="detailSize = $event"
        />
      </n-space>
    </n-modal>
  </div>
</template>

<script lang="ts" setup>
import { computed, h } from 'vue'
import {
  NButton,
  NDataTable,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NRadioGroup,
  NRadio,
  NSpace,
  NDatePicker,
  NProgress,
  type DataTableColumns,
} from 'naive-ui'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { useRejudge, type RejudgeTask, type RejudgeDetail } from '@/composables/admin/useRejudge'
import { statusConfig } from '@/utils/statusColumns'

const {
  loading,
  error,
  reload,
  rejudgeList,
  pagination,
  showAddModal,
  addForm,
  busy,
  showDetailModal,
  details,
  detailLoading,
  detailError,
  reloadDetails,
  detailPage,
  detailSize,
  all,
  handleAddRejudge,
  handleShowDetails,
} = useRejudge()

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.value.itemCount, pagination.value.pageSize),
)

const targets = [
  { label: '题目', value: 'problem' },
  { label: '单条提交', value: 'submission' },
  { label: '比赛、题单或作业', value: 'activity' },
]

const targetPlaceholder = computed(() =>
  addForm.target === 'problem'
    ? '请输入题号'
    : addForm.target === 'submission'
      ? '请输入提交编号'
      : '请输入活动编号',
)

const columns: DataTableColumns<RejudgeTask> = [
  {
    title: 'PID',
    key: 'problemId',
    width: 100,
    fixed: 'left',
    render: (row) => h('span', { class: 'oj-mono oj-tabular' }, row.problemId || '—'),
  },
  {
    title: '标题',
    key: 'problemTitle',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render(row) {
      if (!row.problemId) return row.problemTitle
      return h(
        'a',
        {
          href: `/problem/${row.problemId}`,
          target: '_blank',
          class: 'oj-link',
        },
        row.problemTitle,
      )
    },
  },
  { title: '提交者', key: 'submitter', width: 120, ellipsis: { tooltip: true } },
  {
    title: '提交时间',
    key: 'submitTime',
    width: 164,
    render: (row) => h('span', { class: 'oj-tabular' }, row.submitTime),
  },
  {
    title: '重判量',
    key: 'totalCount',
    width: 84,
    align: 'center',
    render: (row) => h('span', { class: 'oj-tabular' }, row.totalCount),
  },
  { title: '范围', key: 'range', width: 130, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 180,
    render(row) {
      const percentage =
        row.totalCount > 0 ? Math.floor((row.processedCount / row.totalCount) * 100) : 0
      const status = row.status === 'finished' ? 'success' : 'warning'
      return h(NProgress, {
        type: 'line',
        percentage,
        status,
        indicatorPlacement: 'inside',
        processing: row.status === 'processing',
      })
    },
  },
  {
    title: '结果',
    key: 'result',
    width: 150,
    render(row) {
      return h(
        NButton,
        {
          text: true,
          size: 'tiny',
          type: 'error',
          style: { textDecoration: 'underline' },
          onClick: () => handleShowDetails(row),
        },
        {
          default: () =>
            row.changeCount + ' 条变化' + (row.supersededCount ? '，' + row.supersededCount + ' 条已替代' : ''),
        },
      )
    },
  },
]

const detailColumns: DataTableColumns<RejudgeDetail> = [
  {
    title: 'Run ID',
    key: 'runId',
    width: 90,
    render(row) {
      return h(
        'a',
        {
          href: `/status/${row.runId}`,
          target: '_blank',
          class: 'oj-link oj-mono oj-tabular',
          style: { fontWeight: 600 },
        },
        row.runId,
      )
    },
  },
  {
    title: 'UID',
    key: 'uid',
    width: 84,
    render(row) {
      return h(
        'a',
        {
          href: `/user/${row.uid}`,
          target: '_blank',
          class: 'oj-link oj-mono oj-tabular',
        },
        row.uid,
      )
    },
  },
  { title: '账号', key: 'username', width: 130, ellipsis: { tooltip: true } },
  {
    title: '原判决',
    key: 'originalStatus',
    width: 170,
    render(row) {
      const config = statusConfig[row.originalStatus] || {
        color: 'var(--oj-status-pending)',
        label: row.originalStatus,
      }
      return h('span', { style: { color: config.color, fontWeight: 700 } }, config.label)
    },
  },
  {
    title: '现判决',
    key: 'currentStatus',
    width: 170,
    render(row) {
      if (row.pending) return '待评测'
      if (row.superseded) return '已被新任务替代'
      const config = statusConfig[row.currentStatus] || {
        color: 'var(--oj-status-pending)',
        label: row.currentStatus,
      }
      return h('span', { style: { color: config.color, fontWeight: 700 } }, config.label)
    },
  },
  { title: '语言', key: 'language', width: 96, align: 'center' },
]
</script>

<style scoped lang="less">
.mb-3 {
  margin-bottom: 12px;
}
</style>
