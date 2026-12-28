<template>
  <div class="homework-rankings">
    <n-alert v-if="error" type="error" class="rankings-alert">
      {{ error }}
      <n-button text @click="reload">重试</n-button>
    </n-alert>
    <n-empty
      v-else-if="!loading && !boardVisible"
      :description="restrictedDescription"
      class="empty-box"
    />

    <template v-if="boardVisible">
      <div class="toolbar">
        <div class="left">
          <n-radio-group v-model:value="rankingMode" size="small">
            <n-radio-button value="IOI" :disabled="rule !== 'OI'">IOI (分数视图)</n-radio-button>
            <n-radio-button value="ACM">ACM (状态视图)</n-radio-button>
          </n-radio-group>
          <n-input
            v-model:value="searchKeyword"
            placeholder="搜索姓名或学号..."
            size="small"
            clearable
            style="width: 210px"
          >
            <template #prefix><n-icon><SearchIcon /></n-icon></template>
          </n-input>
          <span v-if="rankingMode === 'IOI'" class="tip-text">显示最高得分</span>
          <span v-else class="tip-text">括号内为错误次数</span>
        </div>

        <div v-if="canExport" class="right">
          <n-button
            size="small"
            secondary
            type="primary"
            :loading="exporting"
            :disabled="exporting"
            @click="handleExport"
          >
            <template #icon><n-icon><DownloadIcon /></n-icon></template>
            导出成绩单 (Excel)
          </n-button>
        </div>
      </div>

      <n-data-table
        :columns="columns"
        :data="pagedData"
        :loading="loading"
        :single-line="false"
        :scroll-x="tableScrollX"
        size="small"
        class="gradebook-table"
        :row-key="(row: RankedStudent) => row.id"
        :row-class-name="rowClassName"
      >
        <template #empty>
          <n-empty :description="searchKeyword.trim() ? '暂无匹配成员' : '暂无提交记录'" />
        </template>
      </n-data-table>

      <div class="pagination-bar">
        <n-pagination
          v-model:page="page"
          v-model:page-size="pageSize"
          :item-count="Math.max(filteredData.length, 0)"
          :page-count="Math.max(1, Math.ceil(filteredData.length / pageSize))"
          :page-sizes="[20, 50, 100, 200]"
          show-size-picker
          @update:page-size="page = 1"
        >
          <template #prefix>
            <span class="pagination-prefix">共 {{ filteredData.length }} 人</span>
          </template>
        </n-pagination>
      </div>
    </template>
    <n-data-table
      v-else-if="loading"
      :columns="[]"
      :data="[]"
      :loading="true"
      size="small"
      class="gradebook-table"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, h, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  CloudDownloadOutline as DownloadIcon,
  SearchOutline as SearchIcon,
} from '@vicons/ionicons5'
import {
  useHomeworkRankings,
  type ProblemResult,
  type StudentRank,
} from '@/composables/oj/useHomeworkRankings'
import { formatDuration } from '@/composables/useTime'
import { downloadBlob, message } from '@/utils/api'
import { useUserStore } from '@/stores/userStore'

interface RankedStudent extends StudentRank {
  rank: number
}

const route = useRoute()
const userStore = useUserStore()
const id = () => String(route.params.homeworkId)
const {
  loading,
  error,
  reload,
  rule,
  activity,
  myRankKey,
  canExport,
  boardVisible,
  rawRankData,
  columns: problems,
} = useHomeworkRankings(id)

const exportURL = computed(() => '/api/activities/' + encodeURIComponent(id()) + '/scoreboard/xlsx')
const exporting = ref(false)
const searchKeyword = ref('')
const page = ref(1)
const pageSize = ref(50)

const preferredMode = ref<'IOI' | 'ACM'>('IOI')
const rankingMode = computed({
  get: () => (rule.value === 'ACM' ? 'ACM' : preferredMode.value),
  set: (value: 'IOI' | 'ACM') => {
    preferredMode.value = value
  },
})

const restrictedDescription = computed(() => {
  const a = activity.value
  if (!a) return '当前无法查看成绩单'
  if (a.start > 0 && a.start * 1000 > Date.now()) return '作业尚未开始，暂无法查看成绩单'
  if (a.rankPrivate) return '当前作业已隐藏成绩单'
  return '当前无法查看成绩单，仅所属班级成员或负责教师可查看'
})

const rankedData = computed<RankedStudent[]>(() =>
  rawRankData.value.map((row, idx) => ({ ...row, rank: idx + 1 })),
)

const filteredData = computed<RankedStudent[]>(() => {
  const k = searchKeyword.value.trim().toLowerCase()
  if (!k) return rankedData.value
  return rankedData.value.filter(
    (row) =>
      row.name.toLowerCase().includes(k) ||
      (row.studentId && row.studentId.toLowerCase().includes(k)),
  )
})

watch(searchKeyword, () => {
  page.value = 1
})

const pagedData = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filteredData.value.slice(start, start + pageSize.value)
})

const baseWidth = computed(() => {
  const nameAndRank = 60 + 130 + (canExport.value ? 120 : 0)
  const summary = rankingMode.value === 'IOI' ? 84 : 128
  return nameAndRank + summary
})

const tableScrollX = computed(() => baseWidth.value + problems.value.length * 96)

const isMe = (row: RankedStudent) => {
  if (myRankKey.value) return myRankKey.value === row.id
  return Boolean(userStore.userInfo?.id) && 'U' + userStore.userInfo.id === row.id
}

const rowClassName = (row: RankedStudent) => (isMe(row) ? 'row-me' : '')

