<template>
  <div
    class="contest-item"
    :class="[{ 'is-compact': compact }, `status-${statusKey}`]"
    @click="handleClick"
  >
    <div class="header-section">
      <div class="title-row">
        <div class="title-wrapper">
          <n-tag
            :bordered="false"
            size="small"
            :type="statusConfig.type"
            :color="statusTagColor"
            class="status-badge"
          >
            {{ statusConfig.text }}
          </n-tag>
          <h3 class="title">
            <n-ellipsis :line-clamp="compact ? 1 : 2" :tooltip="false">
              {{ title }}
            </n-ellipsis>
            <n-icon
              v-if="external"
              :component="OpenIcon"
              :size="compact ? 14 : 15"
              class="external-icon"
              title="外部链接比赛"
            />
          </h3>
        </div>

        <div v-if="!compact" class="time-display desktop-time oj-mono oj-tabular">
          <n-icon :component="TimeIcon" />
          <span class="time-text">{{ displayTimeText }}</span>
        </div>
      </div>

      <div v-if="compact" class="time-display mobile-time oj-mono oj-tabular">
        <n-icon :component="TimeIcon" />
        <span class="time-text">{{ displayTimeText }}</span>
      </div>
    </div>

    <div v-if="visibleTags.length > 0" class="tags-section">
      <div class="tags-list">
        <n-tag
          v-for="tag in visibleTags"
          :key="tag"
          size="small"
          :color="NEUTRAL_TAG_COLOR"
          class="contest-tag-chip"
        >
          {{ tag }}
        </n-tag>
        <n-tooltip v-if="hiddenTags.length > 0" trigger="hover">
          <template #trigger>
            <n-tag
              size="small"
              :color="NEUTRAL_TAG_COLOR"
              class="contest-tag-chip contest-tag-more"
            >
              +{{ hiddenTags.length }}
            </n-tag>
          </template>
          {{ hiddenTags.join(' / ') }}
        </n-tooltip>
      </div>
    </div>

    <div class="footer-section">
      <div class="source-info">
        <span class="label">{{ sourceLabel }}</span>
        <span class="source-text">
          <n-ellipsis>{{ source }}</n-ellipsis>
        </span>
      </div>

      <div class="meta-actions">
        <div v-if="showParticipants" class="participant-info oj-tabular">
          <n-icon :component="PeopleIcon" :size="17" />
          <span>{{ participantCount }}</span>
        </div>
        <span v-else-if="metaText" class="meta-text oj-tabular">{{ metaText }}</span>

        <n-tooltip v-if="showFollow" trigger="hover">
          <template #trigger>
            <button
              class="star-btn"
              type="button"
              :aria-label="isFollowed ? '取消关注比赛' : '关注比赛'"
              @click.stop="handleToggleFollow"
            >
              <n-icon
                :size="18"
                :component="isFollowed ? StarFilled : StarOutline"
                :color="isFollowed ? '#f0a020' : 'var(--oj-text-tertiary)'"
              />
            </button>
          </template>
          {{ isFollowed ? '点击取消关注' : '关注后可在个人主页查看' }}
        </n-tooltip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  TimeOutline as TimeIcon,
  PeopleOutline as PeopleIcon,
  StarOutline,
  Star as StarFilled,
  OpenOutline as OpenIcon,
} from '@vicons/ionicons5'
import { api, useAction, message } from '@/utils/api'
import { useStatusTime } from '@/composables/useTime'
import { useUserStore } from '@/stores/userStore'

const RULE_PRIORITY = new Map<string, number>([
  ['ACM', 0],
  ['OI', 1],
  ['IOI', 2],
  ['ICPC', 3],
  ['个人赛', 10],
  ['团队赛', 11],
])

const NEUTRAL_TAG_COLOR = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

const tagVisualWidth = (tag: string): number => {
  let width = 0
  for (const ch of tag) {
    width += ch.charCodeAt(0) > 127 ? 2 : 1
  }
  return width
}

const formatEndedRange = (beginIso: string, endIso: string): string => {
  const start = new Date(beginIso)
  const end = new Date(endIso)
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return '已结束'
  const pad = (n: number) => String(n).padStart(2, '0')
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()
  if (sameDay) {
    return `${start.getFullYear()}/${pad(start.getMonth() + 1)}/${pad(start.getDate())} ${pad(start.getHours())}:${pad(start.getMinutes())} - ${pad(end.getHours())}:${pad(end.getMinutes())}`
  }
  return `${pad(start.getMonth() + 1)}/${pad(start.getDate())} ${pad(start.getHours())}:${pad(start.getMinutes())} - ${pad(end.getMonth() + 1)}/${pad(end.getDate())} ${pad(end.getHours())}:${pad(end.getMinutes())}`
}

