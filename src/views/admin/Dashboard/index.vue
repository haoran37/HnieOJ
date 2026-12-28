<template>
  <div class="dashboard-container">
    <n-alert v-if="error" type="error" show-icon class="mb-3">
      {{ error }} {{ data ? '当前保留上次成功获取的数据。' : '' }}
      <n-button text type="error" @click="reload">重试</n-button>
    </n-alert>

    <div v-if="!data && loading" class="skeleton-stack">
      <n-skeleton height="64px" :sharp="false" />
      <n-grid cols="1 s:2 l:4" responsive="screen" :x-gap="14" :y-gap="14">
        <n-gi v-for="n in 4" :key="n"><n-skeleton height="122px" :sharp="false" /></n-gi>
      </n-grid>
      <n-skeleton height="150px" :sharp="false" />
      <n-skeleton height="320px" :sharp="false" />
    </div>

    <template v-if="data">
      <!-- Band 1: Ops Command Bar -->
      <n-card :bordered="false" size="small" class="ops-header-card">
        <div class="ops-header">
          <div class="ops-header-left">
            <div class="ops-title-row">
              <n-badge dot :processing="healthState.processing" :type="healthState.type" />
              <h2 class="ops-title">运维总览</h2>
              <n-tag size="small" :bordered="false" :type="healthState.type">
                {{ healthState.label }}
              </n-tag>
            </div>
            <span class="ops-meta oj-tabular">
              更新于 {{ dashboardTime(data.updatedAt) }}（UTC+8） · 每 15 秒自动同步
            </span>
          </div>

          <n-space :size="8" align="center" class="ops-header-actions">
            <n-button
              v-if="judgeOffline"
              size="small"
              type="error"
              secondary
              @click="router.push({ name: 'AdminService' })"
            >
              判题机管理
            </n-button>
            <n-button
              v-if="operations"
              size="small"
              secondary
              @click="router.push({ name: 'AdminSystemStatus' })"
            >
              <template #icon><n-icon><PulseOutline /></n-icon></template>
              系统状态
            </n-button>
            <n-button size="small" type="primary" secondary :loading="loading" @click="reload">
              <template #icon><n-icon><RefreshOutline /></n-icon></template>
              刷新
            </n-button>
          </n-space>
        </div>

        <n-alert
          v-if="judgeOffline"
          type="error"
          :bordered="false"
          show-icon
          class="mt-3"
        >
          判题服务不可达，新提交将暂停评测并滞留在队列中，历史结果仍可查看。
        </n-alert>

        <n-alert
          v-if="operations && (results.failures || operations.queue.waiting)"
          :type="results.failures ? 'error' : 'warning'"
          :bordered="false"
          show-icon
          class="mt-3"
        >
          <span>
            今日系统错误 <strong class="oj-tabular">{{ results.failures }}</strong> 次，当前排队
            <strong class="oj-tabular">{{ operations.queue.waiting }}</strong> 份，执行中
            <strong class="oj-tabular">{{ operations.queue.running }}</strong> 份。
          </span>
          <n-button
            text
            size="small"
            :type="results.failures ? 'error' : 'warning'"
            class="alert-action"
            @click="router.push({ name: 'AdminSystemStatus' })"
          >
            查看判题详情 →
          </n-button>
        </n-alert>
      </n-card>

      <!-- Band 2: 4 Real-Time KPI Cards -->
      <n-grid cols="1 s:2 l:4" responsive="screen" :x-gap="14" :y-gap="14" class="mt-3">
        <n-gi>
          <n-card :bordered="false" size="small" class="kpi-card h-full">
            <div class="kpi-top">
              <span class="kpi-icon is-blue"><n-icon :size="18"><CodeSlashOutline /></n-icon></span>
              <n-tag size="small" :bordered="false" type="success" class="oj-tabular">
                通过率 {{ results.accepted }}
              </n-tag>
            </div>
            <n-statistic label="今日提交" :value="coreMetrics.todaySubmissions" class="kpi-stat" />
            <div class="kpi-footer oj-tabular">
              <span>累计 {{ coreMetrics.totalSubmissions }}</span>
              <span class="footer-dot" aria-hidden="true" />
              <span>已判 {{ healthMetrics.completedToday }}</span>
            </div>
          </n-card>
        </n-gi>

        <n-gi>
          <n-card :bordered="false" size="small" class="kpi-card h-full">
            <div class="kpi-top">
              <span class="kpi-icon is-emerald"><n-icon :size="18"><PeopleOutline /></n-icon></span>
              <n-tag size="small" :bordered="false" type="info" class="oj-tabular">
                活跃率 {{ dauPercent }}
              </n-tag>
            </div>
            <n-statistic label="今日登录人数" :value="coreMetrics.dau" class="kpi-stat" />
            <div class="kpi-footer oj-tabular">
              <span>有效用户 {{ coreMetrics.totalUsers }}</span>
              <span class="footer-dot" aria-hidden="true" />
              <span>题库 {{ coreMetrics.totalProblems }} · 题单 {{ coreMetrics.totalTrainings }}</span>
            </div>
          </n-card>
        </n-gi>

        <n-gi>
          <n-card v-if="operations" :bordered="false" size="small" class="kpi-card h-full">
            <div class="kpi-top">
              <span
                class="kpi-icon"
                :class="judgeOffline ? 'is-red' : operations.queue.waiting > 0 ? 'is-amber' : 'is-slate'"
              >
                <n-icon :size="18"><LayersOutline /></n-icon>
              </span>
              <n-tag
                v-if="judgeOffline"
                size="small"
                :bordered="false"
                type="error"
              >
                判题离线
              </n-tag>
              <n-tag
                v-else
                size="small"
                :bordered="false"
                :type="operations.queue.waiting > 0 ? 'warning' : 'default'"
                class="oj-tabular"
              >
                执行中 {{ operations.queue.running }}
              </n-tag>
            </div>
            <n-statistic label="排队中" :value="operations.queue.waiting" class="kpi-stat" />
            <div class="kpi-footer kpi-footer-between oj-tabular">
              <span>最久等待 {{ longestWait }}</span>
              <n-button
                text
                size="tiny"
                type="primary"
                @click="router.push({ name: 'AdminSystemStatus' })"
              >
                系统状态 →
              </n-button>
            </div>
          </n-card>

          <n-card v-else :bordered="false" size="small" class="kpi-card h-full">
            <div class="kpi-top">
              <span class="kpi-icon is-indigo"><n-icon :size="18"><BookOutline /></n-icon></span>
              <n-tag size="small" :bordered="false" class="oj-tabular">
                题单 {{ coreMetrics.totalTrainings }}
              </n-tag>
            </div>
            <n-statistic label="公开题库" :value="coreMetrics.totalProblems" class="kpi-stat" />
            <div class="kpi-footer oj-tabular">
              <span>累计提交 {{ coreMetrics.totalSubmissions }}</span>
            </div>
          </n-card>
        </n-gi>

        <n-gi>
          <n-card v-if="operations" :bordered="false" size="small" class="kpi-card h-full">
            <div class="kpi-top">
              <span class="kpi-icon" :class="totalReviews > 0 ? 'is-amber' : 'is-emerald'">
                <n-icon :size="18"><ClipboardOutline /></n-icon>
              </span>
              <n-tag
                size="small"
                :bordered="false"
                :type="totalReviews > 0 ? 'warning' : 'success'"
              >
                {{ totalReviews > 0 ? '待处理' : '已清空' }}
              </n-tag>
            </div>
            <n-statistic label="待审核" :value="totalReviews" class="kpi-stat" />
            <div class="review-pills">
              <n-button
                v-for="item in reviews"
                :key="item.name"
                size="tiny"
                quaternary
                :type="item.count > 0 ? 'warning' : 'default'"
                class="review-pill oj-tabular"
                @click="router.push({ name: item.name })"
              >
                {{ item.label }} · {{ item.count }}
              </n-button>
            </div>
          </n-card>

          <n-card v-else :bordered="false" size="small" class="kpi-card h-full">
            <div class="kpi-top">
              <span class="kpi-icon is-emerald">
                <n-icon :size="18"><CheckmarkCircleOutline /></n-icon>
              </span>
              <n-tag size="small" :bordered="false" type="success" class="oj-tabular">
                SE {{ results.failures }}
              </n-tag>
            </div>
            <n-statistic label="系统正常完成率" :value="results.normal" class="kpi-stat" />
            <div class="kpi-footer oj-tabular">
              <span>今日已判 {{ healthMetrics.completedToday }}</span>
            </div>
          </n-card>
        </n-gi>
      </n-grid>

      <!-- Band 3: Server Utilization -->
      <n-card v-if="server" :bordered="false" size="small" class="mt-3">
        <template #header>
          <div class="card-header-title">
            <n-icon :size="17" class="card-header-icon"><HardwareChipOutline /></n-icon>
            <span>服务器利用率</span>
          </div>
        </template>
        <template #header-extra>
          <div class="header-extra-meta">
            <n-tag size="small" :bordered="false" class="oj-mono">{{ server.platform }}</n-tag>
            <span class="meta-muted text-xs oj-tabular hide-mobile">
              检查于 {{ dashboardTime(server.sampledAt) }}（UTC+8）
            </span>
          </div>
        </template>

        <n-grid cols="1 m:3" responsive="screen" :x-gap="14" :y-gap="12">
          <n-gi v-for="metric in metrics" :key="metric.label">
            <div class="resource-tile">
              <n-progress
                type="dashboard"
                :gap-degree="70"
                :stroke-width="10"
                :percentage="metric.value ?? 0"
                :color="metric.status.color"
                :rail-color="gaugeRailColor"
                class="resource-gauge"
              >
                <span class="gauge-value oj-tabular">
                  {{ metric.value == null ? '--' : metric.value.toFixed(1) + '%' }}
                </span>
              </n-progress>

              <div class="resource-info">
                <div class="resource-head">
                  <span class="resource-name">{{ metric.label }}</span>
                  <n-tag size="tiny" :bordered="false" :type="metric.status.type">
                    {{ metric.status.label }}
                  </n-tag>
                </div>
                <template v-if="metric.capacity">
                  <div class="resource-detail oj-tabular">
                    已用 <strong>{{ capacity(metric.used) }}</strong>
                  </div>
                  <div class="resource-sub oj-tabular">
                    可用 {{ capacity(metric.capacity.available) }} / 共 {{ capacity(metric.capacity.total) }}
                  </div>
                </template>
                <template v-else>
                  <div class="resource-detail">
                    {{ metric.value == null ? '未采集' : '200 ms 瞬时采样' }}
                  </div>
                  <div class="resource-sub">
                    {{ server.platform === 'linux' ? '基于 /proc/stat 节点可见范围' : '当前平台暂未提供采集' }}
                  </div>
                </template>
              </div>
            </div>
          </n-gi>
        </n-grid>

        <div class="footnote">
          <n-text depth="3" class="text-xs">
            {{
              server.platform === 'linux'
                ? 'CPU（约 200 ms 采样）和内存按 /proc 可见范围统计，可能包含宿主机。磁盘按 OJ 数据目录所在文件系统统计，含保留空间。'
                : server.platform + ' 暂不支持服务器资源采集。'
            }}
            检查于 {{ dashboardTime(server.sampledAt) }}（UTC+8）
          </n-text>
        </div>
      </n-card>

      <!-- Band 4: Growth Trend & Judge Quality -->
      <n-grid cols="1 l:12" responsive="screen" :x-gap="14" :y-gap="14" class="mt-3">
        <n-grid-item span="1 l:8">
          <n-card :bordered="false" size="small" class="h-full">
            <template #header>
              <div class="card-header-title">
                <n-icon :size="17" class="card-header-icon"><TrendingUpOutline /></n-icon>
                <span>{{ data.trend.length }} 天增长趋势</span>
                <n-space :size="6" class="trend-summary-tags hide-mobile">
                  <n-tag size="small" :bordered="false" type="info" class="oj-tabular">
                    期间提交 {{ trendSummary.totalSubmissions }}
                  </n-tag>
                  <n-tag size="small" :bordered="false" type="success" class="oj-tabular">
                    新增用户 {{ trendSummary.totalUsers }}
                  </n-tag>
                </n-space>
              </div>
            </template>
            <template #header-extra>
              <n-radio-group v-model:value="trendDays" size="small">
                <n-radio-button :value="7">7 天</n-radio-button>
                <n-radio-button :value="30">30 天</n-radio-button>
              </n-radio-group>
            </template>

            <BaseChart v-if="hasTrendData" :option="trendOption" height="310px" />
            <n-empty v-else description="暂无趋势数据" size="small" class="chart-empty" />
          </n-card>
        </n-grid-item>

        <n-grid-item span="1 l:4">
          <n-card :bordered="false" size="small" class="h-full">
            <template #header>
              <div class="card-header-title">
                <n-icon :size="17" class="card-header-icon"><PieChartOutline /></n-icon>
                <span>今日判题结果（UTC+8）</span>
              </div>
            </template>
            <template #header-extra>
              <n-tag size="small" :bordered="false" class="oj-tabular">
                {{ healthMetrics.completedToday }} 份已判
              </n-tag>
            </template>

            <div class="mini-stat-grid">
              <div class="mini-stat-cell">
                <span class="mini-stat-label">答案通过率</span>
                <span class="mini-stat-value is-success oj-tabular">{{ results.accepted }}</span>
              </div>
              <div class="mini-stat-cell">
                <span class="mini-stat-label">系统正常完成率</span>
                <span class="mini-stat-value oj-tabular">{{ results.normal }}</span>
              </div>
              <div class="mini-stat-cell">
                <span class="mini-stat-label">近 24h 平均耗时</span>
                <span class="mini-stat-value oj-tabular">
                  {{ healthMetrics.measured24h ? healthMetrics.avgJudgeTime24h + ' ms' : '暂无样本' }}
                </span>
              </div>
              <div class="mini-stat-cell">
                <span class="mini-stat-label">近 7d 平均耗时</span>
                <span class="mini-stat-value oj-tabular">
                  {{ healthMetrics.avgJudgeTime7d ? healthMetrics.avgJudgeTime7d + ' ms' : '暂无样本' }}
                </span>
              </div>
            </div>

            <n-divider style="margin: 12px 0" />
            <BaseChart v-if="hasPieData" :option="pieOption" height="196px" />
            <n-empty v-else description="今日暂无提交分布" size="small" class="chart-empty-sm" />
          </n-card>
        </n-grid-item>
      </n-grid>

      <!-- Band 5: Platform Inventory & Content Operations -->
      <n-grid cols="2 m:4" responsive="screen" :x-gap="14" :y-gap="14" class="mt-3">
        <n-gi v-for="inv in inventoryItems" :key="inv.label">
          <div class="inventory-tile" role="button" tabindex="0" @click="inv.go" @keydown.enter="inv.go">
            <span class="inventory-icon" :class="inv.tone">
              <n-icon :size="18"><component :is="inv.icon" /></n-icon>
            </span>
            <div class="inventory-meta">
              <span class="inventory-label">{{ inv.label }}</span>
              <span class="inventory-value oj-tabular">{{ inv.value }}</span>
            </div>
            <n-icon :size="15" class="inventory-arrow"><ChevronForwardOutline /></n-icon>
          </div>
        </n-gi>
      </n-grid>

      <n-grid cols="1 m:2 l:3" responsive="screen" :x-gap="14" :y-gap="14" class="mt-3">
        <n-grid-item>
          <n-card :bordered="false" size="small" class="h-full">
            <template #header>
              <div class="card-header-title">
                <n-icon :size="17" color="var(--oj-color-warning)"><FlameOutline /></n-icon>
                <span>近 7 天热门题目</span>
              </div>
            </template>
            <template #header-extra>
              <n-tag size="small" :bordered="false" class="oj-tabular">TOP {{ contentMetrics.hotProblems.length }}</n-tag>
            </template>

            <n-list v-if="contentMetrics.hotProblems.length" hoverable clickable class="dense-list">
              <n-list-item
                v-for="(problem, index) in contentMetrics.hotProblems"
                :key="problem.id"
                @click="goEditProblem(problem.id)"
              >
                <div class="list-item-row">
                  <n-tag
                    :bordered="false"
                    size="small"
                    :type="index < 3 ? 'warning' : 'default'"
                    class="rank-tag oj-tabular"
                  >
                    {{ index + 1 }}
                  </n-tag>
                  <span class="item-id oj-mono">{{ problem.id }}</span>
                  <span class="text-ellipsis flex-1 text-sm">{{ problem.title }}</span>
                  <span class="meta-muted text-xs oj-tabular">{{ problem.count }} 次</span>
                </div>
                <div class="heat-track">
                  <div
                    class="heat-bar is-hot"
                    :style="{ width: Math.max(8, (problem.count / maxHotCount) * 100) + '%' }"
                  />
                </div>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无提交记录" size="small" class="list-empty" />
          </n-card>
        </n-grid-item>

        <n-grid-item>
          <n-card :bordered="false" size="small" class="h-full">
            <template #header>
              <div class="card-header-title">
                <n-icon :size="17" color="var(--oj-color-primary)"><LibraryOutline /></n-icon>
                <span>近 7 天活跃题单</span>
              </div>
            </template>
            <template #header-extra>
              <n-tag size="small" :bordered="false" class="oj-tabular">TOP {{ contentMetrics.activeTrainings.length }}</n-tag>
            </template>

            <n-list v-if="contentMetrics.activeTrainings.length" hoverable clickable class="dense-list">
              <n-list-item
                v-for="list in contentMetrics.activeTrainings"
                :key="list.id"
                @click="goEditTraining(list.id)"
              >
                <div class="list-item-row">
                  <span class="text-ellipsis flex-1 text-sm">{{ list.title }}</span>
                  <n-tag type="info" :bordered="false" size="small" class="oj-tabular">
                    {{ list.activeUsers }} 人
                  </n-tag>
                </div>
                <div class="heat-track">
                  <div
                    class="heat-bar is-active"
                    :style="{ width: Math.max(8, (list.activeUsers / maxTrainingUsers) * 100) + '%' }"
                  />
                </div>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无活跃题单" size="small" class="list-empty" />
          </n-card>
        </n-grid-item>

        <n-grid-item>
          <n-card :bordered="false" size="small" class="h-full">
            <template #header>
              <div class="card-header-title">
                <n-icon :size="17" color="var(--oj-text-tertiary)"><CubeOutline /></n-icon>
                <span>冷门题目</span>
              </div>
            </template>
            <template #header-extra>
              <n-tag size="small" :bordered="false" class="oj-tabular">零提交</n-tag>
            </template>

            <n-list v-if="contentMetrics.coldProblems.length" hoverable clickable class="dense-list">
              <n-list-item
                v-for="problem in contentMetrics.coldProblems"
                :key="problem.id"
                @click="goEditProblem(problem.id)"
              >
                <div class="list-item-row">
                  <span class="item-id oj-mono">{{ problem.id }}</span>
                  <span class="text-ellipsis flex-1 meta-secondary text-sm">{{ problem.title }}</span>
                  <n-tag type="warning" :bordered="false" size="small" class="oj-tabular shrink-0">
                    {{ problem.daysSinceUpdate }} 天未更新
                  </n-tag>
                </div>
              </n-list-item>
            </n-list>
            <n-empty v-else description="暂无冷门题目" size="small" class="list-empty" />
          </n-card>
        </n-grid-item>
      </n-grid>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  BookOutline,
  CheckmarkCircleOutline,
  ChevronForwardOutline,
  ClipboardOutline,
  CodeSlashOutline,
  CubeOutline,
  FlameOutline,
  HardwareChipOutline,
  LayersOutline,
  LibraryOutline,
  PeopleOutline,
  PieChartOutline,
  PulseOutline,
  RefreshOutline,
  SendOutline,
  TrendingUpOutline,
} from '@vicons/ionicons5'
import BaseChart from '@/components/BaseChart.vue'
import { useAppStore } from '@/stores/app'
import {
  calcUsedBytes,
  capacity,
  dashboardTime,
  formatWaitDuration,
  getUtilizationStatus,
  useDashboard,
} from '@/composables/admin/useDashboard'

