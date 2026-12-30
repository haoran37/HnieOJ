<template>
  <div class="user-home">
    <n-card title="练习活力" :bordered="false" size="small" class="chart-card">
      <div class="chart-box heatmap">
        <v-chart :option="heatmapOption" autoresize />
      </div>
    </n-card>

    <n-grid :x-gap="16" :y-gap="16" cols="1 m:2" responsive="screen">
      <n-grid-item>
        <n-card title="评分趋势" :bordered="false" size="small" class="chart-card">
          <template #header-extra>
            <span class="rank-info">
              当前评分：<RatingValue v-if="profile && !profile.legacy" :value="profile.rating" /><span v-else>{{ profile?.rating ?? "—" }}</span>
            </span>
          </template>
          <n-text v-if="profile?.release" depth="3">题族 {{ profile.families }} · 练习 {{ profile.families ? profile.practice : '—' }} · 暂扣 {{ profile.hold }} · 有效比赛 {{ profile.contests }} 场 · 已确认 {{ profile.confirmed ?? '—' }} · 峰值 {{ profile.peak ?? '—' }}</n-text>
          <div v-if="ratingPoints.length" class="chart-box">
            <v-chart :option="ratingOption" autoresize />
          </div>
          <n-empty v-else description="暂无评分记录" size="small" class="chart-empty" />
        </n-card>
      </n-grid-item>

      <n-grid-item>
        <n-card title="贡献趋势" :bordered="false" size="small" class="chart-card">
          <template #header-extra>
            <span class="rank-info">
              当前贡献：<strong class="oj-mono oj-tabular success">{{ profile?.contribution || 0 }}</strong>
            </span>
          </template>
          <n-text v-if="profile?.release" depth="3">本月 {{ profile.monthContribution }} · 获赞 {{ profile.likes }} · 旧制净票 {{ profile.legacyVotes }}</n-text>
          <div v-if="contributionPoints.length" class="chart-box">
            <v-chart :option="contributionOption" autoresize />
          </div>
          <n-empty v-else description="暂无贡献记录" size="small" class="chart-empty" />
        </n-card>
      </n-grid-item>
    </n-grid>

    <n-card title="已通过的题目" :bordered="false" size="small" class="chart-card">
      <template #header-extra>
        <span class="count-label oj-mono oj-tabular">{{ solved.length }} 题</span>
      </template>
      <div v-if="solved.length" class="problem-tags">
        <n-tag
          v-for="pid in solved"
          :key="pid"
          type="success"
          :bordered="false"
          size="small"
          class="p-tag oj-mono"
          @click="$router.push(`/problem/${pid}`)"
        >
          {{ pid }}
        </n-tag>
      </div>
      <n-empty v-else description="暂未通过任何题目" size="small" />
    </n-card>

    <n-card title="尝试过的题目" :bordered="false" size="small" class="chart-card">
      <template #header-extra>
        <span class="count-label oj-mono oj-tabular">{{ wrong.length }} 题</span>
      </template>
      <div v-if="wrong.length" class="problem-tags">
        <n-tag
          v-for="pid in wrong"
          :key="pid"
          type="warning"
          :bordered="false"
          size="small"
          class="p-tag oj-mono"
          @click="$router.push(`/problem/${pid}`)"
        >
          {{ pid }}
        </n-tag>
      </div>
      <n-empty v-else description="暂无未通过记录" size="small" />
    </n-card>
  </div>
</template>

<script setup lang="ts">
import RatingValue from '@/components/RatingValue.vue'
import { computed, inject } from 'vue'
import VChart from '@/utils/echarts'
import * as echarts from 'echarts/core'
import { useRoute } from 'vue-router'
import { useData } from '@/utils/api'
import { useAppStore } from '@/stores/app'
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

const year = String(new Date().getFullYear())
const naturalSortIds = (list: string[]) =>
  [...list].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
const solved = computed(() => naturalSortIds(profile.value?.solved || []))
const wrong = computed(() => naturalSortIds(profile.value?.wrong || []))
const ratingPoints = computed(() => profile.value?.points || [])
const contributionPoints = computed(() => profile.value?.votes || [])

const getTooltipBase = (dark: boolean) => ({
  confine: true,
  backgroundColor: dark ? '#1e2533' : '#ffffff',
  borderColor: dark ? 'rgba(255,255,255,0.12)' : '#e4e8f0',
  borderWidth: 1,
  textStyle: {
    color: dark ? '#f1f4f9' : '#1f2d3d',
    fontSize: 12,
  },
})

