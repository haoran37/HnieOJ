<template>
  <div class="homework-problems">
    <ContestProblems :detail="detail" />
  </div>
</template>

<script setup lang="ts">
import ContestProblems from '@/views/oj/ContestsPage/components/ContestProblems.vue'
import type { HomeworkDetail } from '@/composables/oj/useHomeworkDetail'

defineProps<{ detail: HomeworkDetail }>()
</script>
