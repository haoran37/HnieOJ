<template>
  <div class="contest-detail-container">
    <div v-if="loadError" class="flat-card error-card">
      <n-result
        :status="loadErrorStatus"
        :title="loadErrorStatus === '403' ? '无权访问该比赛' : '比赛不存在或暂未开放'"
        :description="loadError"
      >
        <template #footer>
          <n-button
            type="primary"
            size="small"
            @click="router.push(userStore.isContestLocked ? '/contest-mode' : '/contests')"
          >
            {{ userStore.isContestLocked ? '返回比赛入口' : '返回比赛列表' }}
          </n-button>
        </template>
      </n-result>
    </div>

    <n-spin v-else-if="!hasLoaded" :show="true">
      <div class="flat-card loading-placeholder" />
    </n-spin>

    <n-spin v-else :show="loading">
      <div
        class="flat-card header-card"
        :class="[`status-${statusKey}`, { 'is-compact-header': isRunning }]"
      >
        <div v-if="isRunning" class="compact-header-row">
          <div class="compact-left">
            <n-tag
              :bordered="false"
              size="small"
              :color="{
                color: 'var(--cd-soft)',
                textColor: 'var(--cd-accent)',
                borderColor: 'transparent',
              }"
              class="rule-badge compact-rule-badge"
            >
              {{ detail.type }}
            </n-tag>
            <h1 class="contest-title compact-title">{{ detail.title }}</h1>
            <n-tag
              v-if="!detail.isPublic"
              size="small"
              type="warning"
              :bordered="false"
              class="meta-badge"
            >
              草稿 · 仅管理预览
            </n-tag>
            <n-tag
              v-if="isFrozen"
              size="small"
              type="warning"
              :bordered="false"
              class="meta-badge"
            >
              封榜中
            </n-tag>
            <ActivityJoin
              v-if="!isScoreboardOnlyView"
              :id="String(route.params.contestId)"
              compact
              @changed="handleActivityChanged"
            />
          </div>

          <div class="compact-status">
            <n-icon :size="18" class="status-icon">
              <TimerIcon v-if="contestStatus === 1" />
              <CheckCircleIcon v-else />
            </n-icon>
            <span class="compact-status-text">{{ statusHeading }}</span>
            <span class="compact-countdown oj-mono oj-tabular">{{ statusSubtext }}</span>
          </div>
        </div>

        <template v-else>
          <div class="header-content">
            <div class="title-section">
              <div class="badge-row">
                <n-tag
                  :bordered="false"
                  size="small"
                  :color="{
                    color: 'var(--cd-soft)',
                    textColor: 'var(--cd-accent)',
                    borderColor: 'transparent',
                  }"
                  class="rule-badge"
                >
                  {{ detail.type }} 赛制
                </n-tag>
                <n-tag
                  v-if="hasLoaded && !detail.isPublic"
                  size="small"
                  type="warning"
                  :bordered="false"
                  class="meta-badge"
                >
                  草稿 · 仅管理预览
                </n-tag>
                <n-tag
                  v-if="hasLoaded && permissionBadgeText"
                  size="small"
                  :color="neutralBadgeColor"
                  class="meta-badge"
                >
                  {{ permissionBadgeText }}
                </n-tag>
                <n-tag
                  v-if="hasLoaded && detail.teamSize > 1"
                  size="small"
                  :color="neutralBadgeColor"
                  class="meta-badge"
                >
                  团队赛
                </n-tag>
                <n-tag
                  v-if="hasLoaded && detail.freeze > 0"
                  size="small"
                  :color="neutralBadgeColor"
                  class="meta-badge"
                >
                  {{ isFrozen ? '封榜中' : `赛前 ${detail.freeze} 分钟封榜` }}
                </n-tag>
              </div>
              <h1 class="contest-title">{{ detail.title || '加载中...' }}</h1>
              <div class="meta-info">
                <span>
                  <n-icon><PersonIcon /></n-icon>
                  主办方：{{ detail.creator || '--' }}
                </span>
                <span v-if="timeRangeText" class="oj-tabular">
                  <n-icon><CalendarIcon /></n-icon>
                  时间：<span class="oj-mono">{{ timeRangeText }}</span>
                </span>
                <span class="oj-tabular">
                  <n-icon><TimeIcon /></n-icon>
                  时长：<span class="oj-mono">{{ durationText }}</span>
                </span>
                <span v-if="hasLoaded" class="oj-tabular">
                  <n-icon><PeopleIcon /></n-icon>
                  参与：{{ detail.participants }} 人
                </span>
              </div>
            </div>

            <div class="status-section">
              <n-icon :size="32" class="status-icon">
                <TimerIcon v-if="contestStatus === 1" />
                <HourglassIcon v-else-if="contestStatus === 0" />
                <CheckCircleIcon v-else />
              </n-icon>
              <div class="time-info">
                <div class="status-text">{{ statusHeading }}</div>
                <div class="time-countdown oj-mono oj-tabular">{{ statusSubtext }}</div>
              </div>
            </div>
          </div>

          <div v-if="!isScoreboardOnlyView" class="join-row">
            <ActivityJoin :id="String(route.params.contestId)" @changed="handleActivityChanged" />
          </div>
        </template>

        <n-progress
          type="line"
          :percentage="progressPercentage"
          color="var(--cd-accent)"
          rail-color="var(--cd-soft)"
          :show-indicator="false"
          :height="3"
          border-radius="0"
          class="contest-progress-bar"
        />
      </div>

      <div class="flat-card content-wrapper">
        <n-tabs
          :key="isScoreboardOnlyView ? 'board-only' : 'full'"
          type="line"
          :value="currentTab"
          class="nav-tabs"
          size="large"
          @update:value="handleTabChange"
        >
          <n-tab v-if="!isScoreboardOnlyView" name="ContestDescription" tab="比赛说明" />
          <n-tab
            v-if="!isScoreboardOnlyView"
            name="ContestProblems"
            tab="题目列表"
            :disabled="hasLoaded && contestStatus === 0"
          />
          <n-tab name="ContestScoreboard" tab="排行榜" :disabled="hasLoaded && contestStatus === 0" />
          <template v-if="isScoreboardOnlyView && userStore.isContestLocked" #suffix>
            <n-button size="small" secondary @click="router.push('/contest-mode')">
              返回比赛入口
            </n-button>
          </template>
        </n-tabs>

        <div class="tab-content">
          <router-view v-slot="{ Component }">
            <component :is="Component" :key="contentRefreshKey" :detail="detail" />
          </router-view>
        </div>
      </div>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import ActivityJoin from '@/components/ActivityJoin.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMessage } from 'naive-ui'
