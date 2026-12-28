<template>
  <div class="homework-detail-container">
    <div v-if="loadError" class="flat-card error-card">
      <n-result
        :status="loadErrorStatus"
        :title="loadErrorStatus === '403' ? '无权访问该作业' : '作业不存在或暂未开放'"
        :description="loadError"
      >
        <template #footer>
          <n-button type="primary" size="small" @click="router.push('/homework')">
            返回作业列表
          </n-button>
        </template>
      </n-result>
    </div>

    <n-spin v-else-if="!hasLoaded" :show="true">
      <div class="flat-card loading-placeholder" />
    </n-spin>

    <n-spin v-else :show="loading">
      <div class="flat-card course-header-card" :class="`status-${statusKey}`">
        <div class="header-main-content">
          <div class="card-left">
            <div class="badge-row">
              <n-tag
                :bordered="false"
                size="small"
                :color="{
                  color: 'var(--hd-soft)',
                  textColor: 'var(--hd-accent)',
                  borderColor: 'transparent',
                }"
                class="rule-badge"
              >
                {{ detail.rule || 'OI' }} 作业
              </n-tag>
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
                v-if="detail.courseName && detail.courseName !== 'HNIEOJ'"
                size="small"
                :color="NEUTRAL_TAG_COLOR"
                class="meta-badge"
              >
                {{ detail.courseName }}
              </n-tag>
            </div>

            <h1 class="homework-title">
              <n-icon class="book-icon"><BookIcon /></n-icon>
              <span>{{ detail.title }}</span>
            </h1>

            <div class="meta-info">
              <span class="meta-item">
                <span class="label">开始时间：</span>
                <span class="value oj-mono oj-tabular">{{ formatTime(detail.beginTime) }}</span>
              </span>
              <span class="meta-divider" aria-hidden="true" />
              <span class="meta-item">
                <span class="label">截止时间：</span>
                <span class="value oj-mono oj-tabular">
                  {{ detail.hasDeadline ? formatTime(detail.deadline) : '不限' }}
                </span>
              </span>
              <span class="meta-divider" aria-hidden="true" />
              <span class="meta-item status-inline">
                <template v-if="detail.stats">
                  <span class="status-text">{{ statusHeading }}</span>
                  <span v-if="statusSubtext" class="countdown-text oj-mono oj-tabular">
                    {{ statusSubtext }}
                  </span>
                </template>
                <span v-else class="status-text">{{ statusPlainText }}</span>
              </span>
            </div>
          </div>

          <div v-if="detail.stats" class="card-right-stats">
            <div class="stat-box">
              <div class="stat-num oj-mono oj-tabular">
                {{ detail.stats.submittedCount }}<span class="slash">/</span
                >{{ detail.stats.studentCount }}
              </div>
              <div class="stat-label">提交人数</div>
            </div>
            <div class="stat-divider" />
            <div class="stat-box">
              <div class="stat-num highlight oj-mono oj-tabular">
                {{ detail.stats.averageScore }}
              </div>
              <div class="stat-label">平均分</div>
            </div>
          </div>

          <div v-else class="status-section">
            <n-icon :size="30" class="status-icon">
              <TimerIcon v-if="contestStatus === 1" />
              <HourglassIcon v-else-if="contestStatus === 0" />
              <CheckCircleIcon v-else />
            </n-icon>
            <div class="time-info">
              <div class="status-text">{{ statusHeading }}</div>
              <div class="time-countdown oj-mono oj-tabular">
                {{ statusSubtext || '已截止' }}
              </div>
            </div>
          </div>
        </div>

        <n-progress
          type="line"
          :percentage="progressPercentage"
          :show-indicator="false"
          :height="3"
          border-radius="0"
          color="var(--hd-accent)"
          rail-color="var(--hd-soft)"
          class="homework-progress-bar"
        />
      </div>

      <div v-if="hasLoaded && detail.locked" class="join-bar-wrap">
        <ActivityJoin
          :id="String(route.params.homeworkId)"
          @changed="handleActivityChanged"
        />
      </div>

      <div class="flat-card main-card">
        <div class="nav-container">
          <n-tabs
            type="line"
            :value="currentTab"
            class="course-tabs"
            size="large"
            @update:value="handleTabChange"
          >
            <n-tab name="HomeworkOverview" tab="作业要求" />
            <n-tab name="HomeworkProblems" tab="题目列表" />
            <n-tab name="HomeworkRankings" tab="成绩单 & 排名" />
          </n-tabs>
        </div>

        <div class="content-body">
          <router-view v-slot="{ Component }">
            <transition name="fade" mode="out-in">
              <component :is="Component" :key="contentRefreshKey" :detail="detail" />
            </transition>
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
import { NTag, NProgress } from 'naive-ui'
import {
  BookOutline as BookIcon,
  TimerOutline as TimerIcon,
  HourglassOutline as HourglassIcon,
  CheckmarkCircleOutline as CheckCircleIcon,
} from '@vicons/ionicons5'
import { useHomeworkDetail } from '@/composables/oj/useHomeworkDetail'
import { formatTime, useStatusTime } from '@/composables/useTime'
import { NEUTRAL_TAG_COLOR } from '@/utils/problemColumns'

const route = useRoute()
const router = useRouter()
const contentRefreshKey = ref(0)

const { loading, hasLoaded, loadError, loadErrorStatus, detail, fetchHomeworkDetail } =
  useHomeworkDetail()

const { contestStatus, timeText, now } = useStatusTime(
  () => detail.value.beginTime,
  () => detail.value.deadline,
)

const currentTab = computed(() => route.name as string)

