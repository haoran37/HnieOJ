<template>
  <section v-if="editable || rows?.length">
    <n-divider title-placement="left">附件</n-divider>
    <n-alert v-if="error" type="error">{{ error }}</n-alert>
    <n-space v-for="file in rows" :key="file.id" align="center">
      <a :href="fileURL(file.id)" :download="file.name">{{ file.name }}</a>
      <n-text depth="3">{{ Math.ceil(file.size / 1024) }} KB</n-text>
      <n-popconfirm v-if="editable" @positive-click="remove(file.id)">
        <template #trigger><n-button text type="error" size="small">删除</n-button></template>
        删除这份附件？
      </n-popconfirm>
    </n-space>
    <n-button v-if="editable" size="small" :loading="busy" @click="picker?.click()">上传附件</n-button>
    <input v-if="editable" ref="picker" type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp" @change="upload" />
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { api, useAction, useData } from '@/utils/api'

type FileRow = { id: number; name: string; size: number }
const props = defineProps<{ postId: string; editable?: boolean }>()
const publicPath = () => '/posts/' + encodeURIComponent(props.postId) + '/attachments'
const { data: rows, error, reload } = useData<FileRow[]>(() =>
  props.postId ? publicPath() + (props.editable ? '?manage=1' : '') : '',
)
const picker = ref<HTMLInputElement>()
const { busy, run } = useAction()
function fileURL(id: number) {
  return '/api' + publicPath() + '/' + id + (props.editable ? '?manage=1' : '')
}
function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  run(async () => {
    await api('/admin' + publicPath() + '?name=' + encodeURIComponent(file.name), file)
    await reload()
  }, '附件已上传')
}
function remove(id: number) {
  run(async () => {
    await api('/admin' + publicPath() + '/' + id, undefined, 'DELETE')
    await reload()
  }, '附件已删除')
}
</script>
