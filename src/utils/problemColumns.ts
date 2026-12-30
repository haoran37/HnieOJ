import { h } from 'vue'
import type { DataTableColumns } from 'naive-ui'
import { NTag, NProgress, NTooltip } from 'naive-ui'
import { getStatusConfig, renderStatusIcon } from '@/utils/statusUtils'
import { getDifficultyBadgeStyle, resolveDifficultyRating } from '@/utils/difficulty'
import type { ProblemRow } from '@/types/problem'

const MAX_VISIBLE_TAGS = 3

export const NEUTRAL_TAG_COLOR = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

const ACTIVE_TAG_COLOR = {
  color: 'var(--oj-color-primary-soft)',
  textColor: 'var(--oj-color-primary)',
  borderColor: 'var(--oj-color-primary-border)',
}

function tagVisualWidth(tag: string): number {
  let width = 0
  for (const ch of tag) {
    width += ch.charCodeAt(0) > 127 ? 2 : 1
  }
  return width
}

export function sortProblemTags(tags: string[]): string[] {
  return Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))).sort((a, b) => {
    const diff = tagVisualWidth(a) - tagVisualWidth(b)
    if (diff !== 0) return diff
    return a.localeCompare(b, 'zh-CN', { numeric: true })
  })
}

export interface ProblemColumnOptions {
  onTagClick?: (tag: string) => void
  activeTags?: () => string[]
}

export const createColumns = (
  getProblemStatus: (id: string) => string,
  onTitleClick?: (id: string) => void,
  options?: ProblemColumnOptions,
): DataTableColumns<ProblemRow> => [
  {
    title: '状态',
    key: 'status',
    width: 60,
    align: 'center',
    render(row) {
      const status = getProblemStatus(row.id)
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
    title: '题号',
    key: 'id',
    width: 104,
    render(row) {
      return h(
        'span',
        {
          class: 'oj-mono oj-tabular',
          style: { fontWeight: 600, fontSize: '13.5px', color: 'var(--oj-text-secondary)' },
        },
        row.id,
      )
    },
  },
  {
    title: '题目名称',
    key: 'title',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          href: `/problem/${row.id}`,
          class: 'oj-link',
          style: { fontWeight: 600, fontSize: '14.5px' },
          onClick: (event: MouseEvent) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onTitleClick?.(row.id)
          },
        },
        row.title,
      )
    },
  },
  {
    title: '标签',
    key: 'tags',
    width: 276,
    render(row) {
      if (!row.tags?.length) {
        return null
      }

      const sorted = sortProblemTags(row.tags)
      if (!sorted.length) {
        return null
      }

      const visible = sorted.slice(0, MAX_VISIBLE_TAGS)
      const hidden = sorted.slice(MAX_VISIBLE_TAGS)
      const activeList = options?.activeTags?.() ?? []
      const clickable = Boolean(options?.onTagClick)

      const children = visible.map((tag) => {
        const isActive = activeList.includes(tag)
        return h(
          NTag,
          {
            size: 'small',
            color: isActive ? ACTIVE_TAG_COLOR : NEUTRAL_TAG_COLOR,
            class: [
              'problem-tag-chip',
              { 'is-clickable': clickable, 'is-active': isActive },
            ],
            style: { fontWeight: 400 },
            title: clickable ? (isActive ? '点击取消该标签筛选' : '点击按该标签筛选') : undefined,
            onClick: clickable
              ? (event: MouseEvent) => {
                  event.stopPropagation()
                  options?.onTagClick?.(tag)
                }
              : undefined,
          },
          { default: () => tag },
        )
      })

      if (hidden.length > 0) {
        children.push(
          h(
            NTooltip,
            { trigger: 'hover' },
            {
              trigger: () =>
                h(
                  NTag,
                  {
                    size: 'small',
                    color: NEUTRAL_TAG_COLOR,
                    class: 'problem-tag-chip problem-tag-more',
                    style: { fontWeight: 400 },
                  },
                  { default: () => `+${hidden.length}` },
                ),
              default: () => hidden.join(' / '),
            },
          ),
        )
      }

      return h(
        'div',
        {
          style: {
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px',
          },
        },
        children,
      )
    },
  },
  {
    title: '难度',
    key: 'difficulty',
    width: 116,
    align: 'center',
    render(row) {
      const rating = resolveDifficultyRating(row.difficulty, row.difficultyRating)
      return h(
        NTag,
        {
          color: getDifficultyBadgeStyle(row.difficulty),
          size: 'small',
          style: { fontWeight: 600 },
        },
        {
          default: () => [
            h('span', row.difficulty || '未知'),
            rating != null
              ? h(
                  'span',
                  {
                    class: 'oj-mono oj-tabular',
                    style: {
                      marginLeft: '4px',
                      opacity: 0.85,
                      fontSize: '11.5px',
                      fontWeight: 500,
                    },
                  },
                  String(rating),
                )
              : null,
          ],
        },
      )
    },
  },
  {
    title: '通过率',
    key: 'passRate',
    width: 196,
    render(row) {
      const totalSubmits = row.total ?? row.submitted
      const acceptedCount = row.accepted ?? 0
      const hasZeroSubmits = totalSubmits === 0
      const rate = hasZeroSubmits
        ? 0
        : totalSubmits !== undefined
          ? Math.max(0, Math.min(100, Math.round((acceptedCount * 100) / totalSubmits)))
          : Math.max(0, Math.min(100, Math.round(row.passRate)))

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
            percentage: hasZeroSubmits ? 0 : rate,
            showIndicator: false,
            color: hasZeroSubmits ? 'var(--oj-border-strong)' : barColor,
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
                fontWeight: hasZeroSubmits ? 400 : 600,
                color: hasZeroSubmits
                  ? 'var(--oj-text-tertiary)'
                  : 'var(--oj-text-secondary)',
                width: '40px',
                textAlign: 'right',
                flexShrink: 0,
              },
            },
            hasZeroSubmits ? '—' : `${rate}%`,
          ),
          totalSubmits !== undefined
            ? h(
                'span',
                {
                  class: 'oj-mono oj-tabular',
                  style: {
                    fontSize: '12px',
                    color: 'var(--oj-text-tertiary)',
                    minWidth: '42px',
                    textAlign: 'right',
                    flexShrink: 0,
                  },
                },
                `${acceptedCount}/${totalSubmits}`,
              )
            : null,
        ],
      )
    },
  },
]
