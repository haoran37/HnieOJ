import { h } from 'vue'
import type { Router } from 'vue-router'
import type { DataTableColumns } from 'naive-ui'
import type { Submission } from '@/composables/oj/useStatusList'

export interface StatusStyleMeta {
  color: string
  label: string
}

// 保持 HDU 风格纯彩色文字约定：Accepted 红、WA/TLE/MLE 等绿、CE/RE/SE 蓝、等待/评测中灰
// 具体色值由 tokens.less 的 --oj-status-* 双模式变量提供，确保浅色原值不变、暗色高对比度。
export const statusConfig: Record<string, StatusStyleMeta> = {
  Accepted: { color: 'var(--oj-status-ac)', label: 'Accepted' },

  'Wrong Answer': { color: 'var(--oj-status-wa)', label: 'Wrong Answer' },
  'Time Limit Exceeded': { color: 'var(--oj-status-wa)', label: 'Time Limit Exceeded' },
  'Memory Limit Exceeded': { color: 'var(--oj-status-wa)', label: 'Memory Limit Exceeded' },
  'Output Limit Exceeded': { color: 'var(--oj-status-wa)', label: 'Output Limit Exceeded' },
  'File Error': { color: 'var(--oj-status-wa)', label: 'File Error' },
  'Nonzero Exit Status': { color: 'var(--oj-status-wa)', label: 'Nonzero Exit Status' },
  Signalled: { color: 'var(--oj-status-wa)', label: 'Signalled' },

  'Compile Error': { color: 'var(--oj-status-ce)', label: 'Compile Error' },
  'Compilation Error': { color: 'var(--oj-status-ce)', label: 'Compile Error' },
  'Runtime Error': { color: 'var(--oj-status-ce)', label: 'Runtime Error' },
  'System Error': { color: 'var(--oj-status-ce)', label: 'System Error' },
  'Internal Error': { color: 'var(--oj-status-ce)', label: 'Internal Error' },
  'Judgement Failed': { color: 'var(--oj-status-ce)', label: 'Judgement Failed' },
  'Invalid Interaction': { color: 'var(--oj-status-ce)', label: 'Invalid Interaction' },

  Running: { color: 'var(--oj-status-pending)', label: 'Running' },
  Pending: { color: 'var(--oj-status-pending)', label: 'Pending' },
  Compiling: { color: 'var(--oj-status-pending)', label: 'Compiling' },
  Judging: { color: 'var(--oj-status-pending)', label: 'Judging' },
  Cancelled: { color: 'var(--oj-status-pending)', label: 'Cancelled' },
  Unknown: { color: 'var(--oj-status-pending)', label: 'Unknown' },
}

export const createStatusColumns = (router: Router): DataTableColumns<Submission> => [
  {
    title: 'Run ID',
    key: 'id',
    width: 80,
    align: 'center',
    className: 'col-run-id',
    render: (row: Submission) =>
      h(
        'a',
        {
          href: `/status/${row.id}`,
          class: 'status-cell-link oj-tabular',
          onClick: (e: MouseEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            router.push(`/status/${row.id}`)
          },
        },
        row.id,
      ),
  },
  {
    title: 'SID',
    key: 'studentId',
    width: 136,
    className: 'col-sid',
    ellipsis: { tooltip: true },
    render: (row: Submission) =>
      h(
        'a',
        {
          href: `/user/${row.userId}`,
          class: 'status-cell-link oj-tabular',
          onClick: (e: MouseEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            router.push(`/user/${row.userId}`)
          },
        },
        row.studentId,
      ),
  },
  {
    title: 'Name',
    key: 'username',
    width: 136,
    className: 'col-name',
    ellipsis: { tooltip: true },
    render: (row: Submission) => row.username,
  },
  {
    title: 'PID',
    key: 'problemId',
    width: 84,
    align: 'center',
    className: 'col-pid',
    render: (row: Submission) => h('span', { class: 'oj-tabular' }, row.problemId),
  },
  {
    title: 'Title',
    key: 'problemTitle',
    minWidth: 160,
    className: 'col-title',
    ellipsis: { tooltip: true },
    render: (row: Submission) =>
      h(
        'a',
        {
          href: `/problem/${row.problemId}`,
          class: 'status-cell-link is-medium',
          onClick: (e: MouseEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            router.push(`/problem/${row.problemId}`)
          },
        },
        row.problemTitle,
      ),
  },
  {
    title: 'Status',
    key: 'status',
    width: 196,
    align: 'center',
    className: 'col-status',
    render(row: Submission) {
      const config = statusConfig[row.status] || {
        color: 'var(--oj-status-pending)',
        label: row.status,
      }

      return h(
        'a',
        {
          href: `/status/${row.id}`,
          style: {
            textDecoration: 'none',
            color: config.color,
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          },
          onClick: (e: MouseEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            router.push(`/status/${row.id}`)
          },
        },
        config.label,
      )
    },
  },
  {
    title: 'Lang',
    key: 'language',
    width: 90,
    align: 'center',
    className: 'col-lang',
    render: (row: Submission) => row.language,
  },
  {
    title: 'Time',
    key: 'time',
    width: 90,
    align: 'right',
    className: 'col-metric',
    render: (row: Submission) => h('span', { class: 'oj-tabular' }, row.time),
  },
  {
    title: 'Memory',
    key: 'memory',
    width: 106,
    align: 'right',
    className: 'col-metric',
    render: (row: Submission) => h('span', { class: 'oj-tabular' }, row.memory),
  },
  {
    title: 'SubmitTime',
    key: 'submitTime',
    width: 176,
    align: 'right',
    className: 'col-time',
    render: (row: Submission) => h('span', { class: 'oj-tabular' }, row.submitTime),
  },
]