async function handleExport() {
  if (exporting.value) return
  exporting.value = true
  try {
    const res = await fetch(exportURL.value, { headers: { 'X-OJ-Request': '1' } })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: '导出失败' }))
      throw Error(err.error || '导出失败')
    }
    const disposition = res.headers.get('Content-Disposition') || ''
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
    const plainMatch = disposition.match(/filename="([^"]+)"/i)
    const filename = utf8Match
      ? decodeURIComponent(utf8Match[1])
      : plainMatch
        ? plainMatch[1]
        : `homework-${id()}-scoreboard.xlsx`
    downloadBlob(filename, await res.blob())
  } catch (err) {
    message.error((err as Error).message || '导出失败')
  } finally {
    exporting.value = false
  }
}

function getCellClass(p: ProblemResult, mode: 'IOI' | 'ACM') {
  if (mode === 'ACM') return p.accepted ? (p.first ? 'bg-first-ac' : 'bg-ac') : 'bg-wa'
  if (p.accepted) return 'bg-ac'
  return p.score >= 60 ? 'bg-pending' : 'bg-wa'
}

const columns = computed(() => {
  const baseCols = [
    {
      title: '排名',
      key: 'rank',
      width: 60,
      align: 'center' as const,
      render: (row: RankedStudent) =>
        h('span', { class: 'oj-mono oj-tabular', style: { fontWeight: 600 } }, row.rank),
    },
    {
      title: canExport.value ? '姓名' : '选手',
      key: 'name',
      width: 130,
      className: 'col-name',
      ellipsis: { tooltip: true },
      render: (row: RankedStudent) => row.name,
    },
    ...(canExport.value
      ? [
          {
            title: '学号',
            key: 'studentId',
            width: 120,
            render: (row: RankedStudent) =>
              h(
                'span',
                { class: 'oj-mono oj-tabular', style: { color: 'var(--oj-text-secondary)' } },
                row.studentId,
              ),
          },
        ]
      : []),
  ]

  const summaryCol =
    rankingMode.value === 'IOI'
      ? {
          title: '总分',
          key: 'totalScore',
          width: 84,
          align: 'center' as const,
          render: (row: RankedStudent) =>
            h(
              'span',
              {
                class: 'oj-mono oj-tabular',
                style: { fontWeight: 700, color: 'var(--oj-color-success)', fontSize: '15px' },
              },
              row.totalScore,
            ),
        }
      : {
          title: 'AC / 罚时',
          key: 'solved',
          width: 128,
          align: 'center' as const,
          render: (row: RankedStudent) => {
            const hrs = Math.floor(row.penalty / 60)
            const mins = row.penalty % 60
            return h(
              'span',
              { class: 'oj-mono oj-tabular' },
              `${row.solved} / ${hrs}h:${String(mins).padStart(2, '0')}m`,
            )
          },
        }

  const problemCols = problems.value.map(({ id: pid, title }) => ({
    title,
    key: pid,
    width: 96,
    align: 'center' as const,
    className: 'problem-cell',
    render: (row: RankedStudent) => {
      const p = row.problems[pid]
      if (!p) return ''
      const cellClass = getCellClass(p, rankingMode.value)

      const content = []

      if (rankingMode.value === 'IOI') {
        content.push(h('span', { class: 'cell-text-white oj-mono oj-tabular' }, p.score))
      } else {
        if (p.accepted) {
          content.push(
            h(
              'div',
              { class: 'cell-text-white time oj-mono oj-tabular' },
              formatDuration(p.elapsedSeconds * 1000),
            ),
          )
          if (p.wrongAttempts > 0) {
            content.push(
              h(
                'div',
                { class: 'cell-text-white tries oj-mono oj-tabular' },
                `(-${p.wrongAttempts})`,
              ),
            )
          }
        } else {
          content.push(
            h(
              'div',
              { class: 'cell-text-white tries oj-mono oj-tabular' },
              `(-${p.wrongAttempts})`,
            ),
          )
        }
      }

      return h('div', { class: `cell-wrapper ${cellClass}` }, content)
    },
  }))

  return [...baseCols, summaryCol, ...problemCols]
})
</script>

<style scoped lang="less">
.rankings-alert {
  margin-bottom: 14px;
}

.empty-box {
  padding: 48px 20px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;

  .left {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .tip-text {
    font-size: 12px;
    color: var(--oj-text-tertiary);
  }
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;

  .pagination-prefix {
    font-size: 13px;
    color: var(--oj-text-tertiary);
    margin-right: 4px;
  }
}

:deep(.gradebook-table) {
  .n-data-table-th {
    text-align: center;
    color: var(--oj-text-primary);
  }

  .n-data-table-td {
    padding: 0 !important;
    vertical-align: middle;
    height: 48px;
  }

  .n-data-table-td:not(.problem-cell) {
    padding: 8px 10px !important;
  }

  .n-data-table-td.col-name {
    font-weight: 500;
    color: var(--oj-text-primary);
  }

  .row-me > td:not(.problem-cell) {
    background-color: rgba(24, 144, 255, 0.08) !important;
  }
}

:deep(.cell-wrapper) {
  width: 100%;
  height: 100%;
  min-height: 48px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  line-height: 1.25;

  .cell-text-white {
    color: #fff;
    font-weight: 600;
  }

  .time {
    font-size: 12.5px;
  }

  .tries {
    font-size: 11.5px;
  }

  &.bg-first-ac {
    background-color: #059669;
  }

  &.bg-ac {
    background-color: #10b981;
  }

  &.bg-wa {
    background-color: #ef4444;
  }

  &.bg-pending {
    background-color: #f59e0b;
  }
}

html[data-theme='dark'] {
  :deep(.gradebook-table) {
    .row-me > td:not(.problem-cell) {
      background-color: rgba(56, 189, 248, 0.14) !important;
    }
  }
}
</style>
