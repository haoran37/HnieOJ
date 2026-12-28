<template>
  <div class="training-info-view">
    <n-grid :x-gap="24" :y-gap="20" cols="1 m:4" responsive="screen" item-responsive>
      <n-grid-item span="1 m:3">
        <n-card :bordered="false" class="intro-card">
          <v-md-preview :text="detail.description || '> 暂无简介'" />
        </n-card>
      </n-grid-item>

      <n-grid-item span="1 m:1">
        <n-card title="题单信息" size="small" :bordered="false" class="info-sidebar">
          <n-space vertical size="large">
            <div class="info-row">
              <span class="label">题单编号</span>
              <span class="value mono">{{ detail.id }}</span>
            </div>

            <div class="info-row">
              <span class="label">创建者</span>
              <span class="value creator">{{ detail.creator }}</span>
            </div>

            <div class="info-row">
              <span class="label">题单类型</span>
              <n-tag :type="detail.type === 'OFFICIAL' ? 'primary' : 'info'" size="small">
                {{ detail.type === 'OFFICIAL' ? '官方精选' : '用户分享' }}
              </n-tag>
            </div>

            <div class="info-row rating-row">
              <span class="label">题单评分</span>
              <n-tooltip trigger="hover">
                <template #trigger>
                  <span class="rate-trigger">
                    <n-rate
                      :value="starValue"
                      :readonly="!canRate || ratingLoading"
                      :clearable="canRate && detail.myRating > 0"
                      allow-half
                      size="small"
                      @update:value="handleRateUpdate"
                    />
                  </span>
                </template>
                {{ ratingTooltip }}
              </n-tooltip>
            </div>

            <div class="info-row vertical">
              <div class="progress-label">
                <span class="label">我的进度</span>
                <span class="value oj-tabular">{{ detail.userProgress }}%</span>
              </div>
              <n-progress
                type="line"
                :percentage="detail.userProgress"
                :color="detail.userProgress === 100 ? 'var(--oj-color-success)' : 'var(--oj-color-primary)'"
                :show-indicator="false"
                :height="8"
                :border-radius="4"
              />
            </div>
          </n-space>
        </n-card>
      </n-grid-item>
    </n-grid>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useUserStore } from '@/stores/userStore'
import type { TrainingDetail } from '@/composables/oj/useTrainingDetail'

const props = defineProps<{
  detail: TrainingDetail
  ratingLoading?: boolean
}>()

const emit = defineEmits<{
  (e: 'rate', score: number): void
}>()

const userStore = useUserStore()

const canRate = computed(() => userStore.isLogin && (!props.detail.locked || props.detail.joined))
const starValue = computed(() => Math.round((props.detail.rating || 0) * 2) / 2)

const ratingTooltip = computed(() => {
  const summary =
    props.detail.ratingCount > 0
      ? `${props.detail.rating.toFixed(1)} 分（${props.detail.ratingCount} 人评分）`
      : '暂无评分'
  if (!userStore.isLogin) return `${summary}，登录后可评分`
  if (!canRate.value) return `${summary}，加入题单后可评分`
  if (props.detail.myRating > 0) return `${summary}，我的评分：${props.detail.myRating} 分（点击修改或取消）`
  return `${summary}，点击星星评分`
})

const handleRateUpdate = (value: number | null) => {
  emit('rate', value ?? 0)
}
</script>

<style scoped lang="less">
.intro-card {
  border: none !important;
  box-shadow: none !important;
  border-radius: 4px !important;
  min-height: 400px;

  :deep(> .n-card__content) {
    padding: 20px 24px;
  }

  :deep(.github-markdown-body) {
    padding: 0 !important;
  }
}

.info-sidebar {
  background: var(--oj-bg-muted);
  border: none !important;
  box-shadow: none !important;
  border-radius: 8px !important;

  .info-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 14px;

    &.vertical {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      width: 100%;
    }

    &.rating-row {
      flex-direction: row;
      flex-wrap: nowrap;
      align-items: center;

      .label {
        min-width: 70px;
        flex-shrink: 0;
        color: var(--oj-text-secondary);
      }

      .rate-trigger {
        display: inline-flex;
        align-items: center;
      }
    }

    .label {
      color: var(--oj-text-secondary);
    }

    .value {
      color: var(--oj-text-primary);
      font-weight: 500;
    }

    .mono {
      font-family: monospace;
    }

    .creator {
      color: var(--oj-color-primary);
    }

    .progress-label {
      display: flex;
      justify-content: space-between;
      width: 100%;
    }
  }
}
</style>
