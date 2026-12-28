<template>
  <HomeworkForm :is-edit="true" :homework-id="String(route.params.id || '')" />
</template>

<script lang="ts" setup>
import { useRoute } from 'vue-router'
import HomeworkForm from './HomeworkForm.vue'

const route = useRoute()
</script>
