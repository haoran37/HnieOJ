<template>
  <n-space vertical :size="16">
    <n-card :bordered="false" :title="'赛后查重 #' + id">
      <template #header-extra>
        <n-button size="small" secondary @click="router.push({ name: 'AdminContestList' })">返回列表</n-button>
      </template>
      <n-space vertical :size="12">
        <n-text depth="3">按题目与语言比较计分代码。相似度仅供人工复核，未覆盖不代表零相似度，复核不自动改分。</n-text>
        <n-alert v-if="error" type="error">{{ error }}</n-alert>
        <n-space align="center">
          <n-button size="small" secondary :loading="loading" @click="refresh">刷新</n-button>
          <template v-if="!error">
            <n-input v-model:value="problem" size="small" clearable placeholder="题目编号（留空检测全场）" style="width: 212px" />
            <n-button size="small" type="primary" :loading="busy" :disabled="loading" @click="start(false)">立即查重</n-button>
            <n-button v-if="runs?.length" size="small" secondary :disabled="busy" @click="rerun">重新检测</n-button>
          </template>
        </n-space>
        <n-collapse v-if="!error">
          <n-collapse-item title="公共起始模板（可选）" name="template">
            <n-space vertical>
              <n-text depth="3">仅填写本场发给所有选手的起始代码，禁止使用标准答案。保存将更新上方题号对应语言的模板，留空可移除。已开启自动查重的比赛将重新检查相关分组。</n-text>
              <n-select v-model:value="language" :options="languages" />
              <n-input v-model:value="templateCode" type="textarea" placeholder="公共起始代码" />
              <n-popconfirm @positive-click="saveTemplate">
                <template #trigger><n-button size="small" :disabled="busy || !problem.trim()">{{ templateCode ? '保存' : '移除' }}模板</n-button></template>
                确认更新 {{ problem }} 的 {{ language }} 模板？
              </n-popconfirm>
            </n-space>
          </n-collapse-item>
        </n-collapse>
        <n-empty v-if="!error && !loading && !runs?.length" description="暂无查重任务" />
        <n-select v-if="runs?.length && !error" :value="selected" :options="options"
          :disabled="busy" @update:value="selection = $event" />
      </n-space>
    </n-card>
    <template v-if="!error && selected">
      <n-alert v-if="detailError" type="error">{{ detailError }}</n-alert>
      <template v-else-if="report">
        <n-card :bordered="false" :title="'任务 #' + report.run.id + ' · ' + (report.run.problem || '全场')">
          <template #header-extra>
            <n-tag size="small" :type="report.run.stale ? 'warning' : 'info'">
              {{ states[report.run.state] || report.run.state }}{{ report.run.stale ? ' · 已过期' : '' }}
            </n-tag>
          </template>
          <n-space vertical :size="12">
            <n-space align="center">
              <span>检测版本 {{ report.run.version || '待分配' }}</span>
              <span>已完成 {{ report.run.done }}/{{ report.run.total }} 组</span>
              <span>更新于 {{ formatFullTime(report.run.updated * 1000) }}</span>
              <n-button v-if="active(report.run)" size="tiny" secondary type="error" :disabled="busy" @click="cancel">取消任务</n-button>
              <n-button v-if="['failed', 'partial'].includes(report.run.state)" size="tiny" secondary
                :disabled="busy || report.run.stale" @click="change('retry')">重试失败分组</n-button>
            </n-space>
            <n-alert v-if="report.run.stale" type="warning">检测输入已变化。请查看新报告或重新检测。</n-alert>
            <n-alert v-if="report.run.reason" type="info">{{ report.run.reason }}</n-alert>
            <n-space class="oj-tabular">
              <span>入选 {{ report.run.selected }}</span>
              <span>解析成功 {{ report.run.parsed }}</span>
              <span>未采样 {{ report.run.omitted }}</span>
              <span>理论配对 {{ theoretical }}</span>
              <span>已有分数 {{ report.run.pairs }}</span>
              <span>已有详情 {{ report.run.details }}</span>
              <span>待复核 {{ report.run.pending }}</span>
            </n-space>
            <n-collapse>
              <n-collapse-item v-if="report.groups?.length" title="分组覆盖情况">
                <n-data-table size="small" :columns="groupColumns" :data="report.groups" :scroll-x="800" :max-height="360" />
              </n-collapse-item>
              <n-collapse-item v-if="report.omissions?.length" title="未覆盖与原因">
                <n-data-table size="small" :columns="omittedColumns" :data="report.omissions" :max-height="360" />
              </n-collapse-item>
            </n-collapse>
          </n-space>
        </n-card>
        <SimilarityPairs :key="path" :path="path + '/pairs'" :groups="report.groups || []"
          :count="report.run.pairs" :refresh-key="refreshKey" @updated="refresh" />
      </template>
    </template>
  </n-space>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, confirmAction, message, useAction, useData } from '@/utils/api'
