<template>
  <n-card title="比赛公告" :bordered="false" class="contest-announcements-card">
    <template #header-extra>
      <n-button size="small" type="primary" secondary @click="edit()">新增公告</n-button>
    </template>

    <n-alert v-if="error" type="error" style="margin-bottom: 12px">{{ error }}</n-alert>

    <div v-if="rows?.length" class="announcement-list">
      <div v-for="row in rows" :key="row.id" class="announcement-row">
        <div class="row-main">
          <div class="row-meta">
            <n-tag
              size="small"
              :bordered="false"
              :type="row.published ? 'success' : 'default'"
            >
              {{ row.published ? '已发布' : '草稿' }}
            </n-tag>
            <span v-if="row.created" class="row-time oj-mono oj-tabular">
              {{ formatFullTime(row.created * 1000) }}
            </span>
          </div>
          <div class="row-body">
            <v-md-preview :text="row.body" />
          </div>
        </div>
        <div class="item-actions">
          <n-button size="small" secondary @click="edit(row)">编辑</n-button>
          <n-popconfirm @positive-click="remove(row.id)">
            <template #trigger>
              <n-button size="small" type="error" secondary>删除</n-button>
            </template>
            删除这条比赛公告？
          </n-popconfirm>
        </div>
      </div>
    </div>

    <n-empty v-else-if="!loading" size="small" description="暂无公告" />

    <n-modal
      v-model:show="visible"
      preset="card"
      :title="form.id ? '编辑比赛公告' : '新增比赛公告'"
      :bordered="false"
      style="width: min(640px, 95vw)"
    >
      <n-form label-placement="top" size="small">
        <n-form-item label="正文（支持 Markdown）" required>
          <v-md-editor v-model="form.body" height="260px" placeholder="请输入公告正文" />
        </n-form-item>
        <n-form-item label="公开发布">
          <n-switch v-model:value="form.published" />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button size="small" @click="visible = false">取消</n-button>
          <n-button type="primary" size="small" :loading="busy" @click="save">保存公告</n-button>
        </div>
      </template>
    </n-modal>
  </n-card>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { api, message, useAction, useData } from '@/utils/api'
import { formatFullTime } from '@/composables/useTime'

type Announcement = { id: number; title?: string; body: string; published: boolean; created?: number }
const props = defineProps<{ id: string }>()
const endpoint = () => '/admin/activities/' + encodeURIComponent(props.id) + '/announcements'
const { data: rows, loading, error, reload } = useData<Announcement[]>(endpoint)
const visible = ref(false)
const form = reactive<{ id: number; body: string; published: boolean }>({
  id: 0,
  body: '',
  published: true,
})
const { busy, run } = useAction()

function edit(row?: Announcement) {
  Object.assign(
    form,
    row
      ? { id: row.id, body: row.body, published: row.published }
      : { id: 0, body: '', published: true },
  )
  visible.value = true
}

function save() {
  if (!form.body.trim()) {
    message.warning('请输入公告正文')
    return
  }
  run(async () => {
    const { id, body, published } = form
    await api(endpoint() + (id ? '/' + id : ''), { title: '', body: body.trim(), published }, id ? 'PUT' : 'POST')
    visible.value = false
    await reload()
  }, '公告已保存')
}

function remove(id: number) {
  run(async () => {
    await api(endpoint() + '/' + id, undefined, 'DELETE')
    await reload()
  }, '公告已删除')
}
</script>

<style scoped lang="less">
.contest-announcements-card {
  border-radius: var(--oj-radius-md);
}

.announcement-list {
  display: flex;
  flex-direction: column;
}

.announcement-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid var(--oj-border-subtle);

  &:first-child {
    padding-top: 4px;
  }

  &:last-child {
    border-bottom: none;
    padding-bottom: 4px;
  }
}

.row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.row-meta {
  display: flex;
  align-items: center;
  gap: 10px;

  .row-time {
    font-size: 12px;
    color: var(--oj-text-tertiary);
  }
}

.row-body {
  min-width: 0;

  :deep(.github-markdown-body) {
    padding: 0 !important;
  }
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  white-space: nowrap;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
