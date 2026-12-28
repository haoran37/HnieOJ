<template>
  <v-md-editor
    v-model="text"
    :height="height"
    :placeholder="placeholder"
    :mode="narrow ? 'edit' : 'editable'"
    :left-toolbar="
      narrow
        ? 'undo redo bold image code'
        : 'undo redo | h bold italic quote | ul ol table | link image code'
    "
    :right-toolbar="narrow ? 'preview fullscreen' : 'preview toc sync-scroll fullscreen'"
  />
</template>

<script setup lang="ts">
import { ref, onScopeDispose } from 'vue'

defineProps<{ height: string; placeholder: string }>()
const text = defineModel<string>({ required: true })
const media = window.matchMedia('(max-width: 960px)')
const narrow = ref(media.matches)
const resize = () => {
  narrow.value = media.matches
}
media.addEventListener('change', resize)
onScopeDispose(() => media.removeEventListener('change', resize))
</script>

<style scoped lang="less">
@import '../discussion-code.less';

html[data-theme='dark'] {
  .v-md-editor {
    .discussion-code();
  }
}

.v-md-editor {
  width: 100%;
  min-width: 0;
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  box-shadow: none;
}
</style>
