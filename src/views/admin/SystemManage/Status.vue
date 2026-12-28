<template>
  <div class="system-status-page">
    <!-- Section 1: Judge Service Health & Queue -->
    <n-card v-if="userStore.isAdmin" :bordered="false" size="small">
      <template #header>
        <div class="card-header-title">
          <n-badge
            dot
            :processing="Boolean(data?.reachable)"
            :type="data ? (data.reachable ? 'success' : 'error') : 'default'"
          />
          <span>判题服务</span>
        </div>
      </template>
      <template #header-extra>
        <n-space :size="8" align="center">
          <n-button size="small" quaternary @click="router.push({ name: 'AdminService' })">
            判题机管理
          </n-button>
          <n-button size="small" type="primary" secondary :loading="loading" @click="reload">
            <template #icon><n-icon><RefreshOutline /></n-icon></template>
            刷新
          </n-button>
        </n-space>
      </template>

      <n-alert v-if="error" type="error" show-icon class="mb-3">
        {{ error }} {{ data ? '当前保留上次成功获取的数据。' : '' }}
        <n-button text type="error" @click="reload">重试</n-button>
      </n-alert>

      <n-skeleton v-if="loading && !data" height="148px" :sharp="false" />

      <template v-if="data">
        <div class="status-banner mb-3" :class="data.reachable ? 'is-ok' : 'is-down'">
          <div class="banner-tags">
            <n-tag :type="data.reachable ? 'success' : 'error'" :bordered="false" size="medium">
              {{ data.reachable ? '可达 · ' + data.version : '不可达' }}
            </n-tag>
            <n-tag v-if="data.failures > 0" type="error" :bordered="false" size="small">
              今日系统错误 {{ data.failures }} 次
            </n-tag>
            <n-tag v-else-if="data.reachable" type="success" :bordered="false" size="small">
              今日无 SE 异常
            </n-tag>
          </div>
          <n-text depth="3" class="banner-meta oj-tabular">
            检查于 {{ dashboardTime(data.updatedAt) }}（UTC+8） · 每 15 秒刷新
          </n-text>
        </div>

        <n-alert v-if="!data.reachable" type="error" show-icon class="mb-3">
          判题服务未响应有效版本信息，历史结果仍可查看。
        </n-alert>

        <n-grid cols="2 s:3 l:5" responsive="screen" :x-gap="12" :y-gap="12">
          <n-gi>
            <div class="telemetry-tile" :class="{ 'is-warning': data.queue.waiting > 0 }">
              <n-statistic label="等待中" :value="data.queue.waiting" class="tile-stat" />
            </div>
          </n-gi>
          <n-gi>
            <div class="telemetry-tile" :class="{ 'is-info': data.queue.running > 0 }">
              <n-statistic label="执行中（含编译）" :value="data.queue.running" class="tile-stat" />
            </div>
          </n-gi>
          <n-gi>
            <div class="telemetry-tile" :class="{ 'is-warning': data.queue.longestSeconds >= 30 }">
              <n-statistic label="最久等待" :value="longest" class="tile-stat" />
            </div>
          </n-gi>
          <n-gi>
            <div class="telemetry-tile">
              <n-statistic label="今日已判（含错误）" :value="data.completed" class="tile-stat" />
            </div>
          </n-gi>
          <n-gi>
            <div class="telemetry-tile" :class="{ 'is-error': data.failures > 0 }">
              <n-statistic label="今日系统错误" :value="data.failures" class="tile-stat" />
            </div>
          </n-gi>
        </n-grid>

        <n-alert v-if="data.queue.waiting" type="warning" :bordered="false" show-icon class="mt-3">
          排队按提交或重判入队时间计算。{{
            data.queue.lowerBound ? '部分任务从首次观测到等待时开始计时，仅显示下限。' : ''
          }}
        </n-alert>
      </template>
    </n-card>

    <!-- Section 2: Split Hardware & Storage Telemetry -->
    <n-grid v-if="userStore.isAdmin && data" cols="1 l:12" responsive="screen" :x-gap="16" :y-gap="16">
      <n-gi span="1 l:7">
        <n-card :bordered="false" size="small" class="h-full">
          <template #header>
            <div class="card-header-title">
              <n-icon :size="17" class="card-header-icon"><HardwareChipOutline /></n-icon>
              <span>服务器资源</span>
            </div>
          </template>
          <template #header-extra>
            <n-space :size="8" align="center">
              <n-tag size="small" :bordered="false" class="oj-mono">{{ data.server.platform }}</n-tag>
              <n-text depth="3" class="text-xs oj-tabular hide-mobile">
                采集于 {{ dashboardTime(data.server.sampledAt) }}（UTC+8）
              </n-text>
            </n-space>
          </template>

          <n-grid cols="1 s:3" responsive="screen" :x-gap="12" :y-gap="12">
            <n-gi v-for="metric in serverMetrics" :key="metric.label">
              <div class="gauge-tile">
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
                <div class="gauge-label-row">
                  <span class="gauge-label">{{ metric.label }}</span>
                  <n-tag size="tiny" :bordered="false" :type="metric.status.type">
                    {{ metric.status.label }}
                  </n-tag>
                </div>
                <div v-if="metric.capacity" class="gauge-sub oj-tabular">
                  <div>已用 {{ capacity(metric.used) }}</div>
                  <div>可用 {{ capacity(metric.capacity.available) }} / 共 {{ capacity(metric.capacity.total) }}</div>
                </div>
                <div v-else class="gauge-sub">
                  {{ metric.value == null ? '当前平台未采集' : '约 200 ms 瞬时采样' }}
                </div>
              </div>
            </n-gi>
          </n-grid>

          <div class="clock-note">
            <n-text depth="3">
              采集于 {{ dashboardTime(data.server.sampledAt) }}（UTC+8）。CPU 和内存按 Linux /proc
              可见范围统计，容器中可能包含宿主机。
            </n-text>
          </div>
        </n-card>
      </n-gi>

      <n-gi span="1 l:5">
        <n-card :bordered="false" size="small" class="h-full">
          <template #header>
            <div class="card-header-title">
              <n-icon :size="17" class="card-header-icon"><ServerOutline /></n-icon>
              <span>存储空间</span>
            </div>
          </template>
          <template #header-extra>
            <n-tag size="small" :bordered="false" class="oj-tabular">
              可用 {{ capacity(data.server.disk?.available) }}
            </n-tag>
          </template>

          <div v-if="data.server.disk" class="disk-bar-box mb-3">
            <div class="disk-bar-head oj-tabular">
              <span>数据盘使用率</span>
              <strong>{{ data.server.disk.percent.toFixed(1) }}%</strong>
            </div>
            <n-progress
              type="line"
              :percentage="data.server.disk.percent"
              :show-indicator="false"
              :height="8"
              :color="getUtilizationStatus(data.server.disk.percent).color"
              :rail-color="gaugeRailColor"
            />
            <div class="disk-bar-foot oj-tabular">
              <span>已用 {{ capacity(calcUsedBytes(data.server.disk)) }}</span>
              <span>总量 {{ capacity(data.server.disk.total) }}</span>
            </div>
          </div>

          <n-descriptions bordered :column="1" size="small" label-placement="left" class="storage-desc">
            <n-descriptions-item label="数据盘可用">
              <span class="oj-tabular">{{ capacity(data.server.disk?.available) }}</span>
            </n-descriptions-item>
            <n-descriptions-item label="图片（含头像）">
              <div class="storage-val oj-tabular">
                <span>{{ capacity(data.storage.images) }}</span>
                <n-tag v-if="imageShare" size="tiny" :bordered="false">{{ imageShare }}</n-tag>
              </div>
            </n-descriptions-item>
            <n-descriptions-item label="当前测试输入与输出">
              <div class="storage-val oj-tabular">
                <span>{{ capacity(data.storage.tests) }}</span>
                <n-tag v-if="testShare" size="tiny" :bordered="false">{{ testShare }}</n-tag>
              </div>
            </n-descriptions-item>
          </n-descriptions>

          <div class="clock-note">
            <n-text depth="3">
              {{
                data.server.platform === 'linux'
                  ? '数据盘为 OJ 数据目录所在文件系统。'
                  : data.server.platform + ' 暂不支持磁盘采集。'
              }}图片和测试数据按内容字节统计。
            </n-text>
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <!-- Section 3: Recent System Errors -->
    <n-card v-if="userStore.isAdmin && data" :bordered="false" size="small">
      <template #header>
        <div class="card-header-title">
          <n-icon :size="17" class="card-header-icon"><WarningOutline /></n-icon>
          <span>近期系统错误</span>
          <n-tooltip trigger="hover" :style="{ maxWidth: '340px' }">
            <template #trigger>
              <n-icon :size="15" class="card-header-help"><InformationCircleOutline /></n-icon>
            </template>
            指提交进入评测后发生内部异常（如沙箱故障、运行环境错误或判题机中断且重试失败）而产生的 System Error (SE) 判题记录，与当前判题机是否在线不同。
          </n-tooltip>
        </div>
      </template>
      <template #header-extra>
        <n-tag size="small" :bordered="false" :type="data.recent.length ? 'error' : 'default'">
          {{ data.recent.length ? data.recent.length + ' 条 SE 记录' : '0 条记录' }}
        </n-tag>
      </template>

      <n-data-table
        v-if="data.recent.length"
        size="small"
        :columns="failureColumns"
        :data="data.recent"
        :scroll-x="620"
      />
      <n-empty v-else description="暂无系统错误记录" size="small" class="empty-pad" />
    </n-card>

    <!-- Section 4: Site Statistics -->
    <n-card :bordered="false" size="small">
      <template #header>
        <div class="card-header-title">
          <n-icon :size="17" class="card-header-icon"><StatsChartOutline /></n-icon>
          <span>站点统计</span>
        </div>
      </template>
      <template #header-extra>
        <n-space :size="10" align="center">
          <n-text v-if="statsAt" depth="3" class="text-xs oj-tabular hide-mobile">
            更新于 {{ dashboardTime(statsAt) }}（UTC+8）
          </n-text>
          <n-button size="small" secondary :loading="statsLoading" @click="reloadStats">
            <template #icon><n-icon><RefreshOutline /></n-icon></template>
            刷新
          </n-button>
        </n-space>
      </template>

      <n-alert v-if="statsError" type="error" show-icon class="mb-3">{{ statsError }}</n-alert>

      <n-grid v-if="stats" cols="2 m:5" responsive="screen" :x-gap="12" :y-gap="12">
        <n-gi v-for="item in statCards" :key="item.key">
          <div class="telemetry-tile" :class="{ 'is-warning': item.highlight }">
            <div class="stat-tile-head">
              <span class="stat-tile-label">{{ item.label }}</span>
              <n-icon :size="16" class="stat-tile-icon"><component :is="item.icon" /></n-icon>
            </div>
            <n-statistic :value="item.value" class="tile-stat" />
            <div v-if="item.hint" class="stat-tile-hint oj-tabular">{{ item.hint }}</div>
          </div>
        </n-gi>
      </n-grid>
      <n-skeleton v-else-if="statsLoading" height="86px" :sharp="false" />
    </n-card>

    <!-- Section 5: Admin Audit Log -->
    <n-card v-if="userStore.isAdmin" :bordered="false" title="管理操作记录">
      <template #header-extra>
        <n-space :size="8" align="center">
          <n-tag size="small" :bordered="false" class="oj-tabular">
            共 {{ audit?.total || 0 }} 条
          </n-tag>
          <n-button size="small" secondary :loading="auditLoading" @click="reloadAudit">
            刷新
          </n-button>
        </n-space>
      </template>

      <form class="audit-search-bar" @submit.prevent="searchAudit">
        <n-input-group>
          <n-input
            v-model:value="auditSearch"
            size="small"
            placeholder="按操作人或操作搜索"
            clearable
            @clear="searchAudit"
          />
          <n-button size="small" attr-type="submit" type="primary">搜索</n-button>
        </n-input-group>
      </form>

      <n-alert v-if="auditError" type="error" show-icon class="mb-3">
        {{ auditError }}
        <n-button text type="error" @click="reloadAudit">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="auditTableMinHeight ? { minHeight: `${auditTableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            :columns="auditColumns"
            :data="audit?.rows || []"
            :loading="auditLoading"
            :row-key="(r: Audit) => r.id"
            :scroll-x="880"
          />
        </div>

        <AdminPagination
          :page="auditPage"
          :page-size="auditPageSize"
          :total="audit?.total || 0"
          :page-sizes="[10, 20, 50]"
          unit="条记录"
          @update:page="auditPage = $event"
          @update:page-size="handleAuditPageSizeChange"
        />
      </div>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { computed, h, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { NTag, type DataTableColumns } from 'naive-ui'
import {
  BookOutline,
  CheckmarkCircleOutline,
  HardwareChipOutline,
  HourglassOutline,
  InformationCircleOutline,
  PeopleOutline,
  RefreshOutline,
  SendOutline,
  ServerOutline,
  StatsChartOutline,
  WarningOutline,
} from '@vicons/ionicons5'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { useAppStore } from '@/stores/app'
import { useUserStore } from '@/stores/userStore'
import { calcTableMinHeight } from '@/utils/adminUi'
import { query, useData } from '@/utils/api'
import {
  calcUsedBytes,
  capacity,
  dashboardTime,
  formatWaitDuration,
  getUtilizationStatus,
  useDashboardFeed,
  type Failure,
  type SystemStatus,
} from '@/composables/admin/useDashboard'
import { date, type Stats } from '@/utils/dto'

const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()

type Audit = { id: number; actor: string; action: string; created: number; detail: unknown }
const auditPage = ref(1)
const auditPageSize = ref(20)
const auditSearch = ref('')
const auditKeyword = ref('')

const gaugeRailColor = computed(() =>
  appStore.darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.07)',
)

