<template>
  <div class="user-list-page">
    <div class="list-header">
      <h3>发布的讨论</h3>
      <span class="section-count oj-mono oj-tabular">{{ discussions.length }}</span>
    </div>

    <n-alert v-if="error" type="error" style="margin-bottom: 14px">
      {{ error }}
      <n-button text @click="reload">重试</n-button>
    </n-alert>

    <n-spin :show="loading">
      <div v-if="discussions.length" class="list-content">
        <DiscussionItem
          v-for="item in discussions"
          :key="item.id"
          :title="item.title"
          :username="item.username"
          :avatar="item.avatar"
          :date="item.date"
          :problem-id="item.problemId"
          :category="item.category"
          :reply-count="item.replyCount"
          :is-top="item.isTop"
          @click-card="handleDetail(item.id)"
          @click-title="handleDetail(item.id)"
          @click-user="handleUser()"
          @click-id="handleProblem(item.problemId)"
          @click-category="handleCategoryFilter(item.category)"
        />
      </div>
      <n-empty v-else-if="!loading && !error" description="暂无发布的讨论" class="empty-block" />
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useData } from '@/utils/api'
import { date, type Post } from '@/utils/dto'
import DiscussionItem from '@/components/DiscussionItem.vue'

interface DiscussItem {
  id: string
  title: string
  username: string
  avatar?: string
  date: string
  problemId: string
  category: 'Problem' | 'Site'
  replyCount: number
  isTop: boolean
}

const router = useRouter()
const route = useRoute()

const { data, loading, error, reload } = useData<Post[]>(() =>
  typeof route.params.uid === 'string' && route.params.uid
    ? '/posts?kind=discuss&size=200&user=' + route.params.uid
    : '',
)

const discussions = computed<DiscussItem[]>(
  () =>
    data.value?.map((p) => ({
      id: String(p.id),
      title: p.title,
      username: p.author,
      avatar: p.avatar,
      date: date(p.created),
      problemId: p.problem,
      category: p.problem ? 'Problem' : 'Site',
      replyCount: p.replies,
      isTop: p.pinned,
    })) || [],
)

const handleDetail = (id: string) => {
  router.push(`/discuss/${id}`)
}

const handleUser = () => router.push('/user/' + route.params.uid)

const handleProblem = (pid: string) => {
  router.push(`/problem/${pid}`)
}

const handleCategoryFilter = (category: 'Site' | 'Problem') =>
  router.push({ path: '/discuss', query: { category } })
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
  border-left: 3px solid var(--oj-color-primary);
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
  gap: 0;
}

.empty-block {
  padding: 36px 0;
}
</style>
