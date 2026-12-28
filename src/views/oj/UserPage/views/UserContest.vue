<template>
  <div class="user-list-page">
    <n-alert v-if="error" type="error" style="margin-bottom: 14px">
      {{ error }}
      <n-button text @click="reload">重试</n-button>
    </n-alert>

    <n-spin :show="loading">
      <div class="section">
        <div class="list-header">
          <h3>参加的比赛</h3>
          <span class="section-count oj-mono oj-tabular">{{ joinedContests.length }}</span>
        </div>
        <div v-if="joinedContests.length" class="list-content">
          <ContestItem
            v-for="c in joinedContests"
            :key="c.id"
            v-bind="c"
            @click="handleItemClick(c.id)"
          />
        </div>
        <n-empty v-else-if="!loading && !error" size="small" description="暂无参加的比赛" />
      </div>

      <template v-if="isOwner">
        <n-divider />

        <div class="section">
          <div class="list-header">
            <h3>关注的比赛</h3>
            <span class="section-count oj-mono oj-tabular">{{ followedContests.length }}</span>
          </div>
          <div v-if="followedContests.length" class="list-content">
            <ContestItem
              v-for="c in followedContests"
              :key="c.id"
              v-bind="c"
              @click="handleItemClick(c.id)"
            />
          </div>
          <n-empty v-else-if="!loading && !error" size="small" description="暂无关注的比赛" />
        </div>
      </template>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useData } from '@/utils/api'
import type { Activity } from '@/utils/dto'
import { useUserStore } from '@/stores/userStore'
import ContestItem from '@/components/ContestItem.vue'
import { USER_PROFILE_KEY } from '../profileContext'

const router = useRouter()
const route = useRoute()
const session = useUserStore()
const profileCtx = inject(USER_PROFILE_KEY, null)

const isOwner = computed(
  () => profileCtx?.isOwner.value ?? (Boolean(session.isLogin) && String(route.params.uid) === session.userInfo.id),
)

const { data: rows, loading, error, reload } = useData<Activity[]>(() =>
  typeof route.params.uid === 'string' && route.params.uid
    ? '/activities?size=200&kind=contest&user=' + route.params.uid
    : '',
)

const activities = computed(
  () =>
    rows.value?.map((a) => ({
      ...a,
      id: String(a.id),
      source: a.source || a.author,
      beginTime: new Date(a.start * 1000).toISOString(),
      endTime: new Date(a.end * 1000).toISOString(),
      participantCount: a.participants,
      count: a.participants,
      showFollow: false,
    })) || [],
)
const joinedContests = computed(() => activities.value.filter((a) => !isOwner.value || a.joined))
const followedContests = computed(() => activities.value.filter((a) => isOwner.value && a.favorite))
const handleItemClick = (id: string) => {
  router.push(`/contest/${id}`)
}
</script>

<style scoped lang="less">
.user-list-page {
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
  padding: 20px 22px;
  border-radius: var(--oj-radius-md);
  box-shadow: var(--oj-shadow-xs);
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  border-left: 3px solid var(--oj-color-warning);
  padding-left: 10px;

  h3 {
    margin: 0;
    font-size: 15.5px;
    font-weight: 600;
    color: var(--oj-text-primary);
  }

  .section-count {
    font-size: 12px;
    color: var(--oj-text-tertiary);
  }
}

.list-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