const {
  data: audit,
  error: auditError,
  loading: auditLoading,
  reload: reloadAudit,
} = useData<{ rows: Audit[]; total: number }>(
  () =>
    userStore.isAdmin
      ? '/admin/audit' +
        query({ q: auditKeyword.value, paged: 1, size: auditPageSize.value, page: auditPage.value })
      : '',
  undefined,
  { keepPrevious: true },
)

const auditTableMinHeight = computed(() =>
  calcTableMinHeight(audit.value?.total ?? 0, auditPageSize.value),
)

function searchAudit() {
  auditPage.value = 1
  auditKeyword.value = auditSearch.value.trim()
}

function handleAuditPageSizeChange(size: number) {
  auditPageSize.value = size
  auditPage.value = 1
}

const auditColumns: DataTableColumns<Audit> = [
  {
    title: '时间',
    key: 'created',
    width: 168,
    render: (r) => h('span', { class: 'oj-tabular' }, date(r.created)),
  },
  { title: '操作人', key: 'actor', width: 130, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'action',
    width: 180,
    className: 'col-action',
    ellipsis: { tooltip: true },
    render: (r) => r.action,
  },
  {
    title: '详情',
    key: 'detail',
    minWidth: 260,
    className: 'col-detail',
    ellipsis: { tooltip: true },
    render: (r) => JSON.stringify(r.detail),
  },
]

