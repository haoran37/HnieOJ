<template>
  <ContestForm :is-edit="true" :contest-id="String(route.params.id || '')">
    <template #after>
      <ContestAnnouncements v-if="route.params.id" :id="String(route.params.id)" />
    </template>
  </ContestForm>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import ContestForm from './ContestForm.vue'
import ContestAnnouncements from './ContestAnnouncements.vue'

const route = useRoute()
</script>