defineOptions({ name: 'AdminDashboardPage' })

const router = useRouter()
const appStore = useAppStore()
const {
  loading,
  error,
  reload,
  coreMetrics,
  healthMetrics,
  contentMetrics,
  hasTrendData,
  hasPieData,
  trendSummary,
  trendDays,
  trendOption,
  pieOption,
  data,
  operations,
  reviews,
  results,
} = useDashboard()

const server = computed(() => operations.value?.server)
const judge = computed(() => operations.value?.judge)
const judgeOffline = computed(() => Boolean(judge.value && !judge.value.reachable))
const totalReviews = computed(() => reviews.value.reduce((n, item) => n + item.count, 0))
const gaugeRailColor = computed(() =>
  appStore.darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.07)',
)

const dauPercent = computed(() => {
  if (!coreMetrics.value.totalUsers) return '0.0%'
  return ((100 * coreMetrics.value.dau) / coreMetrics.value.totalUsers).toFixed(1) + '%'
})

const longestWait = computed(() => {
  const q = operations.value?.queue
  if (!q) return '无排队'
  return formatWaitDuration(q.longestSeconds, q.lowerBound)
})

const healthState = computed<{
  type: 'default' | 'info' | 'success' | 'warning' | 'error'
  label: string
  processing: boolean
}>(() => {
  if (!operations.value) {
    if (results.value.failures > 0) {
      return { type: 'error', label: '今日存在系统错误', processing: true }
    }
    return { type: 'info', label: '教学与提交概览', processing: false }
  }
  if (judgeOffline.value) {
    return { type: 'error', label: '判题服务不可达', processing: true }
  }
  if (results.value.failures > 0) {
    return { type: 'error', label: '存在系统错误', processing: true }
  }
  const cpu = server.value?.cpuPercent ?? 0
  const mem = server.value?.memory?.percent ?? 0
  const disk = server.value?.disk?.percent ?? 0
  if (Math.max(cpu, mem, disk) >= 90) {
    return { type: 'error', label: '资源告警', processing: true }
  }
  if (operations.value.queue.waiting > 0 || Math.max(cpu, mem, disk) >= 75) {
    return { type: 'warning', label: '关注运行负载', processing: true }
  }
  if (!judge.value) {
    return { type: 'default', label: '判题状态未知', processing: false }
  }
  return { type: 'success', label: '运行正常', processing: true }
})

