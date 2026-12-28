<template>
  <div class="contests-page-container">
    <div class="filter-header" role="tablist" aria-label="比赛分类">
      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'INTERNAL'"
        class="filter-card internal"
        :class="{ active: activeTab === 'INTERNAL' }"
        @click="selectTab('INTERNAL')"
      >
        <div class="icon-box"><n-icon :component="SchoolIcon" /></div>
        <div class="text-box">
          <div class="title">校内比赛</div>
          <div class="desc">Official Contest</div>
        </div>
      </button>

      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'EXTERNAL'"
        class="filter-card external"
        :class="{ active: activeTab === 'EXTERNAL' }"
        @click="selectTab('EXTERNAL')"
      >
        <div class="icon-box"><n-icon :component="PlanetIcon" /></div>
        <div class="text-box">
          <div class="title">校外比赛</div>
          <div class="desc">External OJ</div>
        </div>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected="false"
        class="filter-card user"
        disabled
      >
        <div class="icon-box"><n-icon :component="PersonIcon" /></div>
        <div class="text-box">
          <div class="title">自主创建赛</div>
          <div class="desc">暂未开放</div>
        </div>
      </button>
    </div>

    <div class="list-wrapper oj-paginated-shell">
      <n-spin :show="loading">
        <div
          class="contest-grid oj-paginated-body"
          :style="gridMinHeight ? { minHeight: `${gridMinHeight}px` } : undefined"
        >
          <template v-if="contestList.length > 0">
            <ContestItem
              v-for="contest in contestList"
              :key="contest.id"
              :title="contest.title"
              :tags="contest.tags"
              :source="contest.source"
              :begin-time="contest.beginTime"
              :end-time="contest.endTime"
              :activity-id="contest.id"
              :followed="contest.favorite"
              :participant-count="contest.participantCount"
              :external="/^https?:\/\//i.test(contest.link)"
              :compact="false"
              @click="handleItemClick(contest.id, contest.link)"
            />
          </template>
          <div v-else-if="!loading" class="empty-surface flat-card">
            <n-empty description="暂无相关比赛" />
          </div>
        </div>
      </n-spin>

      <div class="pagination-footer oj-pagination-footer">
        <n-pagination
          v-model:page="page"
          :page-count="Math.max(1, Math.ceil(total / pageSize))"
          @update:page="handlePageChange"
        >
          <template #prefix>
            <span class="pagination-prefix">共 {{ total }} 场</span>
          </template>
        </n-pagination>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  SchoolOutline as SchoolIcon,
  PlanetOutline as PlanetIcon,
  PersonOutline as PersonIcon,
} from '@vicons/ionicons5'
import ContestItem from '@/components/ContestItem.vue'
import { useContests, type ContestScope } from '@/composables/oj/useContests'

const VALID_SCOPES: ContestScope[] = ['INTERNAL', 'EXTERNAL']

const route = useRoute()
const router = useRouter()

const parseScope = (raw: unknown): ContestScope => {
  const val = typeof raw === 'string' ? raw.toUpperCase() : ''
  return VALID_SCOPES.includes(val as ContestScope) ? (val as ContestScope) : 'INTERNAL'
}

const initialScope = parseScope(route.query.scope)

const {
  loading,
  activeTab,
  page,
  pageSize,
  total,
  contestList,
  fetchContests,
  handleTabChange,
  handlePageChange,
} = useContests(initialScope)

// Lock container height ONLY when multiple pages exist (total > pageSize)
const gridMinHeight = computed(() =>
  total.value > pageSize.value ? pageSize.value * 124 + (pageSize.value - 1) * 12 : 0,
)

const selectTab = (tab: ContestScope) => {
  if (activeTab.value === tab && page.value === 1) return
  router.replace({
    query: {
      ...route.query,
      scope: tab === 'INTERNAL' ? undefined : tab,
    },
  })
}

