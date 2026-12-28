<template>
  <div class="permission-manage">
    <n-card title="权限管理" :bordered="false">
      <template #header-extra>
        <n-space :size="8">
          <n-button size="small" type="primary" @click="openAddModal">
            添加权限用户
          </n-button>
          <n-button
            size="small"
            type="error"
            secondary
            :disabled="selectedUserIds.length === 0"
            @click="handleBatchDelete"
          >
            批量删除权限
          </n-button>
        </n-space>
      </template>

      <n-alert v-if="error" type="error" class="mb-3">
        {{ error }}
        <n-button text @click="fetchPermissionUsers">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            :columns="columns"
            :data="permissionUserList"
            :loading="loading"
            :row-key="(row: PermissionUserItem) => row.uid"
            :checked-row-keys="selectedUserIds"
            :scroll-x="1300"
            @update:checked-row-keys="handleCheck"
          />
        </div>

        <AdminPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.itemCount"
          unit="位成员"
          @update:page="pagination.onChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </n-card>

    <!-- 添加权限模态框 -->
    <n-modal
      v-model:show="showAddModal"
      preset="card"
      title="添加权限用户"
      :mask-closable="false"
      style="width: min(800px, 92vw)"
    >
      <n-space vertical :size="14">
        <n-input-group>
          <n-input
            v-model:value="searchQuery"
            size="small"
            clearable
            placeholder="请输入 UID、账号或姓名搜索"
            @keyup.enter="triggerSearch"
            @clear="triggerSearch"
          />
          <n-button size="small" type="primary" :loading="searchLoading" @click="triggerSearch">
            搜索
          </n-button>
        </n-input-group>

        <n-data-table
          size="small"
          :columns="searchColumns"
          :data="searchResultList"
          :loading="searchLoading"
          :row-key="(row: SearchUserItem) => row.uid"
          :checked-row-keys="selectedSearchUserIds"
          :max-height="300"
          :scroll-x="680"
          @update:checked-row-keys="handleSearchCheck"
        />

        <div class="modal-pager-row">
          <span class="selected-hint oj-tabular">已选 {{ selectedSearchUserIds.length }} 人</span>
          <n-pagination
            :page="searchPagination.page"
            :page-size="searchPagination.pageSize"
            :item-count="searchPagination.itemCount"
            simple
            @update:page="searchPagination.onChange"
          />
        </div>

        <n-form label-placement="left" :label-width="80">
          <n-form-item label="赋予权限" required>
            <n-select
              v-model:value="selectedPermission"
              size="small"
              :options="roleOptions"
              placeholder="请选择权限角色"
            />
          </n-form-item>
          <n-form-item
            v-if="selectedPermission === UserRole.TA || selectedPermission === UserRole.TEACHER"
            label="负责班级"
            style="margin-bottom: 0"
          >
            <n-select
              v-model:value="selectedAddClassIds"
              size="small"
              multiple
              filterable
              clearable
              :consistent-menu-width="false"
              :options="classOptions"
              placeholder="可选：直接绑定负责班级（支持跨学院/年级）"
            />
          </n-form-item>
        </n-form>
      </n-space>

      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showAddModal = false">取消</n-button>
          <n-button
            size="small"
            type="primary"
            :loading="submitting"
            :disabled="selectedSearchUserIds.length === 0 || !selectedPermission"
            @click="handleAddSubmit"
          >
            确认添加
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 编辑权限模态框 -->
    <n-modal
      v-model:show="showEditModal"
      preset="card"
      title="修改用户权限"
      :mask-closable="false"
      style="width: min(500px, 92vw)"
    >
      <n-form label-placement="left" :label-width="80" size="small">
        <n-form-item label="用户">
          <n-input
            :value="`${editForm.name || editForm.username} (${editForm.username}, UID ${editForm.uid})`"
            disabled
          />
        </n-form-item>
        <n-form-item label="权限" required>
          <n-select
            v-model:value="editForm.role"
            :options="roleOptions"
            placeholder="请选择权限"
          />
        </n-form-item>
        <n-form-item
          v-if="editForm.role === UserRole.TA || editForm.role === UserRole.TEACHER"
          label="负责班级"
        >
          <n-select
            v-model:value="editForm.classIds"
            multiple
            filterable
            clearable
            :consistent-menu-width="false"
            :options="classOptions"
            placeholder="选择负责班级（留空表示解绑全部）"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showEditModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="submitting" @click="handleEditSubmit">
            确认修改
          </n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 绑定负责班级模态框 -->
    <n-modal
      v-model:show="showBindModal"
      preset="card"
      title="绑定负责班级"
      :mask-closable="false"
      style="width: min(680px, 92vw)"
    >
      <n-space vertical :size="12">
        <n-alert type="info" :bordered="false">
          当前成员：<strong>{{ bindForm.name || bindForm.username }}</strong>（{{ bindForm.username }}，{{
            getRoleLabel(bindForm.role)
          }}）。支持跨学院、跨年级多选绑定；保存后会立即生效并向该成员发送通知。
        </n-alert>
        <n-transfer
          v-model:value="bindForm.classIds"
          :options="classOptions"
          source-title="可选班级"
          target-title="已绑定班级"
          filterable
          virtual-scroll
          style="height: 360px"
        />
      </n-space>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showBindModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="submitting" @click="handleBindSubmit">
            保存绑定
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script lang="ts" setup>
import { computed, h, onMounted } from 'vue'
import {
  NCard,
  NSpace,
  NButton,
  NDataTable,
  NPagination,
  NModal,
  NInput,
  NInputGroup,
  NSelect,
  NForm,
  NFormItem,
  NTag,
  NTooltip,
  NTransfer,
  NAlert,
} from 'naive-ui'
import type { DataTableColumns } from 'naive-ui'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight, getRoleLabel, getRoleTagType } from '@/utils/adminUi'
import { UserRole } from '@/stores/userStore'
import {
  usePermissionManage,
  type PermissionUserItem,
  type SearchUserItem,
} from '@/composables/admin/usePermissionManage'

