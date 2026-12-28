<template>
  <div class="oj-pagination-footer">
    <n-pagination
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :page-sizes="pageSizes"
      :show-size-picker="showSizePicker"
      :page-slot="7"
      @update:page="emit('update:page', $event)"
      @update:page-size="emit('update:pageSize', $event)"
    >
      <template #prefix>
        <span class="admin-pagination-prefix oj-tabular">共 {{ total }} {{ unit }}</span>
      </template>
    </n-pagination>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    page: number
    pageSize: number
    total: number
    pageSizes?: number[]
    showSizePicker?: boolean
    unit?: string
  }>(),
  {
    pageSizes: () => [10, 20, 50],
    showSizePicker: true,
    unit: '条',
  },
)

const emit = defineEmits<{
  (e: 'update:page', value: number): void
  (e: 'update:pageSize', value: number): void
}>()
</script>

<style scoped lang="less">
.admin-pagination-prefix {
  font-size: 13px;
  color: var(--oj-text-tertiary);
}
</style>
