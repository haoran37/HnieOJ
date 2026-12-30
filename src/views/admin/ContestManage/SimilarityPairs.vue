<template>
  <n-card title="配对分数" :bordered="false">
    <template #header-extra><n-text depth="3">平均相似度降序</n-text></template>
    <n-space vertical :size="12">
      <n-space>
        <n-select v-model:value="problem" size="small" clearable placeholder="全部题目"
          :options="options('problem')" style="width: 140px" />
        <n-select v-model:value="language" size="small" clearable placeholder="全部语言"
          :options="options('language')" style="width: 140px" />
        <n-select v-model:value="status" size="small" clearable placeholder="全部复核状态"
          :options="statuses" style="width: 150px" />
        <n-input v-model:value="input" size="small" clearable placeholder="选手、账号或队伍"
          @keyup.enter="search" @clear="clear" />
      </n-space>
      <n-alert v-if="error" type="error">{{ error }}</n-alert>
      <div v-else class="oj-paginated-shell">
        <div class="oj-paginated-body" :style="{ minHeight: calcTableMinHeight(data?.total || 0, size) + 'px' }">
          <n-data-table size="small" remote :columns="columns" :scroll-x="980"
            :loading="loading" :data="data?.items || []" :row-key="(row: Pair) => row.id">
            <template #empty><n-empty description="暂无符合条件的配对分数" /></template>
          </n-data-table>
        </div>
        <AdminPagination v-model:page="page" :page-size="size" :total="data?.total || 0"
          unit="对" @update:page-size="size = $event; page = 1" />
      </div>
    </n-space>
    <n-modal :show="!!pair" preset="card" :title="'配对 #' + pair?.id + ' · ' + pair?.problem + ' · ' + pair?.language"
      style="width: min(1400px, 96vw)" :mask-closable="false" @update:show="close">
      <n-space v-if="pair" vertical :size="12">
        <n-space align="center">
          <strong>{{ pair.a }} / {{ pair.b }}</strong>
          <span>平均 {{ pct(pair.avg) }}</span><span>较高侧 {{ pct(pair.max) }}</span>
          <span v-if="pair.reviewed">上次复核 {{ pair.reviewer }} · {{ formatFullTime(pair.reviewed * 1000) }}</span>
        </n-space>
        <n-alert v-if="detailError" type="error">{{ detailError }}</n-alert>
        <n-alert v-else-if="pair.detailState === 'mismatch'" type="warning">复算分数与原报告不一致，已保留原分，请重新核验。</n-alert>
        <n-spin v-else-if="detailLoading && pair.detail" size="small" />
        <SimilarityCode v-else-if="detail" :detail="detail" />
        <n-text v-else depth="3">{{ detailStates[pair.detailState] || '暂无对照' }}</n-text>
        <n-select v-model:value="verdict" :options="statuses" aria-label="复核状态" />
        <n-input v-model:value="note" type="textarea" :rows="3" placeholder="复核备注（排除或进一步核实需填写理由）" />
        <n-text depth="3">仅记录本次检测的复核意见，不会自动处罚或改分。</n-text>
      </n-space>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" :disabled="busy" @click="close">关闭</n-button>
          <n-button size="small" type="primary" :loading="busy" :disabled="verdict !== 'pending' && !note.trim()"
            @click="review">保存复核</n-button>
        </n-space>
      </template>
    </n-modal>
  </n-card>
</template>

<script setup lang="ts">
import { computed, h, onBeforeUnmount, ref, watch } from 'vue'
import { NButton, NSpace, type DataTableColumns } from 'naive-ui'
import { api, message, query, useAction, useData } from '@/utils/api'
import { calcTableMinHeight } from '@/utils/adminUi'
import { formatFullTime } from '@/composables/useTime'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import SimilarityCode from './SimilarityCode.vue'

interface Pair {
  id: number; problem: string; language: string; a: string; b: string; avg: number; max: number
  detail: boolean; detailState: string; status: string; note: string; reviewer: string; reviewed: number
}
interface Detail {
  pair: Pair; codeA: string; codeB: string; first: number; second: number
  matches: { startA: number; endA: number; startB: number; endB: number }[]
}
const props = defineProps<{
  path: string; groups: { problem: string; language: string }[]; count: number; refreshKey: number
}>()
const emit = defineEmits<{ updated: [] }>()
const statuses = [
  { label: '待复核', value: 'pending' }, { label: '已排除', value: 'excluded' },
  { label: '需进一步核实', value: 'investigate' },
]
const detailStates: Record<string, string> = {
  none: '未生成对照', queued: '等待生成', running: '生成中', failed: '生成失败', mismatch: '复算有差异',
}
const options = (field: 'problem' | 'language') =>
  [...new Set(props.groups.map(g => g[field]))].map(value => ({ value, label: value }))
