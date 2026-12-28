<template>
  <BaseEditor
    v-bind="$attrs"
    :disabled-menus="[]"
    :upload-image-config="{ accept: 'image/png,image/jpeg,image/webp', multiple: true }"
    @upload-image="selectImages"
  />
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount } from 'vue'
import BaseEditor from '@kangc/v-md-editor'
import { api, message } from '@/utils/api'

defineOptions({ inheritAttrs: false })
type Insert = (config: { desc: string; url: string }) => void
type ImageResult = { id: number; originalBytes: number; storedBytes: number }
const controller = new AbortController()
onBeforeUnmount(() => controller.abort())

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KiB'
  return (bytes / 1048576).toFixed(2) + ' MiB'
}

async function selectImages(_: Event, insert: Insert, selected: File[]) {
  let original = 0
  let stored = 0
  for (const file of [...selected]) {
    if (file.size > 10 * 1024 * 1024) {
      message.warning('单张图片不能超过 10 MiB')
      continue
    }
    try {
      const result = await api<ImageResult>('/images', file, 'POST', controller.signal)
      if (controller.signal.aborted) return
      insert({ desc: '图片', url: '/api/resources/' + result.id + ' "width=100% align=center"' })
      original += result.originalBytes
      stored += result.storedBytes
      await nextTick()
    } catch (error) {
      if (controller.signal.aborted) return
      message.error((error as Error).message)
    }
  }
  if (original) message.success('图片压缩 ' + formatSize(original) + ' → ' + formatSize(stored))
}
</script>

<style>
.v-md-editor-preview img,
.github-markdown-body img {
  max-width: 100%;
  height: auto;
}
img.md-align-left,
img.md-align-center,
img.md-align-right {
  display: block;
  margin-inline: auto;
}
img.md-align-left {
  margin-left: 0;
}
img.md-align-right {
  margin-right: 0;
}
</style>