const { data, loading, error, reload } = useDashboardFeed<SystemStatus>(() =>
  userStore.isAdmin ? '/admin/dashboard?view=status' : '',
)

const serverMetrics = computed(() => [
  {
    label: 'CPU 利用率',
    value: data.value?.server.cpuPercent,
    used: undefined,
    capacity: undefined,
    status: getUtilizationStatus(data.value?.server.cpuPercent),
  },
  {
    label: '内存利用率',
    value: data.value?.server.memory?.percent,
    used: calcUsedBytes(data.value?.server.memory),
    capacity: data.value?.server.memory,
    status: getUtilizationStatus(data.value?.server.memory?.percent),
  },
  {
    label: '磁盘利用率',
    value: data.value?.server.disk?.percent,
    used: calcUsedBytes(data.value?.server.disk),
    capacity: data.value?.server.disk,
    status: getUtilizationStatus(data.value?.server.disk?.percent),
  },
])

const trackedTotal = computed(
  () => (data.value?.storage.images ?? 0) + (data.value?.storage.tests ?? 0),
)
const formatShare = (bytes?: number) => {
  if (bytes == null || trackedTotal.value <= 0) return ''
  return ((100 * bytes) / trackedTotal.value).toFixed(1) + '% 占比'
}
const imageShare = computed(() => formatShare(data.value?.storage.images))
const testShare = computed(() => formatShare(data.value?.storage.tests))