const metrics = computed(() => [
  {
    label: 'CPU',
    value: server.value?.cpuPercent,
    used: undefined,
    capacity: undefined,
    status: getUtilizationStatus(server.value?.cpuPercent),
  },
  {
    label: '内存',
    value: server.value?.memory?.percent,
    used: calcUsedBytes(server.value?.memory),
    capacity: server.value?.memory,
    status: getUtilizationStatus(server.value?.memory?.percent),
  },
  {
    label: '磁盘',
    value: server.value?.disk?.percent,
    used: calcUsedBytes(server.value?.disk),
    capacity: server.value?.disk,
    status: getUtilizationStatus(server.value?.disk?.percent),
  },
])

const maxHotCount = computed(() =>
  Math.max(1, ...contentMetrics.value.hotProblems.map((p) => p.count)),
)
const maxTrainingUsers = computed(() =>
  Math.max(1, ...contentMetrics.value.activeTrainings.map((t) => t.activeUsers)),
)

const inventoryItems = computed(() => [
  {
    label: '有效用户',
    value: coreMetrics.value.totalUsers,
    icon: PeopleOutline,
    tone: 'is-blue',
    go: () => router.push({ name: 'AdminUserList' }),
  },
  {
    label: '题目总数',
    value: coreMetrics.value.totalProblems,
    icon: BookOutline,
    tone: 'is-emerald',
    go: () => router.push({ name: 'AdminProblemList' }),
  },
  {
    label: '题单总数',
    value: coreMetrics.value.totalTrainings,
    icon: LibraryOutline,
    tone: 'is-indigo',
    go: () => router.push({ name: 'AdminTrainingList' }),
  },
  {
    label: '累计提交',
    value: coreMetrics.value.totalSubmissions,
    icon: SendOutline,
    tone: 'is-amber',
    go: () => router.push({ name: 'AdminSystemStatus' }),
  },
])

