<template>
  <div class="status-detail-layout">
    <n-card v-if="error" :bordered="false" class="error-card">
      <n-result
        :status="errorStatus"
        :title="
          errorStatus === '404'
            ? '提交记录不存在'
            : errorStatus === '403'
              ? '无权查看该提交记录'
              : '加载提交记录失败'
        "
        :description="error"
      >
        <template #footer>
          <n-space justify="center" :size="10">
            <n-button type="primary" size="small" @click="goBackList">
              返回状态列表
            </n-button>
            <n-button
              v-if="errorStatus === '500'"
              secondary
              size="small"
              @click="reloadCurrent"
            >
              重试
            </n-button>
          </n-space>
        </template>
      </n-result>
    </n-card>

    <n-spin v-else-if="!hasLoaded" :show="true">
      <div class="loading-placeholder" />
    </n-spin>

    <n-spin v-else-if="detail" :show="loading">
      <div class="oj-page-banner page-header" :style="{ borderLeft: `5px solid ${statusColor}` }">
        <div class="header-left">
          <n-button text size="small" class="back-btn" @click="goBackList">
            <template #icon><n-icon><ArrowBackIcon /></n-icon></template>
            返回列表
          </n-button>
          <span class="header-divider" aria-hidden="true" />
          <h1 class="oj-page-title detail-title">
            <span class="oj-mono oj-tabular">#{{ detail.id }}</span> 记录详情
          </h1>
        </div>
        <div class="status-tag">
          <n-spin v-if="detail.isPending" :size="14" class="pending-spin" />
          <span class="status-text-plain" :style="{ color: statusColor }">
            {{ detail.status }}
          </span>
        </div>
      </div>

      <n-grid :x-gap="18" :y-gap="18" cols="1 m:4" responsive="screen" item-responsive class="detail-grid">
        <n-grid-item span="1 m:3">
          <div class="flat-card main-content-wrapper">
            <n-tabs
              :key="canViewCases ? 'full' : 'code-only'"
              type="line"
              :value="currentTab"
              class="custom-tabs"
              @update:value="handleTabChange"
            >
              <n-tab name="StatusCode" tab="源代码" />
              <n-tab v-if="canViewCases" name="StatusInfo" tab="测试点信息" />
            </n-tabs>

            <div class="router-view-box">
              <router-view v-slot="{ Component }">
                <transition name="fade" mode="out-in">
                  <component :is="Component" :detail="detail" />
                </transition>
              </router-view>
            </div>
          </div>
        </n-grid-item>

        <n-grid-item span="1 m:1">
          <div class="sidebar-sticky">
            <n-card :bordered="false" size="small" class="sidebar-card">
              <div class="sidebar-block">
                <div class="label">所属题目</div>
                <div class="value problem-link-wrap">
                  <router-link :to="`/problem/${detail.problemId}`" class="oj-link">
                    <span class="oj-mono">{{ detail.problemId }}</span>
                    <span>{{ detail.problemTitle }}</span>
                  </router-link>
                </div>
              </div>

              <n-divider style="margin: 12px 0" />

              <div class="sidebar-block">
                <div class="flex-row">
                  <div class="status-summary-cell">
                    <div class="label">评测状态</div>
                    <div class="value status-value" :style="{ color: statusColor }">
                      {{ detail.status }}
                    </div>
                  </div>
                  <div class="text-right">
                    <div class="label">评测分数</div>
                    <div class="value score oj-mono oj-tabular">
                      {{ detail.score }}
                    </div>
                  </div>
                </div>
              </div>

              <n-divider style="margin: 12px 0" />

              <div class="info-list">
                <div class="info-item">
                  <span class="label">递交者</span>
                  <router-link :to="`/user/${detail.authorId}`" class="oj-link value-truncate">
                    {{ detail.authorName }}
                  </router-link>
                </div>
                <div class="info-item">
                  <span class="label">学号</span>
                  <span class="value oj-mono oj-tabular">{{ detail.author }}</span>
                </div>
                <div class="info-item">
                  <span class="label">语言</span>
                  <span class="value oj-mono">{{ detail.language }}</span>
                </div>
                <div class="info-item">
                  <span class="label">代码长度</span>
                  <span class="value oj-mono oj-tabular">{{ detail.codeLength }}</span>
                </div>
                <div class="info-item">
                  <span class="label">提交时间</span>
                  <span class="value oj-mono oj-tabular">{{ detail.submitTime }}</span>
                </div>
                <div class="info-item">
                  <span class="label">评测时间</span>
                  <span class="value oj-mono oj-tabular">{{ detail.judgeTime }}</span>
                </div>
                <div class="info-item">
                  <span class="label">最大耗时</span>
                  <span class="value oj-mono oj-tabular">{{ detail.timeUsed }}</span>
                </div>
                <div class="info-item">
                  <span class="label">峰值内存</span>
                  <span class="value oj-mono oj-tabular">{{ detail.memoryUsed }}</span>
                </div>
              </div>

              <div v-if="userStore.isStaff" class="action-area">
                <n-button
                  type="warning"
                  secondary
                  block
                  :loading="rejudging"
                  @click="handleRejudge"
                >
                  <template #icon><n-icon><RefreshIcon /></n-icon></template>
                  重测提交
                </n-button>
              </div>
            </n-card>
          </div>
        </n-grid-item>
      </n-grid>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { statusConfig } from '@/utils/statusColumns'
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMessage } from 'naive-ui'
import {
  ArrowBackOutline as ArrowBackIcon,
  RefreshOutline as RefreshIcon,
} from '@vicons/ionicons5'
import { useStatusDetail } from '@/composables/oj/useStatusDetail'
import { useUserStore } from '@/stores/userStore'