import {
  TimeOutline as TimeIcon,
  PersonOutline as PersonIcon,
  PeopleOutline as PeopleIcon,
  CalendarOutline as CalendarIcon,
  TimerOutline as TimerIcon,
  HourglassOutline as HourglassIcon,
  CheckmarkCircleOutline as CheckCircleIcon,
} from '@vicons/ionicons5'
import { useContestDetail } from '@/composables/oj/useContestDetail'
import { useUserStore } from '@/stores/userStore'

const route = useRoute()
const router = useRouter()
const message = useMessage()
const userStore = useUserStore()

const {
  loading,
  loadError,
  loadErrorStatus,
  detail,
  hasLoaded,
  isFrozen,
  contestStatus,
  timeText,
  progressPercentage,
  fetchContestDetail,
} = useContestDetail()

const currentTab = computed(() => route.name as string)
const contentRefreshKey = ref(0)

const handleActivityChanged = () => {
  const cid = String(route.params.contestId || '')
  if (cid) fetchContestDetail(cid)
  contentRefreshKey.value++
}

const handleTabChange = (val: string) => {
  if (!detail.value.id) return
  router.push({ name: val, params: { contestId: detail.value.id } })
}

const neutralBadgeColor = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

const statusKey = computed(() => {
  if (!hasLoaded.value) return 'ended'
  if (contestStatus.value === 1) return 'running'
  if (contestStatus.value === 2) return 'ended'
  return 'upcoming'
})

