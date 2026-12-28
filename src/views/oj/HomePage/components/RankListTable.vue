<template>
  <BoardCard title="" class="rank-board-card">
    <template #icon>
      <n-dropdown :options="monthOptions" @select="handleMonthSelect">
        <button type="button" class="rank-title-trigger">
          <n-icon :size="20" class="rank-icon"><RankIcon /></n-icon>
          <span class="title-text">{{ selectedMonth }}月排名</span>
          <n-icon :size="16" class="arrow"><ChevronDown /></n-icon>
        </button>
      </n-dropdown>
    </template>

    <template #extra>
      <n-button
        text
        size="small"
        type="primary"
        aria-label="View all 排名"
        @click="$router.push('/rank')"
      >
        查看全部 →
      </n-button>
    </template>

    <div class="oj-paginated-shell">
      <div
        class="oj-paginated-body rank-table-body"
        :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
      >
        <n-data-table
          remote
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :pagination="false"
          :bordered="false"
          :scroll-x="540"
          size="small"
          class="rank-table"
        />
      </div>

      <div class="oj-pagination-footer rank-pagination">
        <n-pagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :item-count="Math.max(pagination.itemCount, 1)"
          :page-sizes="pagination.pageSizes"
          show-size-picker
          size="small"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        >
          <template #prefix>
            共 {{ pagination.itemCount }} 条数据
          </template>
        </n-pagination>
      </div>
    </div>
  </BoardCard>
</template>

<script lang="ts" setup>
import { pageData } from '@/utils/api'
import type { Ranking } from '@/utils/dto'
import { ref, reactive, onMounted, h, computed } from 'vue'
import { useRouter } from 'vue-router'
import BoardCard from '@/components/BoardCard.vue'
import { BarChartOutline as RankIcon, ChevronDown } from '@vicons/ionicons5'
import { NButton, useMessage } from 'naive-ui'

interface RankRow {
  rank: number
  uid: number
  studentId: string
  className: string
  name: string
  solved: number
  submit: number
}

const router = useRouter()
const message = useMessage()
const now = new Date()
const currentMonthNum = now.getMonth() + 1
const selectedMonth = ref(currentMonthNum.toString())

const monthOptions = computed(() => {
  const options = []
  for (let m = currentMonthNum; m >= 1; m--) {
    options.push({ label: `${m}月排名`, key: m.toString() })
  }
  return options
})

const loading = ref(false)
const tableData = ref<RankRow[]>([])

const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [20, 50, 100, 200],
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 条数据`,
})

const tableMinHeight = computed(() =>
  pagination.itemCount > pagination.pageSize ? Math.round(40 + pagination.pageSize * 39.2) : 0,
)

const fetchData = async () => {
  loading.value = true

  try {
    const result = await pageData<Ranking>('/rank', {
      month: selectedMonth.value,
      page: pagination.page,
      size: pagination.pageSize,
    })
    tableData.value = result.rows.map((r, i) => ({
      rank: (pagination.page - 1) * pagination.pageSize + i + 1,
      uid: r.id,
      studentId: r.username,
      className: r.class || '—',
      name: r.name,
      solved: r.solved,
      submit: r.total,
    }))
    pagination.itemCount = result.total
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    loading.value = false
  }
}

const columns = [
  {
    title: '名次',
    key: 'rank',
    width: 70,
    align: 'center' as const,
    render: (row: RankRow) => h('span', { class: 'oj-tabular' }, row.rank),
  },
  {
    title: '学号',
    key: 'studentId',
    align: 'center' as const,
    render(row: RankRow) {
      return h(
        NButton,
        {
          text: true,
          type: 'primary',
          class: 'oj-tabular',
          style: { fontWeight: 400, fontSize: '14px' },
          onClick: () => {
            router.push(`/user/${row.uid}`)
          },
        },
        { default: () => row.studentId },
      )
    },
  },
  { title: '专业班级', key: 'className', align: 'center' as const, ellipsis: { tooltip: true } },
  { title: '姓名', key: 'name', align: 'center' as const },
  {
    title: '解决数',
    key: 'solved',
    width: 82,
    align: 'center' as const,
    render: (row: RankRow) => h('span', { class: 'oj-tabular' }, row.solved),
  },
  {
    title: '提交数',
    key: 'submit',
    width: 82,
    align: 'center' as const,
    render: (row: RankRow) => h('span', { class: 'oj-tabular' }, row.submit),
  },
]

const handleMonthSelect = (key: string) => {
  selectedMonth.value = key
  pagination.page = 1
  fetchData()
}

const handlePageChange = (page: number) => {
  pagination.page = page
  fetchData()
}

const handlePageSizeChange = (pageSize: number) => {
  pagination.pageSize = pageSize
  pagination.page = 1
  fetchData()
}

onMounted(fetchData)
</script>

<style scoped lang="less">
.rank-title-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  padding: 2px 8px 2px 4px;
  margin: -2px 0 -2px -4px;
  border: 0;
  background: transparent;
  border-radius: var(--oj-radius-xs);
  color: var(--oj-text-primary);
  font: inherit;
  transition: background-color 0.18s ease;

  &:hover {
    background-color: var(--oj-bg-hover);
  }

  .rank-icon {
    color: var(--oj-color-primary);
  }

  .title-text {
    font-size: 17px;
    font-weight: 700;
    color: var(--oj-text-primary);
  }

  .arrow {
    color: var(--oj-text-tertiary);
  }
}

.rank-board-card {
  :deep(.card-content) {
    padding: 10px 16px 14px;
  }
}

.rank-table-body {
  display: flex;
  flex-direction: column;
}

:deep(.rank-table) {
  .n-data-table-th {
    font-size: 14px;
    font-weight: 700;
    color: var(--oj-text-primary);
    padding: 8px 12px;
  }

  .n-data-table-td {
    font-size: 14px;
    font-weight: 400;
    color: var(--oj-text-primary);
    padding: 8px 12px;
    line-height: 1.6;
  }
}

.rank-pagination {
  justify-content: center;
  padding-top: 12px;
  border-top: 1px solid var(--oj-border-subtle);
}
</style>
