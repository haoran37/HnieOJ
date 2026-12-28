<template>
  <div class="user-list-page flat-card">
    <n-alert title="消息概览" type="info" style="margin-bottom: 18px">
      当前未读：<strong class="oj-mono oj-tabular" style="color: var(--oj-color-danger)">{{
        unreadCount
      }}</strong>
      条
    </n-alert>

    <n-alert v-if="error || unreadError" type="error" style="margin-bottom: 14px">
      {{ error || unreadError }}
      <n-button text @click="refresh">重试</n-button>
    </n-alert>

    <h3 class="oj-section-heading">消息列表</h3>

    <n-space class="inbox-controls" justify="space-between" align="center">
      <n-select
        v-model:value="state"
        :options="states"
        size="small"
        aria-label="消息状态"
        style="width: 136px"
      />
      <n-button secondary size="small" :loading="busy" :disabled="!unreadCount" @click="markAll">
        全部标为已读
      </n-button>
    </n-space>

    <div class="oj-paginated-shell" :class="{ 'is-multi-page': (data?.total ?? 0) > size }">
      <div class="oj-paginated-body inbox-table-body">
        <n-data-table
          remote
          :columns="columns"
          :data="data?.rows ?? []"
          :bordered="false"
          :loading="loading"
          :pagination="false"
          :row-key="(row: Post) => row.id"
        />
      </div>

      <div class="oj-pagination-footer">
        <n-pagination
          v-model:page="page"
          :item-count="data?.total ?? 0"
          :page-count="Math.max(1, Math.ceil((data?.total ?? 0) / size))"
          :page-size="size"
        >
          <template #prefix>
            <span class="pagination-prefix">共 {{ data?.total ?? 0 }} 条消息</span>
          </template>
        </n-pagination>
      </div>
    </div>

    <n-modal
      v-model:show="showNotice"
      preset="card"
      :title="notice?.title"
      class="notice-detail"
      style="width: min(640px, 90vw)"
    >
      <div v-if="notice" class="notice-meta">
        <n-tag
          size="small"
          :bordered="false"
          :type="getCategoryMeta(notice.category).type"
        >
          {{ getCategoryMeta(notice.category).label }}
        </n-tag>
        <span>来源：{{ notice.author || '系统' }}</span>
        <span class="meta-divider" aria-hidden="true" />
        <span class="oj-mono oj-tabular">{{ date(notice.created) }}</span>
      </div>
      <div class="notice-body">
        <v-md-preview :text="notice?.body ?? ''" />
      </div>
      <template v-if="safeLink(notice?.link)" #footer>
        <div class="notice-footer">
          <n-button size="small" type="primary" secondary @click="goNoticeLink(notice?.link)">
            前往查看 →
          </n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, h, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, confirmAction, query, useAction, useData } from '@/utils/api'
import { date, type Post } from '@/utils/dto'
import { useNotificationStore } from '@/stores/notificationStore'
import { NButton, NTag, type DataTableColumns } from 'naive-ui'

const route = useRoute()
const router = useRouter()
const notificationStore = useNotificationStore()

const notice = ref<Post>()
const showNotice = ref(false)
const { busy, run } = useAction()
const state = ref('')
const page = ref(1)
const size = 15
const states = [
  { label: '全部消息', value: '' },
  { label: '未读', value: 'unread' },
  { label: '已读', value: 'read' },
]

const SOURCE_TAG_COLOR = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

function getCategoryMeta(category?: string): {
  label: string
  type: 'info' | 'error' | 'success' | 'warning'
} {
  switch ((category || '').toUpperCase()) {
    case 'URGENT':
      return { label: '紧急通知', type: 'error' }
    case 'ACADEMIC':
      return { label: '教务通知', type: 'warning' }
    case 'ACTIVITY':
      return { label: '活动通知', type: 'success' }
    default:
      return { label: '系统通知', type: 'info' }
  }
}

function safeLink(link?: string) {
  return link && link.startsWith('/') && !link.startsWith('//') ? link : ''
}

function goNoticeLink(link?: string) {
  const target = safeLink(link)
  if (!target) return
  showNotice.value = false
  void router.push(target)
}

watch(
  state,
  () => {
    page.value = 1
  },
  { flush: 'sync' },
)

const { data, loading, error, reload } = useData<{ rows: Post[]; total: number }>(
  () => '/me/notices' + query({ paged: 1, page: page.value, state: state.value, size }),
  undefined,
  { keepPrevious: true },
)
const { data: unread, error: unreadError, reload: reloadUnread } = useData<{ unread: number }>(
  () => '/me/notices/unread',
)
const unreadCount = computed(() => unread.value?.unread ?? 0)