const {
  loading,
  error,
  searchLoading,
  submitting,
  showAddModal,
  showEditModal,
  showBindModal,
  classOptions,
  searchQuery,
  searchResultList,
  searchPagination,
  selectedSearchUserIds,
  selectedPermission,
  selectedAddClassIds,
  permissionUserList,
  pagination,
  handlePageSizeChange,
  selectedUserIds,
  editForm,
  bindForm,
  roleOptions,
  fetchPermissionUsers,
  triggerSearch,
  openAddModal,
  handleAddSubmit,
  openEditModal,
  handleEditSubmit,
  openBindModal,
  handleBindSubmit,
  handleDelete,
  handleBatchDelete,
} = usePermissionManage()

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.itemCount, pagination.pageSize),
)

const handleCheck = (rowKeys: (string | number)[]) => {
  selectedUserIds.value = rowKeys.map(String)
}

const handleSearchCheck = (rowKeys: (string | number)[]) => {
  selectedSearchUserIds.value = rowKeys.map(String)
}

onMounted(() => {
  void fetchPermissionUsers()
})

const columns: DataTableColumns<PermissionUserItem> = [
  { type: 'selection' },
  {
    title: 'UID',
    key: 'uid',
    width: 78,
    render(row) {
      return h(
        'a',
        {
          href: `/user/${row.uid}`,
          target: '_blank',
          class: 'oj-link oj-mono oj-tabular',
        },
        row.uid,
      )
    },
  },
  {
    title: '登录账号',
    key: 'username',
    width: 132,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { class: 'oj-mono' }, row.username),
  },
  {
    title: '姓名',
    key: 'name',
    width: 100,
    ellipsis: { tooltip: true },
    render: (row) => row.name || '-',
  },
  { title: '专业班级', key: 'majorClass', width: 120, ellipsis: { tooltip: true }, render: (row) => row.majorClass || '-' },
  { title: '学院', key: 'college', width: 140, ellipsis: { tooltip: true }, render: (row) => row.college || '-' },
  {
    title: '角色',
    key: 'role',
    width: 84,
    align: 'center',
    render(row) {
      return h(
        NTag,
        { size: 'small', type: getRoleTagType(row.role), bordered: false },
        { default: () => getRoleLabel(row.role) },
      )
    },
  },
  {
    title: '负责班级',
    key: 'boundClasses',
    minWidth: 210,
    render(row) {
      if (row.role === UserRole.ADMIN || row.role === UserRole.ROOT) {
        return h('span', { class: 'muted-cell' }, '全局权限')
      }
      if (!row.boundClasses.length) {
        return h('span', { class: 'muted-cell' }, '未绑定')
      }
      const visible = row.boundClasses.slice(0, 2)
      const rest = row.boundClasses.slice(2)
      return h(
        NSpace,
        { size: 4, align: 'center', wrap: false },
        () => [
          ...visible.map((c) =>
            h(NTag, { size: 'small', bordered: false, class: 'class-tag' }, () => c.name),
          ),
          rest.length
            ? h(
                NTooltip,
                null,
                {
                  trigger: () => h(NTag, { size: 'small', bordered: false }, () => `+${rest.length}`),
                  default: () => rest.map((c) => `${c.college} / ${c.grade} / ${c.name}`).join('、'),
                },
              )
            : null,
        ],
      )
    },
  },
  { title: '邮箱', key: 'email', width: 170, ellipsis: { tooltip: true }, render: (row) => row.email || '-' },
  {
    title: '操作',
    key: 'actions',
    width: 196,
    fixed: 'right',
    render(row) {
      const canBind = row.role === UserRole.TA || row.role === UserRole.TEACHER
      return h(NSpace, { size: 6 }, {
        default: () => [
          canBind
            ? h(
                NButton,
                {
                  size: 'tiny',
                  type: 'info',
                  secondary: true,
                  onClick: () => openBindModal(row),
                },
                { default: () => '绑定班级' },
              )
            : null,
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
            NButton,
            {
              size: 'tiny',
              type: 'error',
              secondary: true,
              onClick: () => handleDelete(row),
            },
            { default: () => '删除' },
          ),
        ],
      })
    },
  },
]

