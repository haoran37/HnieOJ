<template>
  <TrainingForm :is-edit="true" :training-id="String(route.params.id || '')" />
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import TrainingForm from './TrainingForm.vue'

const route = useRoute()
</script>
