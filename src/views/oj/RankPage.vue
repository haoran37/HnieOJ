<template>
  <div class="rank-page-container">
    <div class="top-bar">
      <n-radio-group :value="board" size="small" aria-label="榜单类型" @update:value="changeBoard">
        <n-radio-button value="practice">练习榜</n-radio-button>
        <n-radio-button value="score">评分榜</n-radio-button>
        <n-radio-button value="contribution">贡献榜</n-radio-button>
      </n-radio-group>
      <n-date-picker v-if="board === 'contribution'" v-model:formatted-value="month" type="month" value-format="yyyy-MM" clearable size="small" placeholder="总榜 · 选择月份" style="width: 164px" />
      <span v-if="listData[0]?.release" class="board-summary">第 {{ listData[0].release }} 版 · {{ new Date((listData[0].updated || 0)*1000).toLocaleString() }}</span>
      <span class="board-summary">共 {{ total }} 人</span>
    </div>

    <div class="filter-bar flat-card">
      <n-select
        size="small"
        :value="collegeId"
        :options="colleges"
        :consistent-menu-width="false"
        :menu-props="{ style: { minWidth: '240px' } }"
        placeholder="选择学院"
        filterable
        clearable
        class="filter-item"
        style="width: 200px"
        @update:value="selectCollege"
      />

      <n-select
        size="small"
        :value="grade"
        :options="grades"
        placeholder="选择年级"
        :disabled="!collegeId"
        :loading="filterLoading && !grades.length"
        clearable
        class="filter-item"
        style="width: 120px"
        @update:value="selectGrade"
      />

      <n-select
        v-model:value="classId"
        size="small"
        :options="classes"
        :consistent-menu-width="false"
        :menu-props="{ style: { minWidth: '220px' } }"
        placeholder="选择专业班级"
        :disabled="!grade"
        filterable
        clearable
        class="filter-item"
        style="width: 160px"
      />

      <n-tag v-if="legacyClass" closable round @close="clearClass">
        {{ legacyClass }}
      </n-tag>

      <n-input
        v-model:value="searchKeyword"
        size="small"
        placeholder="姓名或学号"
        clearable
        class="filter-item search-input"
        @keydown.enter="handleSearch"
        @clear="handleSearch"
      />

      <div class="filter-actions">
        <n-button v-if="hasActiveFilters" secondary size="small" @click="resetFilters">
          重置
        </n-button>
        <n-button type="primary" size="small" class="search-btn" @click="handleSearch">
          <template #icon><n-icon><SearchIcon /></n-icon></template>
          搜索
        </n-button>
      </div>
    </div>

    <n-alert v-if="error || filterError" type="error">
      {{ error || filterError }}
      <n-button text @click="error ? reload() : reloadFilters()">重试</n-button>
    </n-alert>

    <div class="table-wrapper flat-card oj-paginated-shell">
      <div
        class="oj-paginated-body rank-page-body"
        :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
      >
        <n-data-table
          :columns="columns"
          :data="listData"
          :loading="loading"
          :row-key="(row: RankUser) => row.uid"
          :bordered="false"
          :striped="true"
          :scroll-x="board === 'practice' ? 936 : 700"
          size="small"
          class="rank-table"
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
          @update:page-size="handlePageSizeChange"
        >
          <template #prefix>
            <span class="pagination-prefix">共 {{ total }} 人</span>
          </template>
        </n-pagination>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import RatingValue from '@/components/RatingValue.vue'
