<template>
  <div class="comments-section">
    <n-divider style="margin: 12px 0 8px; opacity: 0.7" />

    <n-alert v-if="error" type="error">
      {{ error }}
      <n-button text @click="reload">重试</n-button>
    </n-alert>

    <n-spin :show="loading">
      <div v-if="comments.length > 0" class="comment-list">
        <div v-for="comment in comments" :key="comment.id" class="comment-row">
          <div class="comment-main">
            <span class="comment-content">{{ comment.body }}</span>
            <span class="comment-meta">
              —
              <span class="comment-user">{{ comment.author }}</span>
              <span class="comment-time oj-tabular">{{ date(comment.created) }}</span>
            </span>
          </div>

          <div class="comment-actions">
            <n-button
              v-if="userStore.isLogin && canPost"
              text
              size="tiny"
              class="action-icon like"
              :aria-pressed="comment.direction === 1"
              :disabled="busy"
              :title="comment.direction === 1 ? '取消点赞' : '点赞'"
              @click="handleLike(comment.id)"
            >
              <template #icon
                ><n-icon><ThumbsUp /></n-icon
              ></template>
              <span v-if="comment.votes > 0" class="count">{{ comment.votes }}</span>
            </n-button>

            <n-button
              v-if="userStore.isLogin && canPost"
              text
              size="tiny"
              class="action-icon reply"
              title="回复"
              @click="replyTo(comment.author)"
            >
              <template #icon
                ><n-icon><ReplyIcon /></n-icon
              ></template>
            </n-button>

            <n-button
              v-if="userStore.isAdmin || userStore.userInfo.id === String(comment.user)"
              text
              size="tiny"
              class="action-icon delete"
              title="删除"
              @click="handleDelete(comment.id)"
            >
              <template #icon
                ><n-icon><TrashBin /></n-icon
              ></template>
            </n-button>
          </div>
        </div>
      </div>
    </n-spin>

    <n-pagination
      v-if="data?.total"
      size="small"
      :page-slot="5"
      v-model:page="page"
      :item-count="data?.total || 0"
      :page-size="size"
    />

    <div v-if="userStore.isLogin && canPost" class="comment-editor-box">
      <n-input
        ref="inputRef"
        v-model:value="inputValue"
        type="textarea"
        placeholder="使用评论询问更多细节..."
        :autosize="{ minRows: 2, maxRows: 4 }"
        size="small"
      />
      <div class="editor-actions">
        <n-button
          type="primary"
          size="tiny"
          :loading="busy"
          :disabled="!inputValue.trim()"
          @click="handleSubmit"
        >
          提交评论
        </n-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, nextTick } from 'vue'
import { date } from '@/utils/dto'
import type { PostPage } from '@/composables/oj/useDiscussDetail'
import { useUserStore } from '@/stores/userStore'
import {
  ThumbsUpOutline as ThumbsUp,
  TrashOutline as TrashBin,
  ChatboxOutline as ReplyIcon,
} from '@vicons/ionicons5'
import { api, confirmAction, useAction, useData, query } from '@/utils/api'

const { busy, run } = useAction()
const props = defineProps<{ answerId: number; manage?: number }>()
const emit = defineEmits<{ refresh: [] }>()
const userStore = useUserStore()
const canPost = computed(
  () => userStore.isAdmin || userStore.config.discussPostingEnabled !== false,
)
const page = ref(1)
const size = 20
const { data, loading, error, reload } = useData<PostPage>(
  () =>
    '/posts' +
    query({
      parent: props.answerId,
      manage: props.manage,
      paged: 1,
      page: page.value,
      size,
    }),
  undefined,
  { keepPrevious: true },
)
const comments = computed(() => data.value?.rows ?? [])
const inputValue = ref('')
const inputRef = ref<{ focus: () => void }>()

function replyTo(username: string) {
  inputValue.value = '@' + username + ' ' + inputValue.value
  void nextTick(() => inputRef.value?.focus())
}

const handleSubmit = () =>
  run(async () => {
    const body = inputValue.value
    if (!body.trim()) return
    await api('/posts', { parent: props.answerId, body })
    if (inputValue.value === body) inputValue.value = ''
    const last = Math.ceil(((data.value?.total ?? 0) + 1) / size)
    if (page.value === last) await reload()
    else page.value = last
    emit('refresh')
  })

const handleLike = (id: number) =>
  run(async () => {
    await api('/posts/' + id + '/vote', { direction: 1 })
    await reload()
  })

const handleDelete = (id: number) =>
  confirmAction('删除评论', '确认删除这条评论吗？', () =>
    run(async () => {
      await api('/posts/' + id, undefined, 'DELETE')
      const last = Math.max(1, Math.ceil(((data.value?.total ?? 1) - 1) / size))
      if (page.value <= last) await reload()
      else page.value = last
      emit('refresh')
    }),
  )
</script>

<style scoped lang="less">
.comments-section {
  padding: 0 2px;
}

.comment-row {
  padding: 8px 0;
  border-bottom: 1px solid var(--oj-border-subtle);
  font-size: 13px;
  line-height: 1.5;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;

  &:last-child {
    border-bottom: none;
  }

  .comment-main {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;

    .comment-content {
      color: var(--oj-text-primary);
      margin-right: 6px;
    }

    .comment-meta {
      color: var(--oj-text-tertiary);
      font-size: 12px;
      overflow-wrap: anywhere;

      .comment-user {
        color: var(--oj-color-primary);
        margin-right: 4px;
        font-weight: 500;
      }
    }
  }

  .comment-actions {
    display: flex;
    gap: 8px;
    opacity: 0.85;
    transition: opacity 0.18s ease;
    flex-shrink: 0;

    .action-icon {
      color: var(--oj-text-tertiary);

      &[aria-pressed='true'],
      &:hover {
        color: var(--oj-color-primary);
      }

      &.delete:hover {
        color: var(--oj-color-danger);
      }

      .count {
        margin-left: 2px;
        font-size: 12px;
      }
    }
  }

  &:hover .comment-actions {
    opacity: 1;
  }
}

.comment-editor-box {
  margin-top: 12px;
  background: var(--oj-bg-muted);
  padding: 12px;
  border-radius: var(--oj-radius-sm);

  .editor-actions {
    margin-top: 8px;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
}
@media (max-width: 640px) {
  .comment-row {
    flex-direction: column;
  }
  .comment-row .comment-actions {
    align-self: flex-end;
    opacity: 1;
    gap: 16px;
  }
}
</style>
