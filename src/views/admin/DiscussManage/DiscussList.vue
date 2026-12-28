<template>
  <div class="discuss-manage-container">
    <n-card :bordered="false" title="讨论区策略" class="mb-3">
      <div class="policy-grid">
        <div class="policy-item">
          <div class="policy-meta">
            <span class="policy-title">开启讨论模块</span>
            <span class="policy-desc">关闭后，前台撤下讨论导航、首页卡片、个人中心页签及题面相关讨论（后台仍可管理）。</span>
          </div>
          <n-switch
            :value="policy.discussEnabled"
            :loading="policyLoading"
            @update:value="(v: boolean) => updatePolicy({ discussEnabled: v })"
          />
        </div>
        <div class="policy-item">
          <div class="policy-meta">
            <span class="policy-title">允许添加讨论与评论</span>
            <span class="policy-desc">关闭后，普通用户仅可浏览既有讨论，禁止发布新讨论、回答和评论（管理员不受限制）。</span>
          </div>
          <n-switch
            :value="policy.discussPostingEnabled"
            :disabled="!policy.discussEnabled"
            :loading="policyLoading"
            @update:value="(v: boolean) => updatePolicy({ discussPostingEnabled: v })"
          />
        </div>
      </div>
    </n-card>

    <n-card :bordered="false" title="讨论列表">
      <div class="toolbar">
        <n-input-group class="search-bar">
          <n-input
            v-model:value="searchForm.keyword"
            size="small"
            clearable
            placeholder="搜索标题或发布者..."
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <n-button size="small" type="primary" @click="handleSearch">搜索</n-button>
        </n-input-group>
      </div>

      <n-alert v-if="error" type="error" class="mb-3">
        {{ error }}
        <n-button text @click="fetchDiscussList">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            remote
            :columns="columns"
            :data="discussList"
            :loading="loading"
            :row-key="(row: DiscussItem) => row.id"
            :scroll-x="960"
            striped
          />
        </div>

        <AdminPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.itemCount"
          :page-sizes="[10, 20, 50]"
          unit="条讨论"
          @update:page="pagination.onChange"
          @update:page-size="pagination.onUpdatePageSize"
        />
      </div>
    </n-card>

    <n-modal
      v-model:show="showEditModal"
      preset="card"
      title="编辑讨论"
      :mask-closable="false"
      style="width: min(820px, 92vw)"
    >
      <n-form label-placement="left" label-width="80" size="small">
        <n-form-item label="标题" required>
          <n-input v-model:value="editForm.title" placeholder="请输入标题" />
        </n-form-item>

        <div class="form-grid-2">
          <n-form-item label="状态">
            <n-select v-model:value="editForm.status" :options="statusOptions" placeholder="选择状态" />
          </n-form-item>
          <n-form-item label="所属板块">
            <n-select v-model:value="editForm.category" :options="categoryOptions" placeholder="选择板块" />
          </n-form-item>
        </div>

        <n-form-item v-if="editForm.category === 'Problem'" label="关联题号" required>
          <n-input v-model:value="editForm.problem" placeholder="请输入公开题号" />
        </n-form-item>

        <n-form-item label="内容">
          <div class="editor-wrapper">
            <v-md-editor v-model="editForm.content" height="380px" placeholder="编辑内容..." />
          </div>
        </n-form-item>
      </n-form>

      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showEditModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="editLoading" @click="handleSaveEdit">保存</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import {
  NButton,
  NTag,
  NSpace,
  NPopconfirm,
  NCard,
  NInput,
  NInputGroup,
  NDataTable,
  NModal,
  NForm,
  NFormItem,
  NSelect,
  NSwitch,
  NAlert,
  type DataTableColumns,
} from 'naive-ui'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { useDiscussManage, type DiscussItem } from '@/composables/admin/useDiscussManage'

const {
  loading,
  error,
  policy,
  policyLoading,
  updatePolicy,
  discussList,
  pagination,
  searchForm,
  handleSearch,
  fetchDiscussList,
  showEditModal,
  editLoading,
  editForm,
  openEditModal,
  handleSaveEdit,
  handleDelete,
} = useDiscussManage()

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.itemCount, pagination.pageSize),
)

const statusOptions = [
  { label: '正常', value: 'Normal' },
  { label: '置顶', value: 'Top' },
  { label: '封存', value: 'Closed' },
]

const categoryOptions = [
  { label: '站内事务', value: 'Site' },
  { label: '题目讨论', value: 'Problem' },
]

const columns: DataTableColumns<DiscussItem> = [
  {
    title: '编号',
    key: 'id',
    width: 76,
    align: 'center',
    render: (row) => h('span', { class: 'oj-mono oj-tabular' }, row.id),
  },
  {
    title: '标题',
    key: 'title',
    minWidth: 240,
    className: 'col-title',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          href: '/discuss/' + row.id + (row.status === 'Closed' ? '?manage=1' : ''),
          target: '_blank',
          class: 'oj-link',
        },
        row.title,
      )
    },
  },
  { title: '发布者', key: 'author', width: 130, ellipsis: { tooltip: true } },
  {
    title: '所属板块',
    key: 'category',
    width: 108,
    align: 'center',
    render(row) {
      const isSite = row.category === 'Site'
      return h(
        NTag,
        { type: isSite ? 'warning' : 'info', bordered: false, size: 'small' },
        { default: () => (isSite ? '站内事务' : '题目讨论') },
      )
    },
  },
  {
    title: '发布时间',
    key: 'createTime',
    width: 164,
    render: (row) => h('span', { class: 'oj-tabular' }, row.createTime),
  },
  {
    title: '状态',
    key: 'status',
    width: 84,
    align: 'center',
    render(row) {
      let type: 'default' | 'success' | 'warning' | 'error' = 'default'
      let label = '正常'
      switch (row.status) {
        case 'Top':
          type = 'warning'
          label = '置顶'
          break
        case 'Normal':
          type = 'success'
          label = '正常'
          break
        case 'Closed':
          type = 'error'
          label = '封存'
          break
      }
      return h(NTag, { type, bordered: false, size: 'small' }, { default: () => label })
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 136,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 6 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                secondary: true,
                onClick: () => openEditModal(row),
              },
              { default: () => '编辑' },
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row),
                positiveText: '确定',
                negativeText: '取消',
              },
              {
                trigger: () =>
                  h(
                    NButton,
                    {
                      size: 'tiny',
                      type: 'error',
                      secondary: true,
                    },
                    { default: () => '删除' },
                  ),
                default: () => '确定要删除该讨论吗？',
              },
            ),
          ],
        },
      )
    },
  },
]
</script>

<style scoped lang="less">
.toolbar {
  margin-bottom: 12px;
}

.search-bar {
  width: 300px;
  max-width: 100%;
}

.mb-3 {
  margin-bottom: 12px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 14px;
}

.editor-wrapper {
  width: 100%;
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  overflow: hidden;
}

.policy-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 24px;
}

.policy-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
}

.policy-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.policy-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--oj-text-primary);
}

.policy-desc {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

@media (max-width: 900px) {
  .policy-grid {
    grid-template-columns: 1fr;
  }
}
</style>