const props = withDefaults(
  defineProps<{
    activityId?: string
    followed?: boolean
    title: string
    tags: string[]
    source: string
    beginTime: string
    endTime: string
    participantCount: number
    compact?: boolean
    showFollow?: boolean
    external?: boolean
    showParticipants?: boolean
    metaText?: string
    endedLabel?: string
    sourceLabel?: string
  }>(),
  {
    compact: false,
    showFollow: true,
    external: false,
    showParticipants: true,
    metaText: '',
    endedLabel: '已结束',
    sourceLabel: '来源：',
  },
)

const emit = defineEmits<{
  (event: 'click'): void
}>()
const { run } = useAction()
const userStore = useUserStore()

const handleClick = () => {
  emit('click')
}

const isFollowed = ref(!!props.followed)
watch(
  () => props.followed,
  (val) => {
    isFollowed.value = !!val
  },
)

function handleToggleFollow() {
  if (!userStore.isLogin || !props.activityId) return message.warning('请先登录')
  run(async () => {
    await api('/activities/' + props.activityId + '/favorite', { favorite: !isFollowed.value })
    isFollowed.value = !isFollowed.value
    message.success(isFollowed.value ? '已关注' : '已取消关注')
  })
}

const { contestStatus, timeText } = useStatusTime(
  () => props.beginTime,
  () => props.endTime,
)

const statusKey = computed(() => {
  if (contestStatus.value === 1) return 'running'
  if (contestStatus.value === 2) return 'ended'
  return 'upcoming'
})

const statusConfig = computed<{ text: string; type: 'success' | 'warning' | 'default' }>(() => {
  if (contestStatus.value === 1) return { text: '进行中', type: 'warning' }
  if (contestStatus.value === 2) return { text: props.endedLabel, type: 'default' }
  return { text: '未开始', type: 'success' }
})

const statusTagColor = computed(() => {
  if (contestStatus.value !== 2) return undefined
  return {
    color: 'var(--contest-badge-bg)',
    textColor: 'var(--contest-badge-text)',
    borderColor: 'transparent',
  }
})

const displayTimeText = computed(() => {
  if (contestStatus.value === 2) {
    return formatEndedRange(props.beginTime, props.endTime)
  }
  return timeText.value
})

const sortedTags = computed(() => {
  const seen = new Set<string>()
  const unique: string[] = []
  for (const raw of props.tags || []) {
    const trimmed = raw?.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(trimmed)
  }
  return unique.sort((a, b) => {
    const pa = RULE_PRIORITY.get(a.toUpperCase()) ?? RULE_PRIORITY.get(a) ?? 100
    const pb = RULE_PRIORITY.get(b.toUpperCase()) ?? RULE_PRIORITY.get(b) ?? 100
    if (pa !== pb) return pa - pb
    const widthDiff = tagVisualWidth(a) - tagVisualWidth(b)
    if (widthDiff !== 0) return widthDiff
    return a.localeCompare(b, 'zh-CN', { numeric: true })
  })
})

const maxVisibleTags = computed(() => (props.compact ? 3 : 6))
const visibleTags = computed(() => sortedTags.value.slice(0, maxVisibleTags.value))
const hiddenTags = computed(() => sortedTags.value.slice(maxVisibleTags.value))
</script>