const searchColumns: DataTableColumns<SearchUserItem> = [
  { type: 'selection' },
  { title: 'UID', key: 'uid', width: 76, render: (row) => h('span', { class: 'oj-mono oj-tabular' }, row.uid) },
  { title: '登录账号', key: 'username', width: 130, ellipsis: { tooltip: true }, render: (row) => h('span', { class: 'oj-mono' }, row.username) },
  { title: '姓名', key: 'name', width: 100, ellipsis: { tooltip: true }, render: (row) => row.name || '-' },
  { title: '专业班级', key: 'majorClass', width: 120, ellipsis: { tooltip: true }, render: (row) => row.majorClass || '-' },
  { title: '学院', key: 'college', width: 140, ellipsis: { tooltip: true }, render: (row) => row.college || '-' },
  {
    title: '当前角色',
    key: 'role',
    width: 88,
    align: 'center',
    render(row) {
      return h(
        NTag,
        { size: 'small', type: getRoleTagType(row.role), bordered: false },
        { default: () => getRoleLabel(row.role) },
      )
    },
  },
]
</script>

<style scoped lang="less">
.mb-3 {
  margin-bottom: 12px;
}

.modal-pager-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;

  .selected-hint {
    font-size: 13px;
    color: var(--oj-text-secondary);
  }
}

:deep(.muted-cell) {
  color: var(--oj-text-tertiary);
  font-size: 12.5px;
}

:deep(.class-tag) {
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-color);
  color: var(--oj-text-secondary);
}
</style>
