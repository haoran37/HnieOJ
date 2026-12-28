<template>
  <section class="test-cases-section">
    <div class="actions">
      <strong>测试数据</strong>
      <span>{{ pairs.length }} / 200 组 · {{ size(total) }}</span>
      <n-button size="small" secondary type="primary" :disabled="busy" @click="pick(-1)">
        批量添加 .in / .out 或 ZIP
      </n-button>
      <n-button
        v-if="url && saved.length"
        size="small"
        secondary
        tag="a"
        :href="url"
        download
      >下载已保存的测试数据</n-button>
      <n-button v-if="changed" size="small" text :disabled="busy" @click="pairs = [...saved]">
        撤销测试点修改
      </n-button>
      <input ref="picker" hidden type="file" multiple accept=".in,.out,.zip" @change="upload" />
    </div>
    <div class="hint">
      选择同名文件对，或上传根目录仅含文件对的 ZIP。单文件 ≤ 16 MiB，每题 ≤ 128 MiB。
      暂存 24 小时，保存题目后生效。
    </div>
    <n-progress v-if="uploading" type="line" processing :percentage="progress" />
    <div v-if="pairs.length" class="file-table">
      <div class="row header">
        <span>#</span><span>输入文件</span><span>输出文件</span><span>状态</span><span>操作</span>
      </div>
      <div v-for="(pair, index) in pairs" :key="pair.name" class="row">
        <span>{{ index + 1 }}</span>
        <span>{{ pair.name }}.in <small>{{ size(pair.inputSize) }}</small></span>
        <span>{{ pair.name }}.out <small>{{ size(pair.outputSize) }}</small></span>
        <span>{{ pair.draft ? '已配对 · 暂存' : '已配对' }}</span>
        <div class="actions">
          <n-button
            v-if="url && !pair.draft"
            tag="a"
            :href="url + '&case=' + (saved.findIndex(item => item.name === pair.name) + 1)"
            download
            text
            type="primary"
          >下载单组</n-button>
          <n-button text :disabled="busy" @click="pick(index)">替换</n-button>
          <n-button text type="error" :disabled="busy" @click="pairs.splice(index, 1)">删除</n-button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { message } from '@/utils/api'
import type { TestPair } from '@/utils/dto'

const pairs = defineModel<TestPair[]>({ required: true })
const uploading = defineModel<boolean>('uploading', { required: true })
const props = defineProps<{
  problemId?: string
  version: string
  saved: TestPair[]
  disabled: boolean
}>()
const picker = ref<HTMLInputElement>()
const progress = ref(0)
const busy = computed(() => props.disabled || uploading.value)
const url = computed(() => props.problemId
  ? '/api/admin/problems/' + encodeURIComponent(props.problemId) + '/testdata?version=' + props.version
  : '')
const changed = computed(() => pairs.value.length !== props.saved.length || pairs.value.some(p => p.draft))
const bytes = (items: TestPair[]) => items.reduce((sum, p) => sum + p.inputSize + p.outputSize, 0)
const total = computed(() => bytes(pairs.value))
const mib = 1024 * 1024

function size(n: number) {
  if (n < 1024) return n + ' B'
  return n < mib ? (n / 1024).toFixed(1) + ' KiB' : (n / mib).toFixed(2) + ' MiB'
}

let target = -1
function pick(index: number) {
  target = index
  picker.value?.click()
}

function stage(body: File | FormData) {
  return new Promise<TestPair[]>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/admin/testdata/preview')
    xhr.setRequestHeader('X-OJ-Request', '1')
    xhr.responseType = 'json'
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) progress.value = Math.round(e.loaded * 100 / e.total)
    }
    xhr.onerror = () => reject(Error('上传中断，请重新选择文件'))
    xhr.onload = () => {
      if (xhr.status === 200 && Array.isArray(xhr.response)) resolve(xhr.response)
      else reject(Error(xhr.response?.error || '上传失败，请重试'))
    }
    xhr.send(body)
  })
}

async function upload() {
  if (!picker.value || busy.value) return
  const files = Array.from(picker.value.files || [])
  picker.value.value = ''
  if (!files.length) return
  const zip = files.length === 1 && files[0]!.name.toLowerCase().endsWith('.zip')
  if (zip && files[0]!.size > 132 * mib) return message.error('ZIP 不能超过 132 MiB')
  if (!zip && (files.length > 400 || files.some(file => file.size > 16 * mib))) {
    return message.error('最多 200 组，每个文件不超过 16 MiB')
  }
  uploading.value = true
  progress.value = 0
  try {
    const form = new FormData()
    if (!zip) files.forEach(file => form.append('files', file))
    const incoming = await stage(zip ? files[0]! : form)
    if (target >= 0 && incoming.length !== 1) return message.error('替换时请选择一对文件')
    const next = [...pairs.value]
    next.splice(target < 0 ? next.length : target, target < 0 ? 0 : 1, ...incoming)
    if (next.length > 200 || bytes(next) > 128 * mib) return message.error('最多 200 组，合计 128 MiB')
    if (new Set(next.map(p => p.name.toLowerCase())).size !== next.length) {
      return message.error('文件重名，请使用对应测试点的替换操作')
    }
    pairs.value = next
    message.success('测试文件已暂存，请保存题目')
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    uploading.value = false
  }
}
</script>

<style scoped lang="less">
.test-cases-section {
  display: grid;
  gap: 10px;
  grid-template-columns: minmax(0, 1fr);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.hint, small {
  color: var(--oj-text-secondary);
  font-size: 12.5px;
}
.file-table {
  max-height: 440px;
  overflow: auto;
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
}
.row {
  display: grid;
  grid-template-columns: 36px 1fr 1fr 104px 164px;
  min-width: 620px;
  align-items: center;
  padding: 9px 12px;
  gap: 8px;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.row + .row { border-top: 1px solid var(--oj-border-color); }
.header {
  background: var(--oj-bg-muted);
  font-weight: 600;
}
</style>
