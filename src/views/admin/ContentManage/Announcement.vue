<template>
  <div class="announcement-page">
    <n-space vertical :size="16">
      <n-card :bordered="false" title="公告管理">
        <template #header-extra>
          <n-button size="small" type="primary" @click="openCreateModal">
            <template #icon><n-icon><AddOutline /></n-icon></template>
            新建公告
          </n-button>
        </template>

        <n-space :size="8" align="center" wrap class="filters">
          <n-input
            v-model:value="keyword"
            size="small"
            placeholder="搜索公告标题"
            clearable
            style="width: 240px"
            @keyup.enter="search"
            @clear="search"
          />
          <n-select
            v-model:value="state"
            size="small"
            :options="publicationOptions"
            style="width: 124px"
          />
          <n-button size="small" type="primary" secondary @click="search">搜索</n-button>
        </n-space>

        <n-alert v-if="error" type="error" class="mb-3">
          {{ error }}
          <n-button text @click="refresh">重试</n-button>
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
              :data="generalAnnouncements"
              :loading="loading"
              :row-key="(row: GeneralAnnouncement) => row.id"
              :scroll-x="1100"
            />
          </div>

          <AdminPagination
            :page="pagination.page"
            :page-size="pagination.pageSize"
            :total="pagination.itemCount"
            :page-sizes="[5, 10, 20, 50]"
            unit="条公告"
            @update:page="pagination.onChange"
            @update:page-size="pagination.onUpdatePageSize"
          />
        </div>
      </n-card>

      <n-card :bordered="false" title="新用户欢迎页配置">
        <template #header-extra>
          <n-switch v-model:value="newUserConfig.enabled">
            <template #checked>功能已开启</template>
            <template #unchecked>功能已关闭</template>
          </n-switch>
        </template>

        <div class="new-user-section">
          <n-alert type="info" show-icon class="mb-3" :bordered="false">
            开启后，新注册的用户在首次登录时，系统将自动弹出此欢迎公告。
          </n-alert>

          <n-form label-placement="top" size="small">
            <n-form-item label="公告内容">
              <div class="editor-wrapper" :class="{ 'is-disabled': !newUserConfig.enabled }">
                <v-md-editor
                  v-model="newUserConfig.content"
                  height="260px"
                  :mode="newUserConfig.enabled ? 'editable' : 'preview'"
                  placeholder="支持 Markdown 语法..."
                />
              </div>
            </n-form-item>

            <n-form-item label="交互设置">
              <n-space align="center" :size="8">
                <span>强制确认：</span>
                <n-switch v-model:value="newUserConfig.requireRead" :disabled="!newUserConfig.enabled" />
                <span class="tip-text">（开启后，用户必须点击“确认”按钮才能关闭弹窗）</span>
              </n-space>
            </n-form-item>

            <div class="form-footer">
              <n-button
                size="small"
                type="primary"
                :loading="savingConfig"
                @click="saveNewUserConfig"
              >
                保存配置
              </n-button>
            </div>
          </n-form>
        </div>
      </n-card>
    </n-space>

    <n-modal
      v-model:show="showModal"
      preset="card"
      :title="modalTitle"
      :mask-closable="false"
      style="width: min(860px, 94vw)"
    >
      <n-form
        :model="formModel"
        :disabled="submitting"
        label-placement="left"
        label-width="80"
        size="small"
      >
        <n-form-item label="公告标题" path="title" required>
          <n-input v-model:value="formModel.title" placeholder="请输入标题" />
        </n-form-item>

        <n-form-item label="公告类型" path="type">
          <n-radio-group v-model:value="formModel.type" size="small">
            <n-radio-button value="NORMAL">普通通知</n-radio-button>
            <n-radio-button value="MAINTENANCE">系统维护</n-radio-button>
            <n-radio-button value="CONTEST">比赛相关</n-radio-button>
          </n-radio-group>
        </n-form-item>

        <div class="switch-grid">
          <n-form-item v-if="modalMode === 'create'" label="公开发布">
            <n-switch v-model:value="formModel.published" />
          </n-form-item>
          <n-form-item label="置顶展示">
            <n-switch v-model:value="formModel.pinned" />
          </n-form-item>
          <n-form-item label="强制确认" path="requireRead">
            <n-switch v-model:value="formModel.requireRead" />
          </n-form-item>
        </div>

        <n-form-item label="展示时间">
          <div class="time-range-field">
            <n-date-picker
              :value="formModel.timeRange"
              type="datetimerange"
              clearable
              start-placeholder="开始展示时间"
              end-placeholder="停止展示时间"
              :shortcuts="timeShortcuts"
              style="width: 100%"
              @update:value="onTimeRangeChange"
            />
            <span v-if="hasLegacySingleBound" class="legacy-time-hint">
              原公告为单侧时间限制（开始：{{
                formModel.legacyStartTime ? formatFullTime(formModel.legacyStartTime) : '立即'
              }}，结束：{{
                formModel.legacyEndTime ? formatFullTime(formModel.legacyEndTime) : '不限'
              }}），重新选择时间范围可覆盖；留空则保持原设置。
            </span>
          </div>
        </n-form-item>

        <n-form-item label="内容" path="content" required>
          <div class="editor-wrapper">
            <v-md-editor
              v-model="formModel.content"
              height="340px"
              placeholder="支持 Markdown 语法..."
            />
          </div>
        </n-form-item>

        <ContentAttachments v-if="formModel.id && showModal" :post-id="String(formModel.id)" editable />
        <div v-else-if="modalMode === 'create'" class="attachment-hint">
          提示：保存公告后可在编辑弹窗中上传 PDF / 图片附件。
        </div>
      </n-form>

      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="showModal = false">取消</n-button>
          <n-button size="small" type="primary" :loading="submitting" @click="handleSubmit">保存</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import ContentAttachments from '@/components/ContentAttachments.vue'