const isRunning = computed(() => hasLoaded.value && contestStatus.value === 1)

const isScoreboardOnlyView = computed(
  () =>
    (!userStore.isLogin && hasLoaded.value && contestStatus.value >= 1) ||
    (userStore.isContestLocked && hasLoaded.value && contestStatus.value === 2),
)

const permissionBadgeText = computed(() => {
  const mode = detail.value.accessMode
  if (mode === 'password') return '口令报名'
  if (mode === 'private') return '私有白名单'
  return ''
})

const pad = (n: number) => String(n).padStart(2, '0')

const formatLongDuration = (ms: number) => {
  if (!Number.isFinite(ms) || ms < 0) return '--'
  const totalSeconds = Math.floor(ms / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const h = Math.floor((totalSeconds % 86400) / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const hms = `${pad(h)}:${pad(m)}:${pad(s)}`
  return days > 0 ? `${days}天 ${hms}` : hms
}

const formatShortDateTime = (iso: string) => {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const timeRangeText = computed(() => {
  if (!hasLoaded.value) return ''
  const start = new Date(detail.value.beginTime)
  const end = new Date(detail.value.endTime)
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return ''
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()
  if (sameDay) {
    return `${formatShortDateTime(detail.value.beginTime)} - ${pad(end.getHours())}:${pad(end.getMinutes())}`
  }
  return `${formatShortDateTime(detail.value.beginTime)} - ${pad(end.getMonth() + 1)}/${pad(end.getDate())} ${pad(end.getHours())}:${pad(end.getMinutes())}`
})

const durationText = computed(() => {
  if (!hasLoaded.value) return '--'
  const start = new Date(detail.value.beginTime).getTime()
  const end = new Date(detail.value.endTime).getTime()
  if (isNaN(start) || isNaN(end) || end <= start) return '--'
  return formatLongDuration(end - start)
})

const statusHeading = computed(() => {
  if (!hasLoaded.value) return '状态加载中'
  if (contestStatus.value === 0) return '距比赛开始'
  if (contestStatus.value === 1) return isFrozen.value ? '进行中 · 已封榜' : '距比赛结束'
  return '已结束'
})

const statusSubtext = computed(() => {
  if (!hasLoaded.value) return '--:--:--'
  if (contestStatus.value === 2) {
    const end = new Date(detail.value.endTime)
    if (isNaN(end.getTime())) return '--'
    return `${pad(end.getMonth() + 1)}/${pad(end.getDate())} ${pad(end.getHours())}:${pad(end.getMinutes())} 结束`
  }
  const stripped = timeText.value.replace(/^距(?:开始|结束)：/, '')
  return stripped || '--:--:--'
})

watch(
  () => String(route.params.contestId || ''),
  (cid) => {
    if (cid) {
      if (userStore.isContestLocked && userStore.getContestPhase() === 'ended') {
        loadError.value = ''
        detail.value.id = cid
        detail.value.isPublic = true
        if (userStore.config.contestMeta) {
          detail.value.title = userStore.config.contestMeta.title
          detail.value.type = userStore.config.contestMeta.rule || 'ACM'
          detail.value.beginTime = new Date(userStore.config.contestMeta.start * 1000).toISOString()
          detail.value.endTime = new Date(userStore.config.contestMeta.end * 1000).toISOString()
        }
        return
      }
      fetchContestDetail(cid)
    }
  },
  { immediate: true },
)

watch(
  [() => loading.value, () => hasLoaded.value, () => contestStatus.value, () => route.name, () => userStore.isLogin],
  ([isLoading, loaded, status, currentRouteName]) => {
    if (isLoading || !loaded) return
    if (userStore.isContestLocked && status === 2 && currentRouteName !== 'ContestScoreboard') {
      router.replace({ name: 'ContestMode' })
      return
    }
    if (isScoreboardOnlyView.value && currentRouteName !== 'ContestScoreboard') {
      router.replace({ name: 'ContestScoreboard', params: route.params })
      return
    }
    if (status === 0) {
      const restrictedRoutes = ['ContestProblems', 'ContestScoreboard']
      if (restrictedRoutes.includes(currentRouteName as string)) {
        router.replace({
          name: 'ContestDescription',
          params: route.params,
        })
        message.warning('比赛尚未开始，无法查看题目和榜单')
      }
    }
  },
  { immediate: true },
)
</script>

<style scoped lang="less">
.contest-detail-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.error-card {
  padding: 56px 24px;
  border-radius: var(--oj-radius-sm);
}

.loading-placeholder {
  min-height: 320px;
  border-radius: var(--oj-radius-sm);
}

.header-card {
  --cd-accent: #18a058;
  --cd-soft: rgba(24, 160, 88, 0.12);

  position: relative;
  overflow: hidden;
  padding: 20px 24px 22px;
  margin-bottom: 16px;
  border-radius: var(--oj-radius-sm);
  border-left: 5px solid var(--cd-accent);

  &.status-running {
    --cd-accent: #c98a00;
    --cd-soft: rgba(240, 160, 32, 0.15);
  }

  &.status-ended {
    --cd-accent: #6b7280;
    --cd-soft: rgba(107, 114, 128, 0.12);
  }

  &.is-compact-header {
    padding: 12px 20px 14px;
    margin-bottom: 12px;
  }

  .compact-header-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px 16px;

    .compact-left {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      min-width: 0;
      flex: 1;
    }

    .compact-rule-badge {
      font-weight: 600;
      flex-shrink: 0;
    }

    .compact-title {
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      line-height: 1.3;
      color: var(--oj-text-primary);
    }

    .compact-status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--cd-accent);
      flex-shrink: 0;
      white-space: nowrap;

      .compact-status-text {
        font-size: 12.5px;
        font-weight: 600;
      }

      .compact-countdown {
        font-size: 14px;
        font-weight: 700;
      }
    }
  }

  .header-content {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 16px;

    .title-section {
      min-width: 0;
      flex: 1;

      .badge-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-bottom: 10px;
      }

      .rule-badge {
        font-weight: 600;
      }

      .meta-badge {
        font-weight: 500;
        height: 21px;
        line-height: 21px;
        padding: 0 6px;
        --n-height: 21px;
        --n-font-size: 11.5px;
        --n-padding: 0 6px;

        :deep(.n-tag__content) {
          display: inline-flex;
          align-items: center;
          line-height: 1;
        }
      }

      .contest-title {
        margin: 0 0 10px;
        font-size: 22px;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: var(--oj-text-primary);
        line-height: 1.3;
      }

      .meta-info {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 18px;
        color: var(--oj-text-secondary);
        font-size: 13px;

        > span {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
      }
    }

    .status-section {
      display: flex;
      align-items: center;
      gap: 12px;
      text-align: right;
      color: var(--cd-accent);
      flex-shrink: 0;

      .time-info {
        display: flex;
        flex-direction: column;

        .status-text {
          font-size: 12.5px;
          font-weight: 600;
          opacity: 0.9;
        }

        .time-countdown {
          font-size: 20px;
          font-weight: 700;
          line-height: 1.25;
        }
      }
    }
  }

  .join-row {
    margin-top: 14px;

    &:empty {
      display: none;
      margin-top: 0;
    }
  }

  .contest-progress-bar {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
  }
}

html[data-theme='dark'] {
  .header-card {
    --cd-accent: #34d399;
    --cd-soft: rgba(52, 211, 153, 0.14);

    &.status-running {
      --cd-accent: #fbbf24;
      --cd-soft: rgba(251, 191, 36, 0.16);
    }

    &.status-ended {
      --cd-accent: #94a3b8;
      --cd-soft: rgba(148, 163, 184, 0.14);
    }
  }
}

.content-wrapper {
  min-height: 460px;
  border-radius: 4px;
  padding: 0 20px 20px 20px;

  .nav-tabs {
    margin-bottom: 18px;

    :deep(.n-tabs-tab) {
      padding: 14px 20px;
      font-size: 15px;
      font-weight: 500;
    }
  }
}
</style>