const heatmapOption = computed(() => {
  const dark = appStore.darkMode
  const emptyCell = dark ? '#1e2533' : '#ebedf0'
  const cardBg = dark ? '#161b24' : '#ffffff'
  const axisColor = dark ? '#94a3b8' : '#64748b'

  return {
    tooltip: {
      ...getTooltipBase(dark),
      position: 'top',
      formatter(params: { value: [string, number] }) {
        return `${params.value[0]}：${params.value[1]} 次通过`
      },
    },
    visualMap: {
      min: 0,
      max: 10,
      type: 'piecewise',
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      itemWidth: 10,
      itemHeight: 10,
      textStyle: { fontSize: 10, color: axisColor },
      pieces: [
        { min: 8, label: '多', color: dark ? '#34d399' : '#15803d' },
        { min: 5, max: 7, color: dark ? '#10b981' : '#22c55e' },
        { min: 3, max: 4, color: dark ? '#059669' : '#4ade80' },
        { min: 1, max: 2, color: dark ? '#065f46' : '#bbf7d0' },
        { value: 0, label: '少', color: emptyCell },
      ],
    },
    calendar: {
      top: 24,
      left: 34,
      right: 12,
      bottom: 38,
      cellSize: ['auto', 13],
      range: year,
      itemStyle: {
        color: emptyCell,
        borderWidth: 2,
        borderColor: cardBg,
        borderRadius: 2,
      },
      splitLine: { show: false },
      yearLabel: { show: false },
      dayLabel: {
        nameMap: ['Sun', '', 'Tue', '', 'Thu', '', 'Sat'],
        color: axisColor,
        fontSize: 10,
      },
      monthLabel: { color: axisColor, fontSize: 10 },
    },
    series: {
      type: 'heatmap',
      coordinateSystem: 'calendar',
      data: Object.entries(profile.value?.history || {}),
    },
  }
})

const ratingOption = computed(() => {
  const dark = appStore.darkMode
  const axisLabelColor = dark ? '#94a3b8' : '#64748b'
  const lineColor = dark ? '#5b84ff' : '#3b6cf5'
  const list = ratingPoints.value

  return {
    tooltip: {
      ...getTooltipBase(dark),
      trigger: 'axis',
      axisPointer: {
        lineStyle: {
          color: dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)',
        },
      },
    },
    grid: { top: '12%', left: '2%', right: '4%', bottom: '6%', containLabel: true },
    xAxis: {
      type: 'category',
      data: list.map((p) => p.day + ' ' + (p.reason || '')),
      axisLabel: { color: axisLabelColor, fontSize: 10 },
      axisLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.1)' : '#e6e9ef' } },
    },
    yAxis: {
      type: 'value',
      min: 0,
      minInterval: 1,
      scale: true,
      axisLabel: { color: axisLabelColor, fontSize: 10 },
      splitLine: { lineStyle: { type: 'dashed', color: dark ? 'rgba(255,255,255,0.08)' : '#edf0f5' } },
    },
    series: [
      {
        name: '评分',
        data: list.map((p) => p.points),
        type: 'line',
        smooth: true,
        showSymbol: list.length <= 24,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { color: lineColor, width: 2 },
        itemStyle: {
          color: lineColor,
          borderWidth: 2,
          borderColor: dark ? '#161b24' : '#ffffff',
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: dark ? 'rgba(91, 132, 255, 0.30)' : 'rgba(59, 108, 245, 0.22)' },
            { offset: 1, color: dark ? 'rgba(91, 132, 255, 0.02)' : 'rgba(59, 108, 245, 0.01)' },
          ]),
        },
      },
    ],
  }
})

const contributionOption = computed(() => {
  const dark = appStore.darkMode
  const axisLabelColor = dark ? '#94a3b8' : '#64748b'
  const lineColor = dark ? '#34d399' : '#10b981'
  const list = contributionPoints.value

  return {
    tooltip: {
      ...getTooltipBase(dark),
      trigger: 'axis',
      axisPointer: {
        lineStyle: {
          color: dark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.35)',
        },
      },
    },
    grid: { top: '12%', left: '2%', right: '4%', bottom: '6%', containLabel: true },
    xAxis: {
      type: 'category',
      data: list.map((p) => p.day),
      axisLabel: { color: axisLabelColor, fontSize: 10 },
      axisLine: { lineStyle: { color: dark ? 'rgba(255,255,255,0.1)' : '#e6e9ef' } },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: axisLabelColor, fontSize: 10 },
      splitLine: { lineStyle: { type: 'dashed', color: dark ? 'rgba(255,255,255,0.08)' : '#edf0f5' } },
    },
    series: [
      {
        name: '贡献',
        data: list.map((p) => p.points),
        type: 'line',
        smooth: true,
        showSymbol: list.length <= 24,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { color: lineColor, width: 2 },
        itemStyle: {
          color: lineColor,
          borderWidth: 2,
          borderColor: dark ? '#161b24' : '#ffffff',
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: dark ? 'rgba(52, 211, 153, 0.28)' : 'rgba(16, 185, 129, 0.20)' },
            { offset: 1, color: dark ? 'rgba(52, 211, 153, 0.02)' : 'rgba(16, 185, 129, 0.01)' },
          ]),
        },
      },
    ],
  }
})
</script>

<style scoped lang="less">
.user-home {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chart-box {
  height: 220px;
  width: 100%;

  &.heatmap {
    height: 180px;
  }
}

.chart-empty {
  height: 220px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.problem-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  .p-tag {
    cursor: pointer;
    font-weight: 600;
    transition: opacity 0.16s ease;

    &:hover {
      opacity: 0.8;
    }
  }
}

.count-label {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.rank-info {
  font-size: 12px;
  color: var(--oj-text-secondary);

  strong {
    margin-left: 2px;
    font-size: 13px;

    &.primary {
      color: var(--oj-color-primary);
    }

    &.success {
      color: var(--oj-color-success);
    }
  }
}
</style>