import { computed, h } from 'vue'
import { NTag, NButton, NSpace, NPopconfirm, NSwitch, type DataTableColumns } from 'naive-ui'
import { AddOutline, CreateOutline, TrashOutline } from '@vicons/ionicons5'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { useAnnouncement, type GeneralAnnouncement } from '@/composables/admin/useAnnouncement'
import { publicationOptions } from '@/composables/admin/useContentList'
import { formatFullTime } from '@/composables/useTime'

const {
  loading,
  submitting,
  pagination,
  keyword,
  state,
  search,
  error,
  refresh,
  savingConfig,
  showModal,
  modalMode,
  newUserConfig,
  generalAnnouncements,
  formModel,
  hasLegacySingleBound,
  onTimeRangeChange,
  openCreateModal,
  handleEdit,
  toggleActive,
  handleSubmit,
  handleDelete,
  saveNewUserConfig,
  getStatus,
} = useAnnouncement()

const modalTitle = computed(() => (modalMode.value === 'create' ? '新建公告' : '编辑公告'))

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.value.itemCount, pagination.value.pageSize),
)

const timeShortcuts = {
  未来24小时: (): [number, number] => {
    const now = Date.now()
    return [now, now + 24 * 3600 * 1000]
  },
  未来7天: (): [number, number] => {
    const now = Date.now()
    return [now, now + 7 * 24 * 3600 * 1000]
  },
  未来30天: (): [number, number] => {
    const now = Date.now()
    return [now, now + 30 * 24 * 3600 * 1000]
  },
}

const columns: DataTableColumns<GeneralAnnouncement> = [
  {
    title: '标题',
    key: 'title',
    width: 220,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          href: `/announcements/${row.id}`,
          target: '_blank',
          class: 'oj-link',
        },
        row.title,
      )
    },
  },
  {
    title: '类型',
    key: 'type',
    width: 80,
    align: 'center',
    render(row) {
      const map: Record<string, string> = { NORMAL: '普通', MAINTENANCE: '维护', CONTEST: '比赛' }
      return h(NTag, { bordered: false, size: 'small' }, () => map[row.type] || row.type)
    },
  },
  {
    title: '置顶',
    key: 'pinned',
    width: 72,
    align: 'center',
    render(row) {
      return h(
        NTag,
        { bordered: false, size: 'small', type: row.pinned ? 'warning' : 'default' },
        () => (row.pinned ? '置顶' : '普通'),
      )
    },
  },
  {
    title: '强制确认',
    key: 'requireRead',
    width: 112,
    align: 'center',
    render(row) {
      if (!row.requireRead) return h('span', { class: 'muted-cell' }, '-')
      return h(
        NTag,
        { bordered: false, size: 'small', type: 'info' },
        () => `已确认 ${row.ackCount} 人`,
      )
    },
  },
  {
    title: '生效时间范围',
    key: 'time',
    width: 220,
    render(row) {
      if (!row.startTime && !row.endTime) return '不限时段'
      return h('div', { class: 'time-cell' }, [
        h('div', { class: 'time-row' }, [
          h('span', { class: 'time-label' }, '开始'),
          h(
            'span',
            { class: 'time-value oj-tabular' },
            row.startTime ? formatFullTime(row.startTime) : '立即',
          ),
        ]),
        h('div', { class: 'time-row' }, [
          h('span', { class: 'time-label' }, '结束'),
          h(
            'span',
            { class: 'time-value oj-tabular' },
            row.endTime ? formatFullTime(row.endTime) : '不限',
          ),
        ]),
      ])
    },
  },
  {
    title: '状态',
    key: 'status',
    width: 84,
    align: 'center',
    render(row) {
      const status = getStatus(row)
      return h(NTag, { type: status.type, bordered: false, size: 'small' }, () => status.label)
    },
  },
  {
    title: '更新时间',
    key: 'updateTime',
    width: 160,
    render(row) {
      return h('span', { class: 'oj-tabular' }, formatFullTime(row.updateTime))
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 148,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { align: 'center', size: 6 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                secondary: true,
                disabled: submitting.value,
                type: row.isDisabled ? 'success' : 'warning',
                onClick: () => toggleActive(row),
              },
              () => (row.isDisabled ? '发布' : '下线'),
            ),
            h(
              NButton,
              {
                size: 'tiny',
                secondary: true,
                type: 'primary',
                'aria-label': '编辑公告',
                onClick: () => handleEdit(row),
              },
              { icon: () => h(CreateOutline) },
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row.id),
              },
              {
                trigger: () =>
                  h(
                    NButton,
                    { size: 'tiny', secondary: true, type: 'error', 'aria-label': '删除公告' },
                    { icon: () => h(TrashOutline) },
                  ),
                default: () => '确定删除吗？',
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
.filters {
  margin-bottom: 12px;
}

.mb-3 {
  margin-bottom: 12px;
}

.tip-text {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}

.form-footer {
  display: flex;
  justify-content: flex-end;
}

.switch-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0 28px;
}

.time-range-field {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.legacy-time-hint {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.editor-wrapper {
  width: 100%;
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  overflow: hidden;

  &.is-disabled {
    opacity: 0.72;
  }
}

.attachment-hint {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
  padding-left: 80px;
}

:deep(.muted-cell) {
  color: var(--oj-text-tertiary);
}

:deep(.time-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12.5px;

  .time-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .time-label {
    color: var(--oj-text-tertiary);
    flex-shrink: 0;
  }

  .time-value {
    color: var(--oj-text-secondary);
  }
}
</style>
