<template>
  <BoardCard title="最近讨论">
    <template #icon>
      <n-icon :size="20"><ChatIcon /></n-icon>
    </template>

    <template #extra>
      <n-button
        text
        size="small"
        type="primary"
        aria-label="View all 讨论"
        @click="$router.push('/discuss')"
      >
        查看全部 →
      </n-button>
    </template>

    <div class="oj-paginated-shell">
      <div class="oj-paginated-body">
        <n-spin :show="loading">
          <div
            class="discussion-list-container"
            :style="listMinHeight ? { minHeight: `${listMinHeight}px` } : undefined"
          >
            <template v-if="displayList.length > 0">
              <DiscussionItem
                v-for="item in displayList"
                :key="item.id"
                :title="item.title"
                :username="item.username"
                :avatar="item.avatar"
                :date="item.date"
                :problem-id="item.problemId"
                :category="item.category"
                :reply-count="item.replyCount"
                :is-top="item.isTop"
                @click-card="handleDetailOpen(item)"
                @click-title="handleDetailOpen(item)"
                @click-user="item.uid && router.push('/user/' + item.uid)"
                @click-id="handleProblemJump"
                @click-category="handleCategoryFilter"
              />
            </template>
            <n-empty v-else description="暂无讨论内容" class="empty-block" />
          </div>
        </n-spin>
      </div>

      <div class="oj-pagination-footer pagination-footer">
        <n-pagination
          v-model:page="page"
          v-model:page-size="pageSize"
          :item-count="Math.max(total, 1)"
          show-size-picker
          size="small"
          :page-sizes="[10, 15, 20, 25]"
          @update:page="handlePageChange"
          @update:page-size="handleSizeChange"
        >
          <template #prefix>
            共 {{ total }} 条
          </template>
        </n-pagination>
      </div>
    </div>
  </BoardCard>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ChatboxEllipsesOutline as ChatIcon } from '@vicons/ionicons5'
import BoardCard from '@/components/BoardCard.vue'
import DiscussionItem from '@/components/DiscussionItem.vue'
import { useDiscussList } from '@/composables/oj/useDiscussList'

const router = useRouter()

const {
  loading,
  displayList,
  total,
  page,
  pageSize,
  fetchDiscussions,
  handlePageChange,
} = useDiscussList()

const listMinHeight = computed(() => (total.value > pageSize.value ? pageSize.value * 76 : 0))

const handleDetailOpen = (item: { id: number }) => {
  router.push(`/discuss/${item.id}`)
}

const handleProblemJump = (id: string | number) => {
  router.push(`/problem/${id}`)
}

const handleCategoryFilter = (cat: string) =>
  router.push({ path: '/discuss', query: { category: cat } })

const handleSizeChange = (size: number) => {
  pageSize.value = size
  page.value = 1
}

onMounted(() => {
  fetchDiscussions()
})
</script>

<style scoped lang="less">
.discussion-list-container {
  min-height: 0;
}

.empty-block {
  padding: 36px 0;
}

.pagination-footer {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--oj-border-subtle);
  justify-content: center;
}
</style>