function goEditProblem(id: string) {
  router.push({ name: 'AdminProblemEdit', params: { id } })
}

function goEditTraining(id: string) {
  router.push({ name: 'AdminTrainingEdit', params: { id } })
}
</script>

<style scoped lang="less">
.dashboard-container {
  padding-bottom: 20px;
}

.skeleton-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mb-3 {
  margin-bottom: 12px;
}

.mt-3 {
  margin-top: 14px;
}

.h-full {
  height: 100%;
}

.ops-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.ops-header-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ops-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ops-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--oj-text-primary);
}

.ops-meta {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}

.alert-action {
  margin-left: 8px;
}

/* KPI Cards */
.kpi-card {
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &:hover {
    border-color: var(--oj-border-strong);
    box-shadow: var(--oj-shadow-sm);
  }
}

.kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.kpi-icon,
.inventory-icon {
  width: 34px;
  height: 34px;
  border-radius: var(--oj-radius-md);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  &.is-blue {
    background: var(--oj-color-primary-soft);
    color: var(--oj-color-primary);
  }

  &.is-emerald {
    background: var(--oj-color-success-soft);
    color: var(--oj-color-success);
  }

  &.is-amber {
    background: var(--oj-color-warning-soft);
    color: var(--oj-color-warning);
  }

  &.is-red {
    background: var(--oj-color-danger-soft);
    color: var(--oj-color-danger);
  }

  &.is-indigo {
    background: var(--oj-diff-challenge-bg);
    color: var(--oj-diff-challenge-text);
  }

  &.is-slate {
    background: var(--oj-bg-subtle);
    color: var(--oj-text-secondary);
  }
}