const route = useRoute()
const router = useRouter()
const message = useMessage()
const userStore = useUserStore()

const {
  loading,
  rejudging,
  hasLoaded,
  error,
  errorStatus,
  detail,
  fetchStatusDetail,
  rejudge,
} = useStatusDetail()

const canViewCases = computed(() => Boolean(detail.value?.casesVisible))
const currentTab = computed(() => (route.name === 'StatusInfo' ? 'StatusInfo' : 'StatusCode'))

const handleTabChange = (val: string) => {
  if (!detail.value?.id) return
  void router.push({ name: val, params: { id: detail.value.id } })
}

const state = computed(() => detail.value?.status || 'Pending')
const statusMeta = computed(
  () => statusConfig[state.value] ?? { color: 'var(--oj-status-pending)', label: state.value },
)
const statusColor = computed(() => statusMeta.value.color)

const handleRejudge = () => {
  if (detail.value?.id) {
    void rejudge(detail.value.id, message)
  }
}

const goBackList = () => {
  if (window.history.length > 1) {
    router.back()
  } else {
    void router.push('/status')
  }
}

const reloadCurrent = () => {
  const rid = String(route.params.id || '')
  if (rid) void loadDetail(rid)
}

const loadDetail = async (rid: string) => {
  await fetchStatusDetail(rid)
  if (!detail.value) return

  const preferInfo =
    canViewCases.value && (detail.value.testPoints.length > 0 || !detail.value.compilerOutput)

  if (route.name === 'StatusDetail' || route.path === `/status/${rid}`) {
    void router.replace({
      name: preferInfo ? 'StatusInfo' : 'StatusCode',
      params: { id: rid },
    })
  } else if (route.name === 'StatusInfo' && !canViewCases.value) {
    void router.replace({ name: 'StatusCode', params: { id: rid } })
  }
}

watch(
  () => route.params.id,
  (newId, oldId) => {
    if (!newId || newId === oldId) return
    void loadDetail(String(newId))
  },
)

onMounted(() => {
  const rid = String(route.params.id || '')
  if (rid) void loadDetail(rid)
})
</script>

<style scoped lang="less">
.status-detail-layout {
  width: 100%;
  margin: 0 auto;
  min-height: 520px;
}

.error-card {
  padding: 56px 24px;
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-md);
}

.loading-placeholder {
  min-height: 360px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
}

.page-header {
  margin-bottom: 18px;

  .header-left {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    min-width: 0;
  }

  .back-btn {
    color: var(--oj-text-secondary);
    flex-shrink: 0;

    &:hover {
      color: var(--oj-color-primary);
    }
  }

  .header-divider {
    width: 1px;
    height: 16px;
    background: var(--oj-border-strong);
    flex-shrink: 0;
  }

  .detail-title {
    font-size: 21px;
  }

  .status-tag {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .pending-spin {
    display: inline-flex;
  }

  .status-text-plain {
    font-size: 17px;
    font-weight: 700;
  }
}

.detail-grid {
  align-items: start;
}

@media (min-width: 768px) {
  .sidebar-sticky {
    position: sticky;
    top: calc(var(--header-height) + 14px);
  }
}

.main-content-wrapper {
  min-height: 460px;
  padding: 4px 22px 22px;

  .custom-tabs {
    :deep(.n-tabs-tab) {
      padding: 14px 18px;
      font-size: 14.5px;
      font-weight: 500;
    }
  }

  .router-view-box {
    margin-top: 18px;
  }
}

.sidebar-card {
  .sidebar-block {
    margin-bottom: 6px;

    .label {
      font-size: 12px;
      color: var(--oj-text-tertiary);
      margin-bottom: 4px;
    }

    .value {
      font-size: 14.5px;
      color: var(--oj-text-primary);
      font-weight: 500;
    }

    .problem-link-wrap {
      word-break: break-word;

      a {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 6px;
      }
    }

    .status-summary-cell {
      min-width: 0;
    }

    .status-value {
      font-weight: 700;
      word-break: break-word;
    }

    .score {
      font-size: 24px;
      font-weight: 700;
      color: var(--oj-text-primary);
      line-height: 1.1;
    }

    .flex-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;

      .text-right {
        text-align: right;
        flex-shrink: 0;
      }
    }
  }

  .info-list {
    display: flex;
    flex-direction: column;
    gap: 10px;

    .info-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      font-size: 13px;

      .label {
        color: var(--oj-text-tertiary);
        flex-shrink: 0;
      }

      .value {
        color: var(--oj-text-primary);
        text-align: right;
        word-break: break-word;
      }

      .value-truncate {
        max-width: 170px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: right;
      }
    }
  }

  .action-area {
    margin-top: 18px;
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
