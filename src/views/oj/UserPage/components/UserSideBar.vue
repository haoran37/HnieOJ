<template>
  <div class="user-sidebar">
    <n-card :bordered="false" size="small" class="side-card profile-card">
      <n-spin :show="loading && !profile">
        <div class="profile-header">
          <n-avatar v-if="profile?.user.avatar" round :size="72" :src="profile.user.avatar" class="avatar" />
          <n-avatar v-else round :size="72" class="avatar">
            {{ (profile?.user.name || profile?.user.username || 'U').slice(0, 1).toUpperCase() }}
          </n-avatar>
          <div class="names">
            <div class="username">{{ profile?.user.name || profile?.user.username || '—' }}</div>
            <n-tag :type="roleConfig.type" size="small" :bordered="false">
              {{ roleConfig.text }}
            </n-tag>
          </div>
        </div>

        <n-divider style="margin: 12px 0" />

        <div class="info-list">
          <div class="info-item">
            <span class="label">学号</span>
            <span class="value oj-mono oj-tabular">{{ profile?.user.username || '—' }}</span>
          </div>
          <div class="info-item">
            <span class="label">UID</span>
            <span class="value oj-mono oj-tabular">{{ profile?.user.id ?? '—' }}</span>
          </div>
          <div class="info-item">
            <span class="label">班级</span>
            <span class="value">{{ profile?.user.class || '未填写' }}</span>
          </div>
          <div v-if="profile?.user.lastLogin" class="info-item">
            <span class="label">上次登录</span>
            <span class="value small oj-mono oj-tabular">{{ formatFullTime(profile.user.lastLogin * 1000) }}</span>
          </div>
        </div>
      </n-spin>
    </n-card>

    <n-card title="个人成就" :bordered="false" size="small" class="side-card">
      <n-data-table
        v-if="achievementData.length"
        :columns="achievementColumns"
        :data="achievementData"
        :bordered="false"
        size="small"
        :pagination="false"
        class="mini-table"
      />
      <n-empty v-else size="small" description="暂无个人成就" class="compact-empty" />
    </n-card>

    <n-card title="提交统计" :bordered="false" size="small" class="side-card">
      <div class="stats-summary">
        <div class="stat-box">
          <div class="num oj-mono oj-tabular">{{ solvedCount }}</div>
          <div class="label">解决</div>
        </div>
        <div class="stat-box">
          <div class="num oj-mono oj-tabular">{{ submitCount }}</div>
          <div class="label">提交</div>
        </div>
        <div class="stat-box">
          <div class="num oj-mono oj-tabular">{{ acRate }}%</div>
          <div class="label">AC率</div>
        </div>
        <div class="stat-box">
          <div class="num oj-mono oj-tabular">{{ duplicateRate }}%</div>
          <div class="label">重复率</div>
        </div>
      </div>

      <div v-if="submitCount > 0" class="chart-container">
        <v-chart class="pie-chart" :option="pieOption" autoresize />
      </div>
      <n-empty v-else size="small" description="暂无提交记录" class="chart-empty" />
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import VChart from '@/utils/echarts'
import { UserRole } from '@/stores/userStore'
import { useAppStore } from '@/stores/app'
import { useRoute } from 'vue-router'
import { useData } from '@/utils/api'
import { formatFullTime } from '@/composables/useTime'
import type { Profile } from '@/utils/dto'
import { USER_PROFILE_KEY } from '../profileContext'

const route = useRoute()
const appStore = useAppStore()
const injected = inject(USER_PROFILE_KEY, null)
const fallback = injected
  ? null
  : useData<Profile>(() =>
      typeof route.params.uid === 'string' && route.params.uid ? '/users/' + route.params.uid : '',
    )
const profile = computed(() => injected?.profile.value ?? fallback?.data.value)
const loading = computed(() => injected?.loading.value ?? fallback?.loading.value ?? false)

const roleConfig = computed<{ type: 'error' | 'info' | 'warning' | 'success'; text: string }>(() => {
  const role = profile.value?.user.role
  switch (role) {
    case UserRole.ROOT:
    case UserRole.ADMIN:
      return { type: 'error', text: 'ADMIN' }
    case UserRole.TEACHER:
      return { type: 'info', text: 'TEACHER' }
    case UserRole.TA:
      return { type: 'warning', text: 'TA' }
    case UserRole.STUDENT:
    default:
      return { type: 'success', text: 'STUDENT' }
  }
})

const achievementColumns = [
  { title: '时间', key: 'date', width: 92, className: 'award-date-col oj-mono oj-tabular' },
  { title: '内容', key: 'content', className: 'award-content-col' },
]
const achievementData = computed(
  () =>
    profile.value?.awardDetails?.map((award) => ({
      content: award.title,
      key: award.id,
      date: formatFullTime(award.awarded * 1000).split(' ')[0],
    })) || [],
)