const {
  data: stats,
  loading: statsLoading,
  error: statsError,
  reload: reloadStats,
} = useDashboardFeed<Stats>(() => '/stats')

const statsAt = ref(0)
watch(stats, () => {
  statsAt.value = Date.now() / 1000
})

const statCards = computed(() => {
  const s = stats.value
  if (!s) return []
  const passRate = s.total > 0 ? ((100 * s.accepted) / s.total).toFixed(1) + '% 总通过率' : ''
  return [
    { key: 'users', label: '有效用户', value: s.users, icon: PeopleOutline, hint: '', highlight: false },
    { key: 'problems', label: '公开题目', value: s.problems, icon: BookOutline, hint: '', highlight: false },
    { key: 'total', label: '累计提交', value: s.total, icon: SendOutline, hint: '', highlight: false },
    {
      key: 'accepted',
      label: '累计通过',
      value: s.accepted,
      icon: CheckmarkCircleOutline,
      hint: passRate,
      highlight: false,
    },
    {
      key: 'waiting',
      label: '待评测（含执行）',
      value: s.waiting,
      icon: HourglassOutline,
      hint: s.waiting > 0 ? '队列处理中' : '队列空闲',
      highlight: s.waiting > 0,
    },
  ]
})

const longest = computed(() => {
  const q = data.value?.queue
  if (!q) return '无排队'
  return formatWaitDuration(q.longestSeconds, q.lowerBound)
})

