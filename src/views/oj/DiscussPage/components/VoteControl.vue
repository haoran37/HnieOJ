<template>
  <div class="votes oj-tabular">
    <n-button
      text
      :aria-label="up"
      :title="up"
      :aria-pressed="direction === 1"
      :disabled="disabled"
      @click="$emit('vote', 'up')"
    >
      <n-icon :size="26"><CaretUpOutline /></n-icon>
    </n-button>
    <strong>{{ count }}</strong>
    <n-button
      text
      :aria-label="down"
      :title="down"
      :aria-pressed="direction === -1"
      :disabled="disabled"
      @click="$emit('vote', 'down')"
    >
      <n-icon :size="26"><CaretDownOutline /></n-icon>
    </n-button>
  </div>
</template>

<script setup lang="ts">
import { CaretUpOutline, CaretDownOutline } from '@vicons/ionicons5'
import { computed } from 'vue'
import { useUserStore } from '@/stores/userStore'

const props = defineProps<{ count: number; direction: number; busy: boolean }>()
defineEmits<{ vote: [direction: 'up' | 'down'] }>()
const user = useUserStore()
const disabled = computed(() => !user.isLogin || props.busy)
const up = computed(() =>
  !user.isLogin ? '登录后投票' : props.direction === 1 ? '取消赞同' : '赞同',
)
const down = computed(() =>
  !user.isLogin ? '登录后投票' : props.direction === -1 ? '取消反对' : '反对',
)
</script>

<style scoped lang="less">
.votes {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 32px;
  font-size: 17px;
  .n-button {
    color: var(--oj-text-tertiary);
  }
  .n-button[aria-pressed='true'],
  .n-button:not(:disabled):hover {
    color: var(--oj-color-primary);
  }
}
@media (max-width: 640px) {
  .votes {
    flex-direction: row;
    gap: 6px;
    font-size: 15px;
  }
}
</style>
