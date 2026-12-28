<template>
  <article class="discussion-item" @click="$emit('click-card')">
    <div class="avatar-box">
      <n-avatar v-if="avatar" round :size="38" :src="avatar" />
      <n-avatar v-else round :size="38">
        {{ username.slice(0, 1).toUpperCase() }}
      </n-avatar>
    </div>

    <div class="content-box">
      <div class="title" @click.stop="$emit('click-title')">
        <n-tag v-if="isTop" type="error" size="small" :bordered="false" class="top-tag">
          置顶
        </n-tag>
        <n-ellipsis
          class="title-ellipsis"
          :line-clamp="1"
          :tooltip="{ placement: 'top-start', scrollable: true }"
        >
          {{ title }}
        </n-ellipsis>
      </div>

      <div class="meta">
        <span class="username" @click.stop="$emit('click-user', username)">
          {{ username }}
        </span>
        <span class="sep">·</span>
        <span class="date oj-tabular">发布于 {{ date }}</span>
      </div>
    </div>

    <div class="right-info-column">
      <div class="tags-row">
        <n-button
          v-if="problemId"
          text
          type="primary"
          class="link-btn oj-mono"
          @click.stop="$emit('click-id', problemId)"
        >
          {{ problemId }}
        </n-button>

        <span v-if="problemId" class="divider" aria-hidden="true" />

        <n-tag
          :type="category === 'Site' ? 'info' : 'warning'"
          size="small"
          :bordered="false"
          class="category-tag"
          @click.stop="$emit('click-category', category)"
        >
          {{ category === 'Site' ? '站内事务' : '题目讨论' }}
        </n-tag>
      </div>

      <div class="reply-row oj-tabular">
        <n-icon class="icon" :size="15"><ChatbubblesIcon /></n-icon>
        <span>{{ replyCount }}</span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { ChatbubblesOutline as ChatbubblesIcon } from '@vicons/ionicons5'
import { NTag, NAvatar, NEllipsis, NButton, NIcon } from 'naive-ui'

defineProps<{
  title: string
  username: string
  avatar?: string
  date: string
  problemId?: string | null
  category: 'Site' | 'Problem'
  replyCount: number
  isTop?: boolean
}>()

defineEmits(['click-card', 'click-title', 'click-user', 'click-id', 'click-category'])
</script>

<style scoped lang="less">
.discussion-item {
  display: flex;
  align-items: center;
  padding: 13px 16px;
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  margin-bottom: 10px;
  background-color: var(--oj-bg-card);
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;

  &:last-child {
    margin-bottom: 0;
  }

  &:hover {
    border-color: var(--oj-color-primary-border);
    background-color: var(--oj-bg-hover);
    box-shadow: var(--oj-shadow-xs);

    .title {
      color: var(--oj-color-primary);
    }
  }
}

.avatar-box {
  margin-right: 14px;
  flex-shrink: 0;
}

.content-box {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.title {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--oj-text-primary);
  font-weight: 600;
  width: fit-content;
  max-width: 100%;
  transition: color 0.18s ease;

  .top-tag {
    flex-shrink: 0;
    font-size: 11px;
  }
}

.title-ellipsis {
  display: block;
  width: 100%;
  overflow: hidden;
  font-size: 15.5px;
  font-weight: 600;
  line-height: 1.45;
}

.meta {
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--oj-text-tertiary);

  .username {
    color: var(--oj-text-secondary);
    font-weight: 600;
    cursor: pointer;

    &:hover {
      color: var(--oj-color-primary);
      text-decoration: underline;
    }
  }

  .sep {
    opacity: 0.6;
  }
}

.right-info-column {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 6px;
  margin-left: 16px;
  flex-shrink: 0;

  .tags-row {
    display: flex;
    align-items: center;

    .link-btn {
      font-size: 14px;
      font-weight: 400;
      line-height: 1;
      min-width: 3.4em;
      justify-content: flex-end;
      transition: font-weight 0.12s ease, color 0.15s ease;

      &:hover {
        font-weight: 700;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    }

    .divider {
      display: inline-block;
      width: 1px;
      height: 13px;
      margin: 0 9px;
      background-color: var(--oj-border-strong);
      flex-shrink: 0;
    }

    .category-tag {
      cursor: pointer;
      font-weight: 600;
    }
  }

  .reply-row {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    color: var(--oj-text-tertiary);
  }
}
</style>
