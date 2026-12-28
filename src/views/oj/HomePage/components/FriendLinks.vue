<template>
  <BoardCard title="友情链接" class="friend-links-card">
    <template #icon>
      <n-icon :size="20"><LinkIcon /></n-icon>
    </template>

    <div class="links-container">
      <div class="link-group">
        <div class="group-title">公开资源</div>
        <div class="link-content">
          <a href="https://github.com/haoran37/HnieOJ" target="_blank" rel="noopener" class="oj-link">
            GitHub 仓库 ↗
          </a>
        </div>
      </div>

      <div class="link-group">
        <div class="group-title">关于我们</div>
        <div class="link-content">
          <a href="https://github.com/haoran37/HnieOJ" target="_blank" rel="noopener" class="oj-link">
            HNIEOJ 项目介绍 ↗
          </a>
        </div>
      </div>
    </div>
  </BoardCard>
</template>

<script setup lang="ts">
import { LinkOutline as LinkIcon } from '@vicons/ionicons5'
import BoardCard from '@/components/BoardCard.vue'
</script>

<style scoped lang="less">
.links-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.link-group {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;

  .group-title {
    font-size: 14.5px;
    font-weight: 600;
    color: var(--oj-text-primary);
  }

  .link-content a {
    font-size: 14.5px;
    white-space: nowrap;
  }
}
</style>
