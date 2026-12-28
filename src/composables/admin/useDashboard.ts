import { computed, ref, onScopeDispose } from 'vue'
import { useAppStore } from '@/stores/app'
import { useData } from '@/utils/api'

type Capacity = { total: number; available: number; percent: number }
type Server = {
  platform: string
  sampledAt: number
  memory?: Capacity
  disk?: Capacity
  cpuPercent?: number
}
type Queue = { waiting: number; running: number; longestSeconds: number; lowerBound: boolean }
type Operations = {
  judge?: { reachable: boolean; version: string }
  server: Server
  queue: Queue
  reviews: { registration: number; profile: number; award: number }
}

export type Failure = { id: number; problem: string; language: string; at: number }
export type SystemStatus = {
  updatedAt: number
  reachable: boolean
  version: string
  queue: Queue
  server: Server
  completed: number
  failures: number
  recent: Failure[]
  storage: { images?: number; tests?: number }
}

const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'short',
  timeStyle: 'medium',
})

export const dashboardTime = (seconds: number) => clock.format(seconds * 1000)

export function capacity(bytes?: number) {
  if (bytes == null) return '未采集'
  const unit = Math.min(4, Math.floor(Math.log2(Math.max(1, bytes)) / 10))
  return Number((bytes / 1024 ** unit).toFixed(2)) + ' ' + ['B', 'KiB', 'MiB', 'GiB', 'TiB'][unit]
}

export function calcUsedBytes(cap?: { total: number; available: number }): number | undefined {
  if (!cap) return undefined
  return Math.max(0, cap.total - cap.available)
}

export function formatWaitDuration(seconds: number, lowerBound?: boolean): string {
  if (seconds <= 0) return '无排队'
  const duration =
    seconds < 60 ? `${seconds} 秒` : `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`
  return (lowerBound ? '≥ ' : '') + duration
}

export function getUtilizationStatus(percent?: number | null): {
  type: 'default' | 'success' | 'warning' | 'error'
  label: string
  color: string
} {
  if (percent == null) {
    return { type: 'default', label: '未采集', color: 'var(--oj-border-strong)' }
  }
  if (percent >= 90) {
    return { type: 'error', label: '告警', color: 'var(--oj-color-danger)' }
  }
  if (percent >= 75) {
    return { type: 'warning', label: '偏高', color: 'var(--oj-color-warning)' }
  }
  return { type: 'success', label: '正常', color: 'var(--oj-color-success)' }
}

export function useDashboardFeed<T>(endpoint: () => string) {
  const visible = ref(!document.hidden)
  const feed = useData<T>(() => (visible.value ? endpoint() : ''), undefined, {
    keepPrevious: true,
  })
  const visibility = () => {
    visible.value = !document.hidden
  }
  document.addEventListener('visibilitychange', visibility)
  const timer = window.setInterval(() => {
    if (visible.value && !feed.loading.value && endpoint()) void feed.reload()
  }, 15000)
  onScopeDispose(() => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', visibility)
  })
  return feed
}

type DistributionItem = { value: number; name: string }

const VERDICT_COLORS_LIGHT: Record<string, string> = {
  AC: '#10b981',
  WA: '#ef4444',
  TLE: '#f59e0b',
  MLE: '#8b5cf6',
  CE: '#3b82f6',
  RE: '#ec4899',
  OLE: '#06b6d4',
  SE: '#b91c1c',
}

const VERDICT_COLORS_DARK: Record<string, string> = {
  AC: '#34d399',
  WA: '#f87171',
  TLE: '#fbbf24',
  MLE: '#a78bfa',
  CE: '#60a5fa',
  RE: '#f472b6',
  OLE: '#22d3ee',
  SE: '#ef4444',
}

