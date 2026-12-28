<template>
  <div class="homework-overview">
    <div v-if="detail.description && detail.description.trim()" class="paper-sheet">
      <v-md-preview :text="detail.description" />
    </div>
    <n-empty v-else description="暂无作业要求" class="empty-overview" />
  </div>
</template>

<script setup lang="ts">
import type { HomeworkDetail } from '@/composables/oj/useHomeworkDetail'
defineProps<{ detail: HomeworkDetail }>()
</script>

<style scoped lang="less">
.paper-sheet {
  max-width: 100%;

  :deep(.github-markdown-body) {
    font-size: 15.5px;
    line-height: 1.8;
    color: var(--oj-text-primary);
    background: transparent !important;
    padding: 0 !important;
  }
}

.empty-overview {
  padding: 48px 20px;
}
</style>