.kpi-stat {
  :deep(.n-statistic-label) {
    font-size: 12.5px;
    color: var(--oj-text-secondary);
    margin-bottom: 2px;
  }

  :deep(.n-statistic-value__content) {
    font-size: 26px;
    font-weight: 700;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    color: var(--oj-text-primary);
  }
}

.kpi-footer {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--oj-border-subtle);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.kpi-footer-between {
  justify-content: space-between;
}

.footer-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--oj-border-strong);
}

.review-pills {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--oj-border-subtle);
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.review-pill {
  padding: 0 6px;
}

/* Card Header Helpers */
.card-header-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--oj-text-primary);
}

.card-header-icon {
  color: var(--oj-text-secondary);
}

.header-extra-meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.trend-summary-tags {
  margin-left: 6px;
}

/* Resource Telemetry Tiles */
.resource-tile {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  transition: border-color 0.18s ease;

  &:hover {
    border-color: var(--oj-border-color);
  }
}

.resource-gauge {
  width: 86px;
  height: 86px;
  flex-shrink: 0;
}

.gauge-value {
  font-size: 15px;
  font-weight: 700;
  color: var(--oj-text-primary);
  letter-spacing: -0.02em;
}

.resource-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.resource-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.resource-name {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--oj-text-primary);
}