const handleTabChange = (val: string) => {
  router.push({ name: val, params: { homeworkId: route.params.homeworkId } })
}

const handleActivityChanged = () => {
  const hid = String(route.params.homeworkId || '')
  if (hid) fetchHomeworkDetail(hid)
  contentRefreshKey.value++
}

const statusKey = computed(() => {
  if (contestStatus.value === 1) return 'running'
  if (contestStatus.value === 2) return 'ended'
  return 'upcoming'
})

const statusHeading = computed(() => {
  if (contestStatus.value === 0) return '距开始'
  if (contestStatus.value === 1) return detail.value.hasDeadline ? '距截止' : '进行中'
  return '已截止'
})

const statusPlainText = computed(() => {
  if (contestStatus.value === 0) return '未开始'
  if (contestStatus.value === 1) return '进行中'
  return '已截止'
})

const statusSubtext = computed(() => {
  if (contestStatus.value === 2) return ''
  if (contestStatus.value === 1 && !detail.value.hasDeadline) return ''
  const raw = timeText.value || ''
  return raw.replace(/^(距开始|距结束|倒计时)[:：\s]*/, '').trim()
})

const progressPercentage = computed(() => {
  if (!detail.value.beginTime) return 0
  if (!detail.value.hasDeadline) return contestStatus.value === 0 ? 0 : 100
  if (!detail.value.deadline) return 0

  const currentTime = now.value.getTime()
  const start = new Date(detail.value.beginTime).getTime()
  const end = new Date(detail.value.deadline).getTime()
  const total = end - start

  if (total <= 0) return 100
  const elapsed = currentTime - start
  if (elapsed < 0) return 0
  if (elapsed > total) return 100
  return (elapsed / total) * 100
})

watch(
  () => String(route.params.homeworkId || ''),
  (hid) => {
    if (hid) fetchHomeworkDetail(hid)
  },
  { immediate: true },
)
</script>

<style scoped lang="less">
.homework-detail-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.error-card {
  padding: 56px 24px;
  border-radius: var(--oj-radius-sm);
}

.loading-placeholder {
  min-height: 320px;
  border-radius: var(--oj-radius-sm);
}

.course-header-card {
  --hd-accent: #18a058;
  --hd-soft: rgba(24, 160, 88, 0.12);

  border-left: 5px solid var(--hd-accent);
  position: relative;
  overflow: hidden;
  border-radius: var(--oj-radius-sm);
  margin-bottom: 16px;

  &.status-running {
    --hd-accent: #c98a00;
    --hd-soft: rgba(240, 160, 32, 0.15);
  }

  &.status-ended {
    --hd-accent: #6b7280;
    --hd-soft: rgba(107, 114, 128, 0.12);
  }

  .header-main-content {
    padding: 20px 24px 22px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 16px;
  }

  .homework-progress-bar {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
  }

  .card-left {
    min-width: 0;
    flex: 1;

    .badge-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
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

    .homework-title {
      margin: 0 0 10px;
      font-size: 22px;
      font-weight: 600;
      letter-spacing: -0.02em;
      color: var(--oj-text-primary);
      display: flex;
      align-items: center;
      gap: 10px;
      line-height: 1.3;

      .book-icon {
        color: var(--hd-accent);
        flex-shrink: 0;
      }
    }

    .meta-info {
      font-size: 13px;
      color: var(--oj-text-secondary);
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px 10px;

      .meta-item {
        display: inline-flex;
        align-items: center;
      }

      .meta-divider {
        width: 1px;
        height: 12px;
        background: var(--oj-border-strong);
      }

      .label {
        color: var(--oj-text-tertiary);
      }

      .status-inline {
        gap: 6px;
        color: var(--hd-accent);
        font-weight: 600;
      }

      .countdown-text {
        font-weight: 700;
      }
    }
  }

  .card-right-stats {
    display: flex;
    gap: 20px;
    align-items: center;
    background: var(--oj-bg-muted);
    padding: 12px 20px;
    border-radius: var(--oj-radius-sm);
    flex-shrink: 0;

    .stat-box {
      text-align: center;

      .stat-num {
        font-size: 22px;
        font-weight: 700;
        color: var(--oj-text-primary);

        .slash {
          font-size: 13px;
          color: var(--oj-text-tertiary);
          margin: 0 2px;
        }

        &.highlight {
          color: var(--hd-accent);
        }
      }

      .stat-label {
        font-size: 12px;
        color: var(--oj-text-tertiary);
      }
    }

    .stat-divider {
      width: 1px;
      height: 28px;
      background: var(--oj-border-color);
    }
  }

  .status-section {
    display: flex;
    align-items: center;
    gap: 10px;
    text-align: right;
    color: var(--hd-accent);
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
        font-size: 18px;
        font-weight: 700;
        line-height: 1.25;
      }
    }
  }
}

.join-bar-wrap {
  margin-bottom: 14px;

  &:empty {
    display: none;
    margin-bottom: 0;
  }
}

.main-card {
  padding: 0 20px 20px 20px;
  min-height: 440px;
  border-radius: var(--oj-radius-sm);

  .nav-container {
    margin-bottom: 18px;

    :deep(.n-tabs-tab) {
      padding: 14px 18px;
      font-size: 15px;
      font-weight: 500;
    }
  }
}

html[data-theme='dark'] {
  .course-header-card {
    --hd-accent: #34d399;
    --hd-soft: rgba(52, 211, 153, 0.14);

    &.status-running {
      --hd-accent: #fbbf24;
      --hd-soft: rgba(251, 191, 36, 0.16);
    }

    &.status-ended {
      --hd-accent: #94a3b8;
      --hd-soft: rgba(148, 163, 184, 0.14);
    }
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