const failureColumns: DataTableColumns<Failure> = [
  {
    title: '判题时间（UTC+8）',
    key: 'at',
    width: 190,
    render: (row) => h('span', { class: 'oj-tabular' }, dashboardTime(row.at)),
  },
  {
    title: '提交编号',
    key: 'id',
    width: 120,
    render: (row) =>
      h(
        RouterLink,
        { to: { name: 'StatusInfo', params: { id: row.id } }, class: 'oj-link oj-mono oj-tabular' },
        () => '#' + row.id,
      ),
  },
  {
    title: '题号',
    key: 'problem',
    width: 120,
    render: (row) => h('span', { class: 'oj-mono' }, row.problem),
  },
  {
    title: '语言',
    key: 'language',
    width: 120,
    render: (row) => h(NTag, { size: 'small', bordered: false }, () => row.language),
  },
  {
    title: '操作',
    key: 'action',
    width: 110,
    render: (row) =>
      h(
        RouterLink,
        { to: { name: 'StatusInfo', params: { id: row.id } }, class: 'oj-link' },
        () => '查看详情',
      ),
  },
]
</script>

<style scoped lang="less">
.system-status-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 20px;
}

.h-full {
  height: 100%;
}

.mb-3 {
  margin-bottom: 12px;
}

.mt-3 {
  margin-top: 12px;
}

