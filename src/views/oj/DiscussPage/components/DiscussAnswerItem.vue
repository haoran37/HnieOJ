<template>
  <n-card :bordered="false" class="discuss-answer-item" content-style="padding: 20px 24px">
    <div class="answer-layout">
      <VoteControl
        :count="answer.votes"
        :direction="answer.direction"
        :busy="submitting || !canPost"
        @vote="(dir) => emit('vote', dir)"
      />
      <div class="content-column">
        <div class="answer-header">
          <router-link :to="'/user/' + answer.user">
            <n-avatar v-if="answer.avatar" round :size="24" :src="answer.avatar" />
            <n-avatar v-else round :size="24">
              {{ answer.author.slice(0, 1).toUpperCase() }}
            </n-avatar>
            {{ answer.author }}
          </router-link>
          <time class="oj-tabular">{{ date(answer.created) }}</time>
        </div>
        <div class="md-content"><v-md-preview :text="answer.body" /></div>
        <div class="answer-actions">
          <n-button
            v-if="answer.replies || (userStore.isLogin && canPost)"
            text
            size="small"
            :aria-expanded="showComments"
            @click="showComments = !showComments"
          >
            <template #icon
              ><n-icon><ChatbubbleOutline /></n-icon
            ></template>
            {{
              showComments
                ? '收起评论'
                : answer.replies
                  ? '查看 ' + answer.replies + ' 条评论'
                  : '添加评论'
            }}
          </n-button>
          <n-button
            v-if="userStore.isAdmin || userStore.userInfo.id === String(answer.user)"
            text
            size="small"
            type="error"
            @click="handleDeleteAnswer"
            >删除</n-button
          >
        </div>
        <DiscussComments
          v-if="showComments"
          :answer-id="answer.id"
          :manage="manage"
          @refresh="emit('refresh')"
        />
      </div>
    </div>
  </n-card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { date, type Post } from '@/utils/dto'
import { useUserStore } from '@/stores/userStore'
import { api, confirmAction, useAction } from '@/utils/api'
import { ChatbubbleOutline } from '@vicons/ionicons5'
import DiscussComments from './DiscussComments.vue'
import VoteControl from './VoteControl.vue'

const { run } = useAction()
const props = defineProps<{ answer: Post; manage?: number; submitting: boolean }>()
const emit = defineEmits<{ refresh: []; vote: [direction: 'up' | 'down'] }>()
const userStore = useUserStore()
const canPost = computed(
  () => userStore.isAdmin || userStore.config.discussPostingEnabled !== false,
)
const showComments = ref(false)
const handleDeleteAnswer = () =>
  confirmAction('删除回答', '确认删除这条回答吗？', () =>
    run(async () => {
      await api('/posts/' + props.answer.id, undefined, 'DELETE')
      emit('refresh')
    }),
  )
</script>

<style scoped lang="less">
.discuss-answer-item {
  border: none;
  box-shadow: none;
  border-radius: 4px;
  & + & {
    margin-top: 12px;
  }
}
.answer-layout {
  display: flex;
  gap: 16px;
}
.content-column {
  flex: 1;
  min-width: 0;
}
.answer-header,
.answer-header a,
.answer-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.answer-header {
  color: var(--oj-text-secondary);
  font-size: 13px;
  margin-bottom: 12px;
  a {
    font-weight: 600;
    color: var(--oj-text-primary);
    text-decoration: none;
    gap: 8px;
    overflow-wrap: anywhere;
  }
  a:hover {
    color: var(--oj-color-primary);
  }
}
.md-content {
  overflow-x: auto;
  :deep(.github-markdown-body) {
    padding: 0 !important;
  }
}
.answer-actions:not(:empty) {
  margin-top: 12px;
}
@media (max-width: 640px) {
  .answer-layout {
    flex-direction: column-reverse;
    gap: 8px;
  }
  .answer-header {
    gap: 6px;
    font-size: 12px;
  }
}
</style>