watch(
  () => parseScope(route.query.scope),
  (nextScope, prevScope) => {
    if (prevScope === undefined) {
      activeTab.value = nextScope
      fetchContests()
      return
    }
    if (nextScope !== activeTab.value) {
      handleTabChange(nextScope)
    }
  },
  { immediate: true },
)

const handleItemClick = (id: string, link: string) => {
  if (/^https?:\/\//i.test(link)) return window.open(link, '_blank', 'noopener,noreferrer')
  router.push(`/contest/${id}`)
}
</script>

<style scoped lang="less">
.contests-page-container {
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.filter-header {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;

  @media (max-width: 720px) {
    grid-template-columns: 1fr;
  }

  .filter-card {
    position: relative;
    overflow: hidden;
    height: 80px;
    background: var(--oj-bg-card);
    border-radius: var(--oj-radius-md);
    padding: 14px 16px;
    display: flex;
    align-items: center;
    gap: 14px;
    cursor: pointer;
    text-align: left;
    font: inherit;
    border: 1px solid var(--oj-border-color);
    box-shadow: var(--oj-shadow-xs);
    transition: border-color 0.22s ease, box-shadow 0.22s ease, background-color 0.22s ease;

    .icon-box {
      position: relative;
      z-index: 2;
      width: 44px;
      height: 44px;
      border-radius: var(--oj-radius-md);
      background: var(--oj-bg-muted);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      color: var(--oj-text-secondary);
      flex-shrink: 0;
      transition: color 0.25s ease, background-color 0.25s ease;
    }

    .text-box {
      position: relative;
      z-index: 2;
      min-width: 0;

      .title {
        font-size: 15px;
        font-weight: 600;
        color: var(--oj-text-primary);
        transition: color 0.25s ease;
      }

      .desc {
        font-size: 12px;
        color: var(--oj-text-secondary);
        opacity: 0.78;
        margin-top: 2px;
        transition: color 0.25s ease, opacity 0.25s ease;
      }
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.6;
      filter: grayscale(1);
    }

    &:hover:not(.active):enabled {
      border-color: var(--oj-border-strong);
      box-shadow: var(--oj-shadow-sm);
    }

    &:focus-visible {
      outline: 2px solid var(--oj-color-primary);
      outline-offset: 2px;
    }

    &.internal {
      --card-accent: #3b6cf5;
      --card-accent-soft: rgba(59, 108, 245, 0.14);
    }

    &.external {
      --card-accent: #d9820b;
      --card-accent-soft: rgba(245, 158, 11, 0.16);
    }

    &.user {
      --card-accent: #7c3aed;
      --card-accent-soft: rgba(139, 92, 246, 0.16);
    }

    &.active {
      border-color: var(--card-accent);
      box-shadow: 0 0 0 1px var(--card-accent), var(--oj-shadow-xs);

      .icon-box {
        background: var(--card-accent-soft);
        color: var(--card-accent);
      }

      .text-box .title {
        color: var(--card-accent);
      }

      .text-box .desc {
        opacity: 0.9;
      }
    }
  }
}

html[data-theme='dark'] {
  .filter-header .filter-card {
    &.internal {
      --card-accent: #6b93ff;
      --card-accent-soft: rgba(107, 147, 255, 0.2);
    }

    &.external {
      --card-accent: #fbbf24;
      --card-accent-soft: rgba(251, 191, 36, 0.18);
    }

    &.user {
      --card-accent: #a78bfa;
      --card-accent-soft: rgba(167, 139, 250, 0.2);
    }
  }
}

.list-wrapper {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .contest-grid {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .empty-surface {
    padding: 56px 20px;
  }

  .pagination-footer {
    justify-content: center;
    padding-top: 4px;
    padding-bottom: 16px;
  }

  .pagination-prefix {
    font-size: 13px;
    color: var(--oj-text-secondary);
    margin-right: 4px;
  }
}
</style>