.text-xs {
  font-size: 12px;
}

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

.card-header-help {
  color: var(--oj-text-tertiary);
  cursor: help;
}

/* Status Banner */
.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  border-radius: var(--oj-radius-md);
  border: 1px solid var(--oj-border-subtle);
  background: var(--oj-bg-muted);

  &.is-ok {
    border-left: 3px solid var(--oj-color-success);
  }

  &.is-down {
    border-left: 3px solid var(--oj-color-danger);
    background: var(--oj-color-danger-soft);
  }
}

.banner-tags {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.banner-meta {
  font-size: 12.5px;
}

/* Telemetry Tiles */
.telemetry-tile {
  padding: 12px 14px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  height: 100%;
  transition: border-color 0.18s ease;

  &.is-warning {
    border-color: rgba(240, 160, 32, 0.35);
    background: var(--oj-color-warning-soft);
  }

  &.is-info {
    border-color: var(--oj-color-primary-border);
    background: var(--oj-color-primary-soft);
  }

  &.is-error {
    border-color: rgba(208, 48, 80, 0.35);
    background: var(--oj-color-danger-soft);
  }
}

.tile-stat {
  :deep(.n-statistic-label) {
    font-size: 12.5px;
    color: var(--oj-text-secondary);
    margin-bottom: 4px;
  }

  :deep(.n-statistic-value__content) {
    font-size: 22px;
    font-weight: 700;
    line-height: 1.25;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    color: var(--oj-text-primary);
  }
}

/* Gauge Tiles */
.gauge-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  padding: 14px 12px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  height: 100%;
}

.resource-gauge {
  width: 92px;
  height: 92px;
}

.gauge-value {
  font-size: 15.5px;
  font-weight: 700;
  color: var(--oj-text-primary);
  letter-spacing: -0.02em;
}

.gauge-label-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.gauge-label {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--oj-text-primary);
}

.gauge-sub {
  font-size: 12px;
  line-height: 1.45;
  color: var(--oj-text-tertiary);
}

/* Storage Section */
.disk-bar-box {
  padding: 12px 14px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.disk-bar-head,
.disk-bar-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--oj-text-secondary);

  strong {
    font-size: 14px;
    color: var(--oj-text-primary);
  }
}

.disk-bar-foot {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.storage-val {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/* Site Stat Tile Head */
.stat-tile-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.stat-tile-label {
  font-size: 12.5px;
  color: var(--oj-text-secondary);
}

.stat-tile-icon {
  color: var(--oj-text-tertiary);
}

.stat-tile-hint {
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--oj-text-tertiary);
}

.clock-note {
  margin-top: 12px;
  font-size: 12.5px;
}

.empty-pad {
  padding: 20px 0;
}

.audit-search-bar {
  max-width: 340px;
  margin-bottom: 12px;
}

:deep(.n-data-table-td.col-action) {
  font-family: var(--oj-font-mono);
  font-size: 12.5px;
  color: var(--oj-text-primary);
}

:deep(.n-data-table-td.col-detail) {
  font-family: var(--oj-font-mono);
  font-size: 12.5px;
  color: var(--oj-text-secondary);
}

@media (max-width: 640px) {
  .hide-mobile {
    display: none;
  }
}

html[data-theme='dark'] {
  .status-banner,
  .telemetry-tile,
  .gauge-tile,
  .disk-bar-box {
    border-color: var(--oj-border-color);
  }

  .status-banner.is-down {
    border-color: rgba(248, 113, 113, 0.35);
    border-left-color: var(--oj-color-danger);
  }

  .telemetry-tile.is-warning {
    border-color: rgba(251, 191, 36, 0.35);
  }

  .telemetry-tile.is-error {
    border-color: rgba(248, 113, 113, 0.35);
  }
}
</style>
