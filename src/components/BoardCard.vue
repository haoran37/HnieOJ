<template>
  <section class="board-card">
    <div class="card-header">
      <div class="title-wrapper">
        <span class="icon-slot"><slot name="icon" /></span>
        <span v-if="title" class="title-text">{{ title }}</span>
      </div>
      <div class="extra-wrapper">
        <slot name="extra" />
      </div>
    </div>

    <div class="card-content">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string
}>()
</script>

<style scoped lang="less">
.board-card {
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-md);
  overflow: hidden;
  width: 100%;
  box-shadow: var(--oj-shadow-xs);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  .card-header {
    background: var(--oj-bg-muted);
    padding: 12px 18px;
    border-bottom: 1px solid var(--oj-border-color);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;

    .title-wrapper {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      color: var(--oj-text-primary);
      font-size: 17px;
      letter-spacing: 0.01em;

      .icon-slot {
        display: inline-flex;
        align-items: center;
        color: var(--oj-color-primary);
      }
    }

    .extra-wrapper {
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }
  }

  .card-content {
    padding: 16px 18px;
    overflow-wrap: break-word;
  }
}
</style>