import { message } from '@/utils/api'
import { computed, ref, watch, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { SearchOutline as SearchIcon } from '@vicons/ionicons5'
import { useClassFilters } from '@/composables/oj/useClassFilters'
import { useRankList, type RankUser } from '@/composables/oj/useRankList'

const router = useRouter()
const route = useRoute()
const month = ref<string | null>(null)
watch(month, () => { page.value = 1 })
const searchKeyword = ref('')
const legacyClass = ref('')

const {
  collegeId,
  grade,
  classId,
  colleges,
  grades,
  classes,
  selectCollege,
  selectGrade,
  loading: filterLoading,
  error: filterError,
  reload: reloadFilters,
} = useClassFilters()

const param = (name: string) => {
  const value = route.query[name]
  return typeof value === 'string' ? value : undefined
}
const board = computed(() => {
  const value = param('by')
  return value === 'score' || value === 'contribution' ? value : 'practice'
})
function changeBoard(value: string) {
  return router.replace({
    query: { ...route.query, by: value === 'practice' ? undefined : value },
  })
}

const { loading, error, reload, listData, total, page, pageSize } = useRankList(() => ({
  month: board.value === 'contribution' && month.value ? month.value : undefined,
  by: board.value === 'practice' ? undefined : board.value,
  collegeId: param('collegeId'),
  grade: param('grade'),
  classId: param('classId'),
  class: param('class'),
  college: param('college'),
  q: param('q'),
}))

watch(() => listData.value[0]?.release, (release, old) => {
  if (release && old && release !== old && page.value > 1) {
    message.info('榜单版本已更新，已返回第一页')
    page.value = 1
  }
})
const hasActiveFilters = computed(() =>
  Boolean(
    collegeId.value ||
      grade.value ||
      classId.value ||
      legacyClass.value ||
      searchKeyword.value.trim(),
  ),
)

// 仅在多页切换时锁高，单页不留下方空白行
const tableMinHeight = computed(() =>
  total.value > pageSize.value ? Math.round(39.2 + pageSize.value * 39.2) : 0,
)

watch(
  () => route.query,
  () => {
    collegeId.value = param('collegeId') || null
    grade.value = param('grade') || null
    classId.value = param('classId') || null
    searchKeyword.value = param('q') || ''
    legacyClass.value = param('class') || ''
    page.value = 1
  },
  { immediate: true },
)

const userColumns = [
  {
    title: 'Rank',
    key: 'rank',
    width: 68,
    align: 'center' as const,
    render: (row: RankUser) => h('span', { class: 'oj-tabular' }, row.rank),
  },
  {
    title: 'SID',
    key: 'studentId',
    width: 140,
    className: 'col-student-id',
    ellipsis: { tooltip: true },
    render(row: RankUser) {
      return h(
        'a',
        {
          href: `/user/${row.uid}`,
          class: 'rank-cell-link oj-tabular',
          onClick: (e: MouseEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            router.push(`/user/${row.uid}`)
          },
        },
        row.studentId,
      )
    },
  },
  {
    title: 'Class/Major',
    key: 'className',
    width: 160,
    ellipsis: { tooltip: true },
    render: (row: RankUser) => row.className || '—',
  },
  {
    title: 'Name',
    key: 'name',
    width: 110,
    ellipsis: { tooltip: true },
    render: (row: RankUser) => row.name || '—',
  },
]

const practiceColumns = [
  {
    title: 'Solved',
    key: 'solved',
    width: 90,
    align: 'center' as const,
    render: (row: RankUser) => h('span', { class: 'oj-tabular' }, row.solved ?? '—'),
  },
  {
    title: 'Submitted',
    key: 'submitted',
    width: 96,
    align: 'center' as const,
    render: (row: RankUser) => h('span', { class: 'oj-tabular' }, row.submitted ?? '—'),
  },
  {
    title: 'Acceptance Rate',
    key: 'acceptanceRate',
    width: 136,
    align: 'center' as const,
    render: (row: RankUser) => h('span', { class: 'oj-tabular' }, row.acceptanceRate ?? '—'),
  },
  {
    title: 'Duplicate Rate',
    key: 'duplicateRate',
    width: 136,
    align: 'center' as const,
    render: (row: RankUser) => h('span', { class: 'oj-tabular' }, row.duplicateRate ?? '—'),
  },
]

const columns = computed(() =>
  board.value === 'practice'
    ? [...userColumns, ...practiceColumns]
    : [
        ...userColumns,
        {
          title: board.value === 'score' ? '评分' : '贡献值',
          key: 'points',
          width: 130,
          align: 'center' as const,
          className: 'col-points',
          render: (row: RankUser) => board.value === 'score' && row.release ? h(RatingValue, {value: row.points}) : h('span', { class: 'oj-tabular' }, row.points ?? '—'),
        },
      ],
)

function clearClass() {
  legacyClass.value = ''
  return handleSearch()
}

function handlePageSizeChange() {
  page.value = 1
}

function resetFilters() {
  selectCollege(null)
  legacyClass.value = ''
  searchKeyword.value = ''
  page.value = 1
  return router.replace({
    query: {
      by: board.value === 'practice' ? undefined : board.value,
    },
  })
}

function handleSearch() {
  page.value = 1
  return router.replace({
    query: {
      by: board.value === 'practice' ? undefined : board.value,
      collegeId: collegeId.value || undefined,
      grade: grade.value || undefined,
      classId: classId.value || undefined,
      class: collegeId.value ? undefined : legacyClass.value || undefined,
      q: searchKeyword.value.trim() || undefined,
    },
  })
}
</script>

<style scoped lang="less">
.rank-page-container {
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;

  .board-summary {
    font-size: 13px;
    color: var(--oj-text-secondary);
  }
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  flex-wrap: wrap;

  .search-input {
    width: 190px;
  }

  .filter-actions {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.table-wrapper {
  overflow: hidden;

  :deep(.rank-table) {
    .n-data-table-th {
      font-size: 14px;
      font-weight: 600;
      padding: 8px 12px;
      white-space: nowrap;
    }

    .n-data-table-td {
      font-size: 14px;
      font-weight: 400;
      padding: 8px 12px;
      line-height: 1.6;
      white-space: nowrap;
    }

    .n-data-table-td.col-points {
      font-weight: 700;
      color: var(--oj-text-primary);
    }

    .n-data-table-td .rank-cell-link {
      color: var(--oj-color-primary);
      text-decoration: none;
      font-weight: 400;
      cursor: pointer;
      transition: color 0.16s ease;

      &:hover {
        color: var(--oj-color-primary-hover);
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    }
  }

  .pagination-bar {
    display: flex;
    justify-content: flex-end;
    padding: 12px 18px;
    border-top: 1px solid var(--oj-border-subtle);
  }

  .pagination-prefix {
    color: var(--oj-text-secondary);
    font-size: 13px;
  }
}
</style>
