<template>
  <n-card :bordered="false" title="个人 Rating 结算" class="section-card">
    <template #header-extra>
      <n-button secondary size="small" :loading="loading" :disabled="busy" @click="reload">刷新预览</n-button>
    </template>
    <n-alert v-if="error" type="error">{{ error }}</n-alert>
    <n-space v-else-if="data" vertical>
      <n-space align="center">
        <n-tag size="small" :type="data.status === 'changed' ? 'warning' : 'info'">
          {{ labels[data.status] || data.status }}
        </n-tag>
        <span>已确认版本 {{ data.revision || '—' }}</span>
        <span>有效个人 {{ data.participants }}</span>
        <span>题族 {{ data.families }}</span>
        <span>AC {{ data.acCount }}</span>
      </n-space>
      <span>{{ data.message }}</span>
      <n-collapse v-if="data.rows?.length">
        <n-collapse-item title="核对参赛成绩">
          <div class="oj-paginated-shell">
            <div class="oj-paginated-body" :style="{ minHeight: calcTableMinHeight(data.rows.length, size) + 'px' }">
              <n-data-table size="small" :columns="columns"
                :data="data.rows.slice((page - 1) * size, page * size)" />
            </div>
            <AdminPagination v-model:page="page" :page-size="size" :total="data.rows.length"
              @update:page-size="size = $event; page = 1" />
          </div>
        </n-collapse-item>
      </n-collapse>
      <template v-if="data.canConfirm">
        <n-alert v-if="dirty" type="warning">此预览基于已保存的比赛。请先保存修改并重新核对。</n-alert>
        <n-input v-model:value="reason" type="textarea" :rows="2" :maxlength="500"
          :placeholder="data.revision ? '请填写更正原因（必填）' : '确认说明（选填）'" />
        <n-button type="primary" size="small" :loading="busy"
          :disabled="dirty || loading || !data.token || (!!data.revision && !reason.trim())"
          @click="confirm">{{ data.revision ? '提交赛果更正' : '确认赛果' }}</n-button>
      </template>
    </n-space>
  </n-card>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { api, confirmAction, useAction, useData } from '@/utils/api'
import { calcTableMinHeight } from '@/utils/adminUi'
import AdminPagination from '@/components/admin/AdminPagination.vue'

interface Preview {
  status: string
  message: string
  token: string
  revision: number
  participants: number
  families: number
  acCount: number
  canConfirm: boolean
  rows: { uid: number; score: number; penalty: number }[]
}
const props = defineProps<{ id: string; dirty: boolean }>()
const labels: Record<string, string> = {
  legacy: '旧赛不追溯', pending: '等待比赛或评测结束', unrated: '仅核对练习资格',
  no_evidence: '区分不足', rated: '可计分', confirmed: '已确认', changed: '赛果已变化',
}
const columns = [
  { title: 'UID', key: 'uid' }, { title: '主成绩', key: 'score' }, { title: '罚时', key: 'penalty' },
]
const page = ref(1)
const size = ref(10)
const reason = ref('')
const { busy, run } = useAction()
const { data, loading, error, reload } = useData<Preview>(
  () => '/admin/activities/' + props.id + '/rating-preview',
)
watch(() => data.value?.token, () => { page.value = 1; reason.value = '' })

function confirm() {
  const preview = data.value
  if (!preview?.canConfirm || props.dirty) return
  const path = '/admin/activities/' + props.id + '/rating-confirm'
  const { revision, token } = preview
  confirmAction(revision ? '更正赛果' : '确认赛果',
    '将按本次预览提交统一发布。更正可能引发后续比赛重算，查重结论不会自动改变成绩。',
    () => run(async () => {
      if (preview !== data.value || props.dirty) throw Error('预览已变化，请重新核对')
      await api(path, { revision, token, reason: reason.value.trim() })
      reason.value = ''
      await reload()
    }, '赛果已提交，请等待统一发布'))
}
</script>
