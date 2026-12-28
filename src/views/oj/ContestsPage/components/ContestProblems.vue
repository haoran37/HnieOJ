<template>
  <div class="contest-problems-container">
    <n-result
      v-if="!loading && (loadError || blockedReason)"
      status="403"
      size="small"
      :title="loadError ? '无法加载题目列表' : isHomework ? '暂不可查看作业题目' : '暂不可查看赛题'"
      :description="loadError || blockedReason"
      class="restricted-result"
    />
    <n-data-table
      v-else
      :columns="columns"
      :data="problems"
      :loading="loading"
      :row-key="(row: ContestProblemRow) => row.id"
      :bordered="false"
      :striped="true"
      :scroll-x="isOI ? 720 : 620"
      class="problem-table"
    >
      <template #empty>
        <n-empty :description="isHomework ? '暂无作业题目' : '暂无可查看的赛题'" />
      </template>
    </n-data-table>
  </div>
</template>

<script setup lang="ts">
import { computed, h, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NProgress } from 'naive-ui'
import type { DataTableColumns } from 'naive-ui'
import { useContestProblems } from '@/composables/oj/useContestProblems'
import { getStatusConfig, renderStatusIcon } from '@/utils/statusUtils'

interface ContestProblemRow {
  id: string
  displayId?: string
  title: string
  color?: string
  solved?: boolean
  score: number
  accepted: number
  submitted: number
}

const props = defineProps<{
  detail?: { type?: string; rule?: string }
}>()

const route = useRoute()
const router = useRouter()
const { loading, problems, blockedReason, loadError, fetchContestProblems, getProblemIndex } = useContestProblems()

const isHomework = computed(() => Boolean(route.params.homeworkId))
const activityId = computed(() => String(route.params.contestId || route.params.homeworkId || ''))
const isOI = computed(() => (props.detail?.type || props.detail?.rule) === 'OI')

const handleProblemClick = (pid: string) => {
  router.push({
    path: '/problem/' + pid,
    query: isHomework.value
      ? { activity: activityId.value, from: 'homework' }
      : { activity: activityId.value },
  })
}

const columns = computed<DataTableColumns<ContestProblemRow>>(() => {
  const cols: DataTableColumns<ContestProblemRow> = [
    {
      title: '状态',
      key: 'status',
      width: 68,
      align: 'center',
      render(row) {
        const status = row.solved ? 'AC' : row.score >= 0 ? 'WA' : 'TODO'
        const config = getStatusConfig(status)
        const isAttempted = status === 'AC' || status === 'WA'
        return h(
          'span',
          {
            title: config.label,
            style: {
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isAttempted ? 1 : 0.42,
            },
          },
          [renderStatusIcon(status, 17)],
        )
      },
    },
    {
      title: '#',
      key: 'index',
      width: 88,
      align: 'center',
      render: (row, index) => {
        const label =
          row.displayId && row.displayId !== row.id ? row.displayId : getProblemIndex(index)
        const children = []
        if (row.color && row.color.trim()) {
          children.push(
            h('span', {
              class: 'balloon-dot',
              style: { backgroundColor: row.color.trim() },
              title: `题目气球色：${row.color.trim()}`,
            }),
          )
        }
        children.push(
          h(
            'span',
            { class: 'oj-mono', style: { fontWeight: 700, color: 'var(--oj-text-primary)' } },
            label,
          ),
        )
        return h(
          'span',
          {
            style: {
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            },
          },
          children,
        )
      },
    },
    {
      title: '题目名称',
      key: 'title',
      minWidth: 220,
      ellipsis: { tooltip: true },
      render(row) {
        const href = isHomework.value
          ? `/problem/${encodeURIComponent(row.id)}?activity=${encodeURIComponent(activityId.value)}&from=homework`
          : `/problem/${encodeURIComponent(row.id)}?activity=${encodeURIComponent(activityId.value)}`
        return h(
          'a',
          {
            href,
            class: 'oj-link',
            style: { fontWeight: 600, fontSize: '14.5px' },
            onClick: (e: MouseEvent) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
              e.preventDefault()
              handleProblemClick(row.id)
            },
          },
          row.title,
        )
      },
    },
  ]

  if (isOI.value) {
    cols.push({
      title: '我的得分',
      key: 'score',
      width: 96,
      align: 'center',
      render(row) {
        const hasScore = row.score >= 0
        return h(
          'span',
          {
            class: 'oj-mono oj-tabular',
            style: {
              fontWeight: hasScore ? 600 : 400,
              color: row.solved
                ? 'var(--oj-color-success)'
                : hasScore
                  ? 'var(--oj-text-primary)'
                  : 'var(--oj-text-tertiary)',
            },
          },
          hasScore ? String(row.score) : '—',
        )
      },
    })
  }

  cols.push({
    title: '通过率',
    key: 'ratio',
    width: 210,
    render(row) {
      const hasZero = row.submitted === 0
      const rate = hasZero
        ? 0
        : Math.max(0, Math.min(100, Math.round((row.accepted * 100) / row.submitted)))
      const barColor =
        rate >= 50
          ? 'var(--oj-color-success)'
          : rate >= 25
            ? 'var(--oj-color-warning)'
            : 'var(--oj-color-danger)'
      return h(
        'div',
        {
          style: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          },
        },
        [
          h(NProgress, {
            type: 'line',
            percentage: hasZero ? 0 : rate,
            showIndicator: false,
            color: hasZero ? 'var(--oj-border-strong)' : barColor,
            height: 6,
            borderRadius: 999,
            style: { flex: 1, minWidth: '54px' },
          }),
          h(
            'span',
            {
              class: 'oj-mono oj-tabular',
              style: {
                fontSize: '13px',
                fontWeight: hasZero ? 400 : 600,
                color: hasZero ? 'var(--oj-text-tertiary)' : 'var(--oj-text-secondary)',
                width: '40px',
                textAlign: 'right',
                flexShrink: 0,
              },
            },
            hasZero ? '—' : `${rate}%`,
          ),
          h(
            'span',
            {
              class: 'oj-mono oj-tabular',
              style: {
                fontSize: '12px',
                color: 'var(--oj-text-tertiary)',
                minWidth: '46px',
                textAlign: 'right',
                flexShrink: 0,
              },
            },
            `${row.accepted}/${row.submitted}`,
          ),
        ],
      )
    },
  })

  return cols
})

watch(
  activityId,
  (cid) => {
    if (cid) fetchContestProblems(cid)
  },
  { immediate: true },
)
</script>

<style scoped lang="less">
.contest-problems-container {
  width: 100%;
}

.restricted-result {
  padding: 40px 20px;
}

:deep(.balloon-dot) {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  border: 1px solid rgba(15, 23, 42, 0.16);
}
</style>