watch(unreadCount, (count) => {
  notificationStore.setUnread(count)
})

const columns: DataTableColumns<Post> = [
  {
    title: '类型',
    key: 'category',
    width: 92,
    align: 'center',
    render: (row) => {
      const meta = getCategoryMeta(row.category)
      return h(NTag, { type: meta.type, size: 'small', bordered: false }, () => meta.label)
    },
  },
  {
    title: '标题',
    key: 'title',
    render: (row) =>
      h('div', { class: 'notice-title-cell' }, [
        !row.readAt ? h('span', { class: 'unread-dot', 'aria-hidden': 'true' }) : null,
        h(
          NButton,
          {
            text: true,
            onClick: () => openNotice(row),
            class: row.readAt ? 'notice-title-btn' : 'notice-title-btn is-unread',
            style: { whiteSpace: 'normal', textAlign: 'left' },
          },
          () => row.title,
        ),
      ]),
  },
  {
    title: '状态',
    key: 'readAt',
    width: 78,
    align: 'center',
    render: (row) =>
      h(
        NTag,
        { type: row.readAt ? 'default' : 'info', size: 'small', bordered: false },
        () => (row.readAt ? '已读' : '未读'),
      ),
  },
  {
    title: '来源',
    key: 'source',
    width: 118,
    render: (row) =>
      h(NTag, { size: 'small', color: SOURCE_TAG_COLOR }, () => row.author || '系统'),
  },
  {
    title: '时间',
    key: 'time',
    width: 162,
    className: 'col-time oj-mono oj-tabular',
    render: (row) => date(row.created),
  },
]

async function refresh() {
  await Promise.all([reload(), reloadUnread()])
  if (data.value) {
    page.value = Math.min(page.value, Math.max(1, Math.ceil(data.value.total / size)))
    if (notice.value) {
      const updated = data.value.rows.find((item) => item.id === notice.value?.id)
      if (updated) notice.value = updated
    }
  }
}

function openNotice(row: Post) {
  notice.value = row
  showNotice.value = true
  if (row.readAt) return
  void run(async () => {
    await api('/me/notices/' + row.id + '/read', {}, 'PUT')
    await refresh()
  })
}

function markAll() {
  confirmAction('全部标为已读', '确认将收件箱中的所有通知标为已读吗？', () =>
    run(async () => {
      await api('/me/notices/read-all', {}, 'PUT')
      await refresh()
    }, '通知已标为已读'),
  )
}

async function openByQueryId() {
  const openId = Number(route.query.open)
  if (!openId) return
  const found = data.value?.rows.find((item) => item.id === openId)
  if (found) {
    openNotice(found)
    return
  }
  try {
    const post = await api<Post>('/posts/' + openId)
    if (post.kind === 'notice') openNotice(post)
  } catch {
    // ignore missing or unauthorized notice id
  }
}

let offNotice: (() => void) | null = null
onMounted(() => {
  offNotice = notificationStore.onNotice(() => {
    void refresh()
  })
  void openByQueryId()
})

watch(
  () => route.query.open,
  () => {
    void openByQueryId()
  },
)

onUnmounted(() => {
  offNotice?.()
})
</script>

<style scoped lang="less">
.user-list-page {
  padding: 20px 22px;
}

.inbox-controls {
  margin-bottom: 12px;
}

.oj-paginated-shell.is-multi-page .inbox-table-body {
  min-height: 760px;
}

.pagination-prefix {
  font-size: 13px;
  color: var(--oj-text-tertiary);
}

:deep(.notice-title-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.unread-dot) {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--oj-color-info);
  flex-shrink: 0;
}

:deep(.notice-title-btn.is-unread) {
  font-weight: 600;
  color: var(--oj-text-primary);
}

:deep(.col-time) {
  font-size: 13px;
  color: var(--oj-text-secondary);
  white-space: nowrap;
}

:global(.notice-detail .n-card__content) {
  padding: 10px 24px 16px !important;
}

.notice-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--oj-border-subtle);

  .meta-divider {
    width: 1px;
    height: 12px;
    background: var(--oj-border-strong);
  }
}

.notice-body {
  :deep(.github-markdown-body) {
    padding: 0 !important;
  }

  :deep(.github-markdown-body > *:last-child) {
    margin-bottom: 0 !important;
  }
}

.notice-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