export const useDashboard = () => {
  const appStore = useAppStore()
  const trendDays = ref(7)
  const emptyCore = {
    totalUsers: 0,
    dau: 0,
    totalProblems: 0,
    totalTrainings: 0,
    totalSubmissions: 0,
    todaySubmissions: 0,
  }
  const emptyHealth = {
    completedToday: 0,
    measured24h: 0,
    judgeSuccessRate: 0,
    avgJudgeTime24h: 0,
    avgJudgeTime7d: 0,
    distribution: [] as DistributionItem[],
  }
  type Item = { id: string; title: string }
  const emptyContent = {
    hotProblems: [] as (Item & { count: number })[],
    coldProblems: [] as (Item & { daysSinceUpdate: number })[],
    activeTrainings: [] as (Item & { activeUsers: number })[],
  }
  const { data, loading, error, reload } = useDashboardFeed<{
    updatedAt: number
    operations?: Operations
    core: typeof emptyCore
    health: typeof emptyHealth
    content: typeof emptyContent
    trend: { date: string; users: number; submissions: number }[]
  }>(() => '/admin/dashboard?days=' + trendDays.value)

  const coreMetrics = computed(() => data.value?.core ?? emptyCore)
  const healthMetrics = computed(() => data.value?.health ?? emptyHealth)
  const contentMetrics = computed(() => data.value?.content ?? emptyContent)
  const trend = computed(() => data.value?.trend ?? [])
  const hasTrendData = computed(() => trend.value.some((day) => day.users || day.submissions))
  const hasPieData = computed(() =>
    healthMetrics.value.distribution.some((item) => item.value > 0),
  )

  const trendSummary = computed(() => {
    let totalSubmissions = 0
    let totalUsers = 0
    let peakSubmissions = 0
    let peakDate = ''
    for (const day of trend.value) {
      totalSubmissions += day.submissions
      totalUsers += day.users
      if (day.submissions > peakSubmissions) {
        peakSubmissions = day.submissions
        peakDate = day.date
      }
    }
    return { totalSubmissions, totalUsers, peakSubmissions, peakDate }
  })

  const chartPalette = computed(() => {
    const dark = appStore.darkMode
    return {
      dark,
      text: dark ? '#cbd3e0' : '#4b5563',
      muted: dark ? '#8490a5' : '#8791a5',
      split: dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)',
      axis: dark ? 'rgba(255, 255, 255, 0.14)' : '#dce2ec',
      pointer: dark ? 'rgba(91, 132, 255, 0.08)' : 'rgba(47, 110, 229, 0.05)',
      tooltipBg: dark ? '#1e2533' : '#ffffff',
      tooltipBorder: dark ? 'rgba(255, 255, 255, 0.12)' : '#e4e8f0',
      tooltipText: dark ? '#f1f4f9' : '#1f2d3d',
      pieBorder: dark ? '#161b24' : '#ffffff',
      primary: dark ? '#5b84ff' : '#2f6ee5',
      success: dark ? '#34d399' : '#10b981',
      verdicts: dark ? VERDICT_COLORS_DARK : VERDICT_COLORS_LIGHT,
    }
  })

  const trendOption = computed(() => {
    const p = chartPalette.value
    const showPoints = trend.value.length <= 24
    return {
      animationDuration: 420,
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow',
          shadowStyle: { color: p.pointer },
        },
        confine: true,
        backgroundColor: p.tooltipBg,
        borderColor: p.tooltipBorder,
        borderWidth: 1,
        padding: [10, 14],
        textStyle: { color: p.tooltipText, fontSize: 13 },
        extraCssText: p.dark
          ? 'box-shadow: 0 8px 24px rgba(0,0,0,0.4); border-radius: 6px;'
          : 'box-shadow: 0 8px 24px rgba(15,23,42,0.08); border-radius: 6px;',
      },
      legend: {
        type: 'scroll',
        data: ['提交次数', '新增用户'],
        bottom: 0,
        itemWidth: 12,
        itemHeight: 8,
        itemGap: 20,
        textStyle: { color: p.text, fontSize: 12.5 },
        pageTextStyle: { color: p.muted },
        pageIconColor: p.text,
        pageIconInactiveColor: p.muted,
      },
      grid: { left: 12, right: 12, top: 34, bottom: 38, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: true,
        data: trend.value.map((x) => x.date),
        axisLine: { lineStyle: { color: p.axis } },
        axisTick: { show: false },
        axisLabel: { color: p.muted, fontSize: 11.5 },
      },
      yAxis: [
        {
          type: 'value',
          name: '新增用户',
          nameTextStyle: { color: p.muted, fontSize: 11.5, padding: [0, 0, 0, 4] },
          minInterval: 1,
          position: 'left',
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: p.muted, fontSize: 11.5 },
          splitLine: { lineStyle: { type: 'dashed', color: p.split } },
        },
        {
          type: 'value',
          name: '提交次数',
          nameTextStyle: { color: p.muted, fontSize: 11.5, padding: [0, 4, 0, 0] },
          minInterval: 1,
          position: 'right',
          alignTicks: true,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: p.muted, fontSize: 11.5 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: '提交次数',
          type: 'bar',
          barMaxWidth: 20,
          data: trend.value.map((x) => x.submissions),
          yAxisIndex: 1,
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: p.dark ? 'rgba(91, 132, 255, 0.92)' : 'rgba(47, 110, 229, 0.88)' },
                { offset: 1, color: p.dark ? 'rgba(91, 132, 255, 0.35)' : 'rgba(47, 110, 229, 0.28)' },
              ],
            },
          },
          emphasis: {
            itemStyle: {
              color: p.primary,
            },
          },
        },
        {
          name: '新增用户',
          type: 'line',
          smooth: true,
          showSymbol: showPoints,
          symbolSize: 6,
          data: trend.value.map((x) => x.users),
          yAxisIndex: 0,
          itemStyle: { color: p.success },
          lineStyle: { color: p.success, width: 2.2 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: p.dark ? 'rgba(52, 211, 153, 0.24)' : 'rgba(16, 185, 129, 0.18)' },
                { offset: 1, color: p.dark ? 'rgba(52, 211, 153, 0.01)' : 'rgba(16, 185, 129, 0.01)' },
              ],
            },
          },
        },
      ],
    }
  })

  const pieOption = computed(() => {
    const p = chartPalette.value
    const dist = healthMetrics.value.distribution
    return {
      animationDuration: 420,
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: p.tooltipBg,
        borderColor: p.tooltipBorder,
        borderWidth: 1,
        padding: [8, 12],
        textStyle: { color: p.tooltipText, fontSize: 13 },
        formatter: '{b}: <b>{c}</b> ({d}%)',
        extraCssText: p.dark
          ? 'box-shadow: 0 8px 24px rgba(0,0,0,0.4); border-radius: 6px;'
          : 'box-shadow: 0 8px 24px rgba(15,23,42,0.08); border-radius: 6px;',
      },
      legend: {
        type: 'scroll',
        top: 'middle',
        right: 2,
        orient: 'vertical',
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 10,
        textStyle: { color: p.text, fontSize: 12 },
        pageTextStyle: { color: p.muted },
        pageIconColor: p.text,
        pageIconInactiveColor: p.muted,
        formatter: (name: string) => {
          const item = dist.find((d) => d.name === name)
          return item ? `${name}  ${item.value}` : name
        },
      },
      series: [
        {
          name: '提交结果',
          type: 'pie',
          radius: ['56%', '80%'],
          center: ['34%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 4,
            borderColor: p.pieBorder,
            borderWidth: 2,
          },
          label: { show: false, position: 'center' },
          emphasis: {
            scaleSize: 4,
            label: {
              show: true,
              fontSize: 13,
              fontWeight: 600,
              color: p.tooltipText,
              lineHeight: 20,
              formatter: '{b}\n{c} ({d}%)',
            },
          },
          data: dist.map((item) => ({
            ...item,
            itemStyle: p.verdicts[item.name] ? { color: p.verdicts[item.name] } : undefined,
          })),
        },
      ],
    }
  })

  const operations = computed(() => data.value?.operations)
  const reviews = computed(() => {
    const counts = operations.value?.reviews
    if (!counts) return []
    return [
      { name: 'AdminUserRegistration', label: '注册审核', count: counts.registration },
      { name: 'AdminUserChange', label: '资料变更', count: counts.profile },
      { name: 'AdminUserAchievement', label: '成就申请', count: counts.award },
    ]
  })
  const results = computed(() => {
    const { completedToday, distribution } = healthMetrics.value
    const count = (name: string) => distribution.find((item) => item.name === name)?.value ?? 0
    const failures = count('SE')
    const normal = completedToday - failures
    const percent = (n: number, total: number) =>
      total > 0 ? ((100 * n) / total).toFixed(1) + '%' : '暂无样本'
    return {
      failures,
      accepted: percent(count('AC'), normal),
      normal: percent(normal, completedToday),
    }
  })

  return {
    loading,
    coreMetrics,
    healthMetrics,
    contentMetrics,
    hasTrendData,
    hasPieData,
    trendSummary,
    trendOption,
    pieOption,
    data,
    operations,
    reviews,
    results,
    trendDays,
    error,
    reload,
  }
}