<style scoped lang="less">
.contest-item {
  --contest-header-bg: rgba(24, 160, 88, 0.08);
  --contest-accent: #18a058;
  --contest-border: rgba(24, 160, 88, 0.36);
  --contest-desc: #15803d;
  --contest-badge-bg: rgba(24, 160, 88, 0.14);
  --contest-badge-text: #15803d;

  background: var(--oj-bg-card);
  border: 1px solid var(--contest-border);
  border-left: 3px solid var(--contest-accent);
  border-radius: var(--oj-radius-md);
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
  cursor: pointer;
  overflow: hidden;
  display: flex;
  flex-direction: column;

  &.status-running {
    --contest-header-bg: rgba(240, 160, 32, 0.1);
    --contest-accent: #c98a00;
    --contest-border: rgba(213, 154, 0, 0.42);
    --contest-desc: #b47800;
    --contest-badge-bg: rgba(240, 160, 32, 0.18);
    --contest-badge-text: #b47800;
  }

  &.status-ended {
    --contest-header-bg: rgba(148, 163, 184, 0.12);
    --contest-accent: #6b7280;
    --contest-border: rgba(107, 114, 128, 0.30);
    --contest-desc: #7c8594;
    --contest-badge-bg: rgba(107, 114, 128, 0.14);
    --contest-badge-text: #6b7280;
  }

  &:hover {
    box-shadow: var(--oj-shadow-sm);
    border-color: var(--contest-accent);
  }

  .header-section {
    padding: 10px 16px;
    background-color: var(--contest-header-bg);
    color: var(--contest-accent);
    border-bottom: 1px solid var(--oj-border-subtle);

    .title-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }

    .title-wrapper {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 1;
      min-width: 0;

      .status-badge {
        flex-shrink: 0;
        font-weight: 700;
        height: 24px;
        line-height: 24px;
        padding: 0 8px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        --n-height: 24px;
        --n-font-size: 12.5px;

        :deep(.n-tag__content) {
          display: inline-flex;
          align-items: center;
          line-height: 1;
        }
      }

      .title {
        margin: 0;
        font-size: 17px;
        font-weight: 700;
        line-height: 25px;
        color: var(--contest-accent);
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;

        .external-icon {
          flex-shrink: 0;
          opacity: 0.72;
        }
      }
    }

    .time-display {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;
      color: var(--contest-desc);

      &.desktop-time {
        margin-left: auto;
        flex-shrink: 0;
        min-height: 25px;
      }

      &.mobile-time {
        margin-top: 6px;
        font-size: 12px;
        opacity: 0.92;
      }
    }
  }

  .tags-section {
    padding: 8px 16px 4px;

    .tags-list {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 5px;
    }

    .contest-tag-chip {
      font-weight: 400;
      height: 20px;
      line-height: 20px;
      padding: 0 6px;
      --n-height: 20px;
      --n-font-size: 11.5px;
      --n-padding: 0 6px;

      :deep(.n-tag__content) {
        display: inline-flex;
        align-items: center;
        line-height: 1;
      }
    }

    .contest-tag-more {
      cursor: default;
    }
  }

  .footer-section {
    padding: 4px 16px 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;

    .source-info {
      font-size: 13px;
      color: var(--oj-text-tertiary);
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      flex: 1;

      .label {
        white-space: nowrap;
        flex-shrink: 0;
      }

      .source-text {
        color: var(--oj-color-info);
        font-weight: 500;
        min-width: 0;
        flex: 1;
      }
    }

    .meta-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;

      .participant-info {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 14px;
        color: var(--contest-desc);
        white-space: nowrap;
      }

      .meta-text {
        font-size: 12.5px;
        font-weight: 500;
        color: var(--contest-desc);
        white-space: nowrap;
      }

      .star-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 4px;
        border: 0;
        background: transparent;
        border-radius: 50%;
        transition: background-color 0.2s;
        cursor: pointer;

        &:focus-visible {
          outline: 2px solid var(--oj-color-primary);
          outline-offset: 2px;
        }

        &:hover {
          background-color: var(--oj-bg-hover);
        }
      }
    }
  }
}

.contest-item.is-compact {
  border: 1px solid var(--contest-border);

  .header-section {
    padding: 10px 12px;

    .title-row {
      width: 100%;
    }

    .title-wrapper .title {
      font-size: 18px;
      line-height: 24px;
    }
  }

  .tags-section {
    padding: 8px 12px 4px;
  }

  .footer-section {
    padding: 4px 12px 10px;
  }
}

html[data-theme='dark'] {
  .contest-item {
    --contest-header-bg: rgba(52, 211, 153, 0.11);
    --contest-accent: #34d399;
    --contest-border: rgba(52, 211, 153, 0.34);
    --contest-desc: #6ee7b7;

    &.status-running {
      --contest-header-bg: rgba(251, 191, 36, 0.12);
      --contest-accent: #fbbf24;
      --contest-border: rgba(251, 191, 36, 0.36);
      --contest-desc: #fcd34d;
    }

    &.status-ended {
      --contest-header-bg: rgba(148, 163, 184, 0.09);
      --contest-accent: #94a3b8;
      --contest-border: rgba(148, 163, 184, 0.24);
      --contest-desc: #7d8da1;
      --contest-badge-bg: rgba(148, 163, 184, 0.16);
      --contest-badge-text: #94a3b8;
    }
  }
}
</style>