const solvedCount = computed(() => profile.value?.solved.length || 0)
const submitCount = computed(
  () => profile.value?.distribution.reduce((sum, row) => sum + row.value, 0) || 0,
)
const passes = computed(
  () => profile.value?.distribution.find((r) => r.name === 'Accepted')?.value || 0,
)
const acRate = computed(() => Math.round((passes.value * 100) / Math.max(submitCount.value, 1)))
const duplicateRate = computed(() =>
  Math.round(((passes.value - solvedCount.value) * 100) / Math.max(passes.value, 1)),
)

const VERDICT_COLORS_LIGHT: Record<string, string> = {
  Accepted: '#18a058',
  'Wrong Answer': '#ef4444',
  'Time Limit Exceeded': '#f59e0b',
  'Memory Limit Exceeded': '#8b5cf6',
  'Runtime Error': '#f97316',
  'Compile Error': '#3b82f6',
  'Presentation Error': '#14b8a6',
}

const VERDICT_COLORS_DARK: Record<string, string> = {
  Accepted: '#34d399',
  'Wrong Answer': '#f87171',
  'Time Limit Exceeded': '#fbbf24',
  'Memory Limit Exceeded': '#a78bfa',
  'Runtime Error': '#fb923c',
  'Compile Error': '#60a5fa',
  'Presentation Error': '#2dd4bf',
}

const FALLBACK_PALETTE_LIGHT = ['#64748b', '#0ea5e9', '#ec4899', '#84cc16']
const FALLBACK_PALETTE_DARK = ['#94a3b8', '#38bdf8', '#f472b6', '#a3e635']

const pieOption = computed(() => {
  const dark = appStore.darkMode
  const colorMap = dark ? VERDICT_COLORS_DARK : VERDICT_COLORS_LIGHT
  const fallbackPalette = dark ? FALLBACK_PALETTE_DARK : FALLBACK_PALETTE_LIGHT
  const seriesData = (profile.value?.distribution || []).map((item, idx) => ({
    ...item,
    itemStyle: {
      color: colorMap[item.name] || fallbackPalette[idx % fallbackPalette.length],
    },
  }))

  return {
    tooltip: {
      trigger: 'item',
      confine: true,
      backgroundColor: dark ? '#1e2533' : '#ffffff',
      borderColor: dark ? 'rgba(255,255,255,0.12)' : '#e4e8f0',
      borderWidth: 1,
      textStyle: {
        color: dark ? '#f1f4f9' : '#1f2d3d',
        fontSize: 12,
      },
      formatter: (p: { name: string; value: number; percent: number }) =>
        `${p.name}：${p.value} 次 (${p.percent}%)`,
    },
    legend: {
      type: 'scroll',
      top: '0%',
      left: 'center',
      itemWidth: 8,
      itemHeight: 8,
      pageIconColor: dark ? '#9ba6b8' : '#526071',
      pageIconInactiveColor: dark ? '#3e4756' : '#cbd5e1',
      pageTextStyle: {
        fontSize: 10,
        color: dark ? '#9ba6b8' : '#526071',
      },
      textStyle: {
        fontSize: 11,
        color: dark ? '#b4bece' : '#526071',
      },
    },
    series: [
      {
        name: '提交分布',
        type: 'pie',
        radius: ['44%', '72%'],
        center: ['50%', '62%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 4,
          borderColor: dark ? '#161b24' : '#ffffff',
          borderWidth: 2,
        },
        label: { show: false },
        data: seriesData,
      },
    ],
  }
})
</script>

<style scoped lang="less">
.user-sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.profile-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px 0;

  .avatar {
    background: var(--oj-color-primary-soft);
    color: var(--oj-color-primary);
    font-weight: 700;
    font-size: 24px;
  }

  .names {
    margin-top: 10px;
    text-align: center;

    .username {
      font-size: 17px;
      font-weight: 600;
      color: var(--oj-text-primary);
      margin-bottom: 6px;
    }
  }
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 8px;

  .info-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13px;

    .label {
      color: var(--oj-text-tertiary);
    }

    .value {
      color: var(--oj-text-primary);
      font-weight: 500;
    }

    .value.small {
      font-size: 12px;
      color: var(--oj-text-secondary);
    }
  }
}

:deep(.mini-table .n-data-table-thead) {
  display: none;
}

:deep(.mini-table .n-data-table-td) {
  padding: 6px 8px;
  font-size: 12px;
}

:deep(.mini-table .award-date-col) {
  color: var(--oj-text-tertiary);
  white-space: nowrap;
}

:deep(.mini-table .award-content-col) {
  color: var(--oj-text-primary);
}

.compact-empty {
  padding: 12px 0;
}

.stats-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 14px;

  .stat-box {
    text-align: center;
    background: var(--oj-bg-muted);
    padding: 8px 4px;
    border-radius: var(--oj-radius-xs);

    .num {
      font-size: 14px;
      font-weight: 700;
      color: var(--oj-text-primary);
    }

    .label {
      font-size: 11px;
      color: var(--oj-text-tertiary);
      margin-top: 2px;
    }
  }
}

.chart-container {
  height: 200px;

  .pie-chart {
    height: 100%;
    width: 100%;
  }
}

.chart-empty {
  padding: 28px 0;
}
</style>