.resource-detail {
  font-size: 13px;
  color: var(--oj-text-secondary);

  strong {
    color: var(--oj-text-primary);
    font-weight: 600;
  }
}

.resource-sub {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.footnote {
  margin-top: 12px;
}

/* Judge Quality Mini Grid */
.mini-stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.mini-stat-cell {
  padding: 10px 12px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mini-stat-label {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.mini-stat-value {
  font-size: 16px;
  font-weight: 700;
  color: var(--oj-text-primary);

  &.is-success {
    color: var(--oj-color-success);
  }
}

/* Inventory Strip */
.inventory-tile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
  box-shadow: var(--oj-shadow-xs);
  cursor: pointer;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.15s ease;

  &:hover {
    border-color: var(--oj-color-primary-border);
    box-shadow: var(--oj-shadow-sm);
    transform: translateY(-1px);

    .inventory-arrow {
      color: var(--oj-color-primary);
      transform: translateX(2px);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--oj-color-primary);
    outline-offset: 2px;
  }
}

.inventory-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.inventory-label {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.inventory-value {
  font-size: 19px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--oj-text-primary);
}

.inventory-arrow {
  color: var(--oj-text-tertiary);
  transition: color 0.15s ease, transform 0.15s ease;
}

/* Charts & Lists */
.chart-empty {
  height: 310px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.chart-empty-sm {
  height: 196px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.list-empty {
  padding: 24px 0;
}

.dense-list {
  background: transparent;

  :deep(.n-list-item) {
    padding: 9px 10px;
  }
}

.list-item-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.heat-track {
  margin-top: 6px;
  height: 3px;
  border-radius: 999px;
  background: var(--oj-bg-subtle);
  overflow: hidden;
}

.heat-bar {
  height: 100%;
  border-radius: 999px;
  transition: width 0.3s ease;

  &.is-hot {
    background: var(--oj-color-warning);
  }

  &.is-active {
    background: var(--oj-color-primary);
  }
}

.item-id {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
  flex-shrink: 0;
}

.text-ellipsis {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta-muted {
  color: var(--oj-text-tertiary);
  flex-shrink: 0;
}

.meta-secondary {
  color: var(--oj-text-secondary);
}

.flex-1 {
  flex: 1;
  min-width: 0;
}

.shrink-0 {
  flex-shrink: 0;
}

.text-xs {
  font-size: 12px;
}

.text-sm {
  font-size: 13.5px;
}

.rank-tag {
  min-width: 22px;
  height: 20px;
  line-height: 20px;
  padding: 0 5px;
  justify-content: center;
  font-size: 11.5px;
  font-weight: 600;
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .hide-mobile {
    display: none;
  }
}

html[data-theme='dark'] {
  .resource-tile,
  .mini-stat-cell {
    background: var(--oj-bg-muted);
    border-color: var(--oj-border-color);
  }

  .inventory-tile {
    background: var(--oj-bg-card);
    border-color: var(--oj-border-color);
  }
}
</style>
