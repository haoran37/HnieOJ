import { h } from 'vue'
import type { DataTableColumns } from 'naive-ui'
import { NProgress, NRate, NTooltip } from 'naive-ui'
import type { TrainingSheet } from '@/composables/oj/useTrainingList'

export const createTrainingColumns = (
  onTitleClick: (id: string) => void,
): DataTableColumns<TrainingSheet> => [
  {
    title: '编号',
    key: 'id',
    width: 80,
    align: 'center',
    render: (row: TrainingSheet) =>
      h('span', { class: 'oj-mono oj-tabular', style: { color: 'var(--oj-text-secondary)' } }, row.id),
  },
  {
    title: '名称',
    key: 'title',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render(row: TrainingSheet) {
      return h(
        'a',
        {
          href: `/training/${row.id}`,
          class: 'oj-link',
          style: { fontWeight: 600 },
          onClick: (e: MouseEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            onTitleClick(row.id)
          },
        },
        row.title,
      )
    },
  },
  {
    title: '完成度',
    key: 'completion',
    width: 170,
    render(row: TrainingSheet) {
      const pct = Math.max(0, Math.min(100, Math.round(row.completion)))
      return h(
        NTooltip,
        { trigger: 'hover' },
        {
          trigger: () =>
            h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
              h(NProgress, {
                type: 'line',
                percentage: pct,
                showIndicator: false,
                color: pct === 100 ? 'var(--oj-color-success)' : 'var(--oj-color-primary)',
                height: 6,
                borderRadius: 999,
                style: { flex: 1 },
              }),
              h(
                'span',
                {
                  class: 'oj-mono oj-tabular',
                  style: {
                    fontSize: '12px',
                    color: 'var(--oj-text-secondary)',
                    width: '36px',
                    textAlign: 'right',
                    flexShrink: 0,
                  },
                },
                `${pct}%`,
              ),
            ]),
          default: () => `已完成 ${row.acCount} / 总计 ${row.totalCount}`,
        },
      )
    },
  },
  {
    title: '题目数',
    key: 'totalCount',
    width: 84,
    align: 'center',
    render: (row: TrainingSheet) => h('span', { class: 'oj-tabular' }, row.totalCount),
  },
  {
    title: '收藏数',
    key: 'favoriteCount',
    width: 84,
    align: 'center',
    render: (row: TrainingSheet) => h('span', { class: 'oj-tabular' }, row.favoriteCount),
  },
  {
    title: '评分',
    key: 'rating',
    width: 148,
    align: 'center',
    render(row: TrainingSheet) {
      const starValue = Math.round((row.rating || 0) * 2) / 2
      const tooltipText =
        row.ratingCount > 0
          ? `${row.rating.toFixed(1)} 分（${row.ratingCount} 人评分）`
          : '暂无评分'
      return h(
        NTooltip,
        { trigger: 'hover' },
        {
          trigger: () =>
            h(
              'span',
              { style: { display: 'inline-flex', alignItems: 'center' } },
              [
                h(NRate, {
                  readonly: true,
                  value: starValue,
                  allowHalf: true,
                  size: 'small',
                }),
              ],
            ),
          default: () => tooltipText,
        },
      )
    },
  },
  {
    title: '创建者',
    key: 'creator',
    width: 130,
    align: 'left',
    ellipsis: { tooltip: true },
    render: (row: TrainingSheet) =>
      h('span', { style: { color: 'var(--oj-text-secondary)' } }, row.creator),
  },
]
