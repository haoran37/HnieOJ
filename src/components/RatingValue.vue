<template>
  <span v-if="value == null">未定级</span>
  <span v-else class="rating-value oj-tabular" :class="'tier-' + tier[0]">{{ value }} {{ tier[1] }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ value?: number | null }>()
const levels = [[2400,'宗师'],[2100,'大师'],[1900,'专家'],[1600,'精通'],[1400,'熟练'],[1200,'进阶'],[1000,'起步'],[600,'初学']] as const
const tier = computed(() => levels.find(([cut]) => cut <= (props.value ?? 0)) ?? levels[7])
</script>

<style scoped lang="less">
.rating-value { white-space: nowrap; font-weight: 600; }
.tier-600 { color: var(--oj-rating-600); }
.tier-1000 { color: var(--oj-rating-1000); }
.tier-1200 { color: var(--oj-rating-1200); }
.tier-1400 { color: var(--oj-rating-1400); }
.tier-1600 { color: var(--oj-rating-1600); }
.tier-1900 { color: var(--oj-rating-1900); }
.tier-2100 { color: var(--oj-rating-2100); }
.tier-2400 { color: var(--oj-rating-2400); }
</style>
