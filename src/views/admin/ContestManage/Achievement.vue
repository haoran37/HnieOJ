<template>
  <n-card title="比赛成就" :bordered="false">
    <n-form :disabled="loading" label-placement="top" size="small" class="award-form">
      <n-form-item label="已结束的比赛">
        <n-select v-model:value="contestId" :options="contests" filterable clearable placeholder="选择比赛" />
      </n-form-item>
      <template v-if="contestId">
        <n-alert v-if="memberError" type="error" class="mb-3">{{ memberError }}</n-alert>
        <n-form-item label="获奖参赛者">
          <n-select
            v-model:value="ids"
            :options="participants"
            multiple
            filterable
            :loading="loadingMembers"
            placeholder="选择成员，可同时选择同队成员"
          />
        </n-form-item>
        <n-form-item label="成就名称">
          <n-input v-model:value="title" maxlength="60" placeholder="例如 校园赛一等奖" />
        </n-form-item>
        <n-form-item label="说明">
          <n-input v-model:value="body" type="textarea" :rows="3" placeholder="可填写获奖名次或奖项说明" />
        </n-form-item>
        <n-popconfirm @positive-click="grant">
          <template #trigger>
            <n-button size="small" type="primary" :loading="busy" :disabled="!ids.length || !title.trim()">
              授予 {{ ids.length }} 人
            </n-button>
          </template>
          确认将成就发到选中成员的个人主页？
        </n-popconfirm>
      </template>
    </n-form>

    <template v-if="contestId">
      <n-divider title-placement="left">已授予记录</n-divider>
      <n-alert v-if="historyError" type="error" class="mb-3">
        {{ historyError }}
        <n-button text @click="reload">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            :loading="loadingHistory"
            :columns="columns"
            :data="history?.rows || []"
            :row-key="(row: Award) => row.id"
          />
        </div>

        <AdminPagination
          :page="page"
          :page-size="pageSize"
          :total="history?.total || 0"
          :page-sizes="[10, 20, 50]"
          unit="条记录"
          @update:page="page = $event"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </template>
  </n-card>
</template>

<script setup lang="ts">
import { computed, h, onMounted, ref, watch } from 'vue'
import type { DataTableColumns } from 'naive-ui'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { allPages, api, loadData, message, query, useAction, useData } from '@/utils/api'
import { date, type Activity } from '@/utils/dto'

type Participant = { id: number; username: string; team: string }
type Award = { id: number; username: string; title: string; created: number }
const contestId = ref<number | null>(null)
const contests = ref<{ label: string; value: number }[]>([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(20)
const ids = ref<number[]>([])
const title = ref('')
const body = ref('')
const endpoint = () => '/admin/activities/' + contestId.value

const { data: members, loading: loadingMembers, error: memberError } = useData<Participant[]>(
  () => (contestId.value ? endpoint() + '/members' : ''),
)
const { data: history, reload, loading: loadingHistory, error: historyError } = useData<{
  rows: Award[]
  total: number
}>(
  () =>
    contestId.value
      ? endpoint() + '/awards' + query({ paged: 1, page: page.value, size: pageSize.value })
      : '',
  undefined,
  { keepPrevious: true },
)

const tableMinHeight = computed(() =>
  calcTableMinHeight(history.value?.total ?? 0, pageSize.value),
)

const participants = computed(
  () =>
    members.value?.map((m) => ({
      label: m.team ? m.team + ' / ' + m.username : m.username,
      value: m.id,
    })) || [],
)

const columns: DataTableColumns<Award> = [
  { title: '账号', key: 'username', render: (row) => h('span', { class: 'oj-mono' }, row.username) },
  { title: '成就名称', key: 'title' },
  {
    title: '授予时间',
    key: 'created',
    width: 180,
    render: (row) => h('span', { class: 'oj-tabular' }, date(row.created)),
  },
]

watch(contestId, () => {
  page.value = 1
  ids.value = []
  title.value = body.value = ''
})

function handlePageSizeChange(size: number) {
  pageSize.value = size
  page.value = 1
}

const { busy, run } = useAction()
function grant() {
  run(async () => {
    const result = await api<{ created: number; skipped: number }>(endpoint() + '/awards', {
      ids: ids.value,
      title: title.value,
      body: body.value,
    })
    ids.value = []
    page.value = 1
    await reload()
    message.success('授予 ' + result.created + ' 人，跳过已授予 ' + result.skipped + ' 人')
  })
}

onMounted(() =>
  loadData(loading, async () => {
    const now = Math.floor(Date.now() / 1000)
    const activities = await allPages<Activity>('/activities', { kind: 'contest' })
    contests.value = activities
      .filter((a) => a.scope !== 'EXTERNAL' && a.end > 0 && a.end <= now)
      .map((a) => ({ label: a.title, value: a.id }))
  }),
)
</script>

<style scoped lang="less">
.award-form {
  max-width: 720px;
}

.mb-3 {
  margin-bottom: 12px;
}
</style>