import { formatFullTime } from '@/composables/useTime'
import SimilarityPairs from './SimilarityPairs.vue'

interface Group {
  id: number; problem: string; language: string; state: string; reason: string
  selected: number; parsed: number; pairs: number; details: number
}
interface Run extends Omit<Group, 'language'> {
  version: string; created: number; updated: number; stale: boolean
  total: number; done: number; omitted: number; pending: number
}
interface Report {
  run: Run; groups: Group[]; omissions: { problem: string; name: string; reason: string }[]
}
const states: Record<string, string> = {
  waiting: '等待中', queued: '排队中', running: '运行中', completed: '已完成',
  partial: '部分完成', uncovered: '未覆盖', failed: '失败', cancelled: '已取消',
}
const groupColumns = [
  { title: '题目', key: 'problem' }, { title: '语言', key: 'language' },
  { title: '状态', key: 'state', render: (g: Group) => states[g.state] || g.state },
  { title: '入选', key: 'selected' }, { title: '解析', key: 'parsed' },
  { title: '分数对数', key: 'pairs' }, { title: '详情', key: 'details' },
  { title: '说明', key: 'reason', width: 220 },
]
const omittedColumns = [
  { title: '题目', key: 'problem' }, { title: '主体', key: 'name' }, { title: '原因', key: 'reason' },
]
const route = useRoute()
const router = useRouter()
const id = computed(() => Number(route.params.id))
const base = computed(() => '/admin/contests/' + id.value + '/similarity/runs')
const selection = ref<number>()
const problem = ref('')
const refreshKey = ref(0)
const { busy, run } = useAction()
const active = (r: Run) => ['waiting', 'queued', 'running'].includes(r.state)
const { data: runs, loading, error, reload } = useData<Run[]>(
  () => base.value, list => list?.some(active) ? 5000 : 0)
const selected = computed(() => runs.value?.find(r => r.id === selection.value)?.id || runs.value?.[0]?.id)
const options = computed(() => runs.value?.map(r => ({
  value: r.id,
  label: '#' + r.id + ' · ' + (r.problem || '全场') + ' · ' + (states[r.state] || r.state) +
    (r.stale ? ' · 已过期' : '') + ' · ' + formatFullTime(r.created * 1000),
})))
const path = computed(() => selected.value ? base.value + '/' + selected.value : '')
const { data: report, reload: loadReport, error: detailError } = useData<Report>(() => path.value)
watch(runs, (list, prev) => {
  if (list?.some(r => r.id === selected.value) && prev?.some(r => r.id === selected.value)) void loadReport()
})
const theoretical = computed(() => report.value?.groups?.reduce((n, g) => n + g.parsed * (g.parsed - 1) / 2, 0) || 0)
async function refresh() {
  await reload()
  refreshKey.value++
}
const language = ref('cpp')
const languages = ['c','cpp','java','go','python3'].map(value => ({label:value, value}))
const templateCode = ref('')
watch([id, problem, language], () => { templateCode.value = '' })
function saveTemplate() {
  return run(async () => {
    await api('/admin/contests/' + id.value + '/similarity/template', {
      problem: problem.value.trim(), language: language.value, template: templateCode.value,
    })
    message.success('模板配置已更新')
    await refresh()
  })
}
const requests = new Map<string, string>()
function start(force: boolean) {
  const endpoint = base.value
  const scope = problem.value.trim()
  const key = JSON.stringify([endpoint, scope, force])
  const requestId = requests.get(key) || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  requests.set(key, requestId)
  return run(async () => {
    const result = await api<{ id: number; merged: boolean }>(endpoint, { force, problem: scope, requestId })
    requests.delete(key)
    if (endpoint !== base.value) return
    message.success(result.merged ? '已合并至已有任务' : '查重请求已提交')
    selection.value = result.id
    await refresh()
  })
}
function rerun() {
  confirmAction('重新检测', '将基于当前赛果创建新任务，保留旧报告和复核记录。', () => start(true))
}
function change(op: 'retry' | 'cancel', endpoint = path.value) {
  return run(async () => {
    await api(endpoint + '/' + op, {})
    await refresh()
  })
}
function cancel() {
  const endpoint = path.value
  confirmAction('取消任务 #' + selected.value, '确认终止此查重任务？', () => change('cancel', endpoint))
}
</script>
