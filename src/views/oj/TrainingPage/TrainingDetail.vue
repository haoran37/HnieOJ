<template>
  <div class="training-detail-container">
    <n-spin :show="loading">
      <n-card :bordered="false" class="header-card">
        <div class="header-content">
          <div class="title-section">
            <h1 class="training-title">
              <span class="tid">#{{ detail.id || trainingId }}</span>
              <span>{{ detail.title }}</span>
            </h1>
          </div>

          <div class="stats-section">
            <div class="stat-item">
              <span class="value oj-tabular">{{ detail.problemCount }}</span>
              <span class="label">题目总数</span>
            </div>
            <div class="divider" />
            <div class="stat-item">
              <span class="value oj-tabular">{{ detail.favoriteCount }}</span>
              <span class="label">收藏人数</span>
            </div>

            <div class="action-item">
              <n-tooltip trigger="hover">
                <template #trigger>
                  <n-button
                    circle
                    secondary
                    :type="detail.isFavorite ? 'warning' : 'default'"
                    :loading="favoriteLoading"
                    class="fav-btn"
                    :aria-label="detail.isFavorite ? '取消收藏' : '收藏题单'"
                    @click="handleToggleFavorite"
                  >
                    <template #icon>
                      <n-icon :component="detail.isFavorite ? StarFilled : StarOutline" />
                    </template>
                  </n-button>
                </template>
                {{ detail.isFavorite ? '取消收藏' : '收藏题单' }}
              </n-tooltip>
            </div>
          </div>
        </div>

        <div v-if="detail.locked && !detail.joined" class="join-row">
          <ActivityJoin :id="trainingId" />
        </div>
      </n-card>

      <div class="content-wrapper">
        <n-tabs
          type="line"
          :value="currentTab"
          class="nav-tabs"
          @update:value="handleTabChange"
        >
          <n-tab name="TrainingInfo" tab="题单简介" />
          <n-tab name="TrainingProblems" tab="题目列表" />
        </n-tabs>

        <div class="tab-content">
          <router-view v-slot="{ Component }">
            <component :is="Component" v-bind="childProps" />
          </router-view>
        </div>
      </div>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import ActivityJoin from '@/components/ActivityJoin.vue'
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useNotification } from 'naive-ui'
import { StarOutline, Star as StarFilled } from '@vicons/ionicons5'
import { useUserStore } from '@/stores/userStore'
import { useTrainingDetail } from '@/composables/oj/useTrainingDetail'

const route = useRoute()
const router = useRouter()
const notification = useNotification()
const userStore = useUserStore()

const {
  loading,
  favoriteLoading,
  ratingLoading,
  detail,
  problems,
  fetchTrainingDetail,
  toggleFavorite,
  submitRating,
} = useTrainingDetail()

const trainingId = computed(() => String(route.params.trainingId || ''))
const currentTab = computed(() => route.name as string)

const handleTabChange = (val: string) => {
  if (!trainingId.value || val === currentTab.value) return
  router.push({ name: val, params: { trainingId: trainingId.value } })
}

const handleToggleFavorite = async () => {
  if (!userStore.isLogin) {
    router.push('/login')
    return
  }
  try {
    const nextState = await toggleFavorite()
    if (nextState === true) {
      notification.success({ content: '收藏成功', duration: 2000 })
    } else if (nextState === false) {
      notification.info({ content: '已取消收藏', duration: 2000 })
    }
  } catch (err) {
    notification.error({ content: (err as Error).message, duration: 3000 })
  }
}

const handleRate = async (score: number) => {
  if (!userStore.isLogin) {
    router.push('/login')
    return
  }
  try {
    const res = await submitRating(score)
    if (!res) return
    notification.success({
      content: score > 0 ? `已评分 ${score} 分` : '已取消评分',
      duration: 2000,
    })
  } catch (err) {
    notification.error({ content: (err as Error).message, duration: 3000 })
  }
}

const childProps = computed(() => {
  if (currentTab.value === 'TrainingProblems') {
    return {
      detail: detail.value,
      problems: problems.value,
      loading: loading.value,
    }
  }
  return {
    detail: detail.value,
    ratingLoading: ratingLoading.value,
    onRate: handleRate,
  }
})

watch(
  trainingId,
  (tid) => {
    if (tid) void fetchTrainingDetail(tid)
  },
  { immediate: true },
)
</script>

<style scoped lang="less">
.training-detail-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.header-card {
  border: none !important;
  box-shadow: none !important;
  border-radius: 4px !important;
  margin-bottom: 10px;

  :deep(> .n-card__content) {
    padding: 20px 24px;
  }

  .header-content {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 16px;

    .title-section {
      .training-title {
        margin: 0;
        font-size: 26px;
        font-weight: 700;
        color: var(--oj-text-primary);
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 12px;

        .tid {
          font-size: 26px;
          color: var(--oj-text-secondary);
          font-weight: 500;
          font-family: monospace;
        }
      }
    }

    .stats-section {
      display: flex;
      align-items: center;
      gap: 24px;

      .stat-item {
        display: flex;
        flex-direction: column;
        align-items: flex-end;

        .value {
          font-size: 20px;
          font-weight: 700;
          color: var(--oj-text-primary);
          line-height: 1.2;
        }

        .label {
          font-size: 12px;
          color: var(--oj-text-tertiary);
        }
      }

      .divider {
        width: 1px;
        height: 24px;
        background: var(--oj-border-color);
      }

      .fav-btn {
        width: 40px;
        height: 40px;
        font-size: 20px;
      }
    }
  }

  .join-row {
    margin-top: 14px;
  }
}

.content-wrapper {
  background: var(--oj-bg-card);
  border-radius: 4px;
  min-height: 500px;
  padding: 0 20px 20px 20px;

  .nav-tabs {
    margin-bottom: 20px;

    :deep(.n-tabs-tab) {
      padding: 16px 20px;
      font-size: 15px;
    }
  }
}
</style>
