<template>
  <div class="contest-description">
    <n-card
      v-if="announcements?.length"
      title="比赛公告"
      size="small"
      :bordered="false"
      class="announcement-card"
    >
      <div class="announcement-items">
        <div v-for="item in announcements" :key="item.id" class="announcement-item">
          <div v-if="item.created" class="announcement-time oj-mono oj-tabular">
            {{ formatFullTime(item.created * 1000) }}
          </div>
          <v-md-preview :text="item.body" />
        </div>
      </div>
    </n-card>
    <n-card :bordered="false" class="desc-card">
      <v-md-preview :text="detail.description || '> 暂无比赛说明'" />
    </n-card>
  </div>
</template>

<script setup lang="ts">
import type { ContestDetail } from '@/composables/oj/useContestDetail'
import { formatFullTime } from '@/composables/useTime'
import { useData } from '@/utils/api'

const props = defineProps<{
  detail: ContestDetail
}>()

const { data: announcements } = useData<{ id: number; body: string; created?: number }[]>(() =>
  props.detail.canReadAnnouncements ? '/activities/' + props.detail.id + '/announcements' : '',
)
</script>

<style scoped lang="less">
.contest-description {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.announcement-card {
  background: var(--oj-bg-muted);
  border: none !important;
  box-shadow: none !important;
  border-radius: 4px !important;

  :deep(> .n-card__content) {
    padding: 14px 20px;
  }

  :deep(.github-markdown-body) {
    padding: 0 !important;
  }
}

.announcement-items {
  display: flex;
  flex-direction: column;
}

.announcement-item {
  padding: 10px 0;
  border-bottom: 1px solid var(--oj-border-subtle);

  &:first-child {
    padding-top: 0;
  }

  &:last-child {
    border-bottom: none;
    padding-bottom: 0;
  }

  .announcement-time {
    font-size: 12px;
    color: var(--oj-text-tertiary);
    margin-bottom: 6px;
  }
}

.desc-card {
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
</style>