const problem = ref<string | null>(null)
const language = ref<string | null>(null)
const status = ref<string | null>(null)
const input = ref('')
const keyword = ref('')
const page = ref(1)
const size = ref(20)
let timer = 0
function search() {
  clearTimeout(timer)
  keyword.value = input.value.trim()
  page.value = 1
}
function clear() {
  input.value = ''
  search()
}
watch(input, () => {
  clearTimeout(timer)
  if (input.value) timer = window.setTimeout(search, 350)
  else search()
})
onBeforeUnmount(() => clearTimeout(timer))
watch([problem, language, status, keyword], () => { page.value = 1 }, { flush: 'sync' })
const pending = (p: Pair) => ['queued', 'running'].includes(p.detailState)
const { data, error, loading, reload } = useData<{ total: number; items: Pair[] }>(
  () => props.path + query({
    page: page.value, size: size.value, problem: problem.value || '', language: language.value || '',
    keyword: keyword.value, status: status.value || '',
  }), result => result.items?.some(pending) ? 4000 : 0, { keepPrevious: true })
watch(() => [props.count, props.refreshKey], () => reload())
watch(data, value => {
  if (value && page.value > 1 && !value.items?.length) page.value = Math.max(1, Math.ceil(value.total / size.value))
})
const { busy, run } = useAction()
const pair = ref<Pair>()
const verdict = ref('pending')
const note = ref('')
const endpoint = computed(() => pair.value ? props.path + '/' + pair.value.id : '')
const { data: detail, loading: detailLoading, error: detailError } = useData<Detail>(
  () => pair.value?.detail && pair.value.detailState !== 'mismatch' ? endpoint.value : '')
function close() {
  pair.value = undefined
  note.value = ''
}
watch(error, value => { if (value) close() })
function open(row: Pair) {
  pair.value = row
  verdict.value = row.status || 'pending'
  note.value = row.note || ''
}
function review() {
  if (new TextEncoder().encode(note.value.trim()).length > 4000) return message.warning('备注最多 4000 字节')
  return run(async () => {
    await api(endpoint.value + '/review', { status: verdict.value, note: note.value.trim() })
    close()
    emit('updated')
  }, '已保存复核意见')
}
function generate(row: Pair) {
  return run(async () => {
    await api(props.path + '/' + row.id + '/generate', {})
    emit('updated')
  }, '已请求生成对照')
}
const pct = (v: number) => Number.isFinite(v) ? (v * 100).toFixed(2) + '%' : '—'
const columns: DataTableColumns<Pair> = [
  { title: '题目', key: 'problem', width: 100, ellipsis: { tooltip: true } },
  { title: '语言', key: 'language', width: 82 },
  { title: '选手 / 队伍 A', key: 'a', ellipsis: { tooltip: true } },
  { title: '选手 / 队伍 B', key: 'b', ellipsis: { tooltip: true } },
  { title: '平均相似度', key: 'avg', width: 110, render: p => pct(p.avg) },
  { title: '较高侧覆盖率', key: 'max', width: 122, render: p => pct(p.max) },
  { title: '复核', key: 'status', width: 116, render: p => statuses.find(s => s.value === p.status)?.label || '待复核' },
  { title: '操作', key: 'actions', width: 186, fixed: 'right', render: p =>
    h(NSpace, { size: 6 }, { default: () => [
      h(NButton, { size: 'tiny', secondary: true, type: 'primary', onClick: () => open(p) },
        { default: () => p.detail ? '对照复核' : '复核' }),
      !p.detail && h(NButton, {
        size: 'tiny', secondary: true, disabled: busy.value || pending(p) || p.detailState === 'mismatch',
        onClick: () => generate(p),
      }, { default: () => p.detailState === 'failed' ? '重试生成' : p.detailState === 'none' ? '生成对照' : detailStates[p.detailState] || '生成对照' }),
    ] }),
  },
]
</script>
