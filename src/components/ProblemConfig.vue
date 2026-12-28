<template>
  <div class="problem-config-container">
    <n-form-item
      label="添加题目"
      label-placement="left"
      label-width="100px"
      :show-label="true"
    >
      <div class="add-row">
        <n-input-group class="add-input-group">
          <n-input
            :value="modelValue"
            @update:value="$emit('update:modelValue', $event)"
            placeholder="请输入题目 Display ID（如 P1001、H1000）"
            @keyup.enter="$emit('add')"
          />
          <n-button type="primary" @click="$emit('add')" :loading="loading">
            <template #icon><n-icon><AddOutline /></n-icon></template>
            添加
          </n-button>
        </n-input-group>
        <n-button v-if="enablePicker" secondary @click="openPicker">
          <template #icon><n-icon><SearchOutline /></n-icon></template>
          从题库选择
        </n-button>
      </div>
    </n-form-item>

    <div class="problem-list-wrapper">
      <div class="custom-table-header">
        <div class="col pid">PID</div>
        <div class="col title">题目名称</div>
        <div class="col difficulty">难度</div>
        <div class="col actions">操作</div>
      </div>
      <transition-group name="list" tag="div" class="custom-table-body">
        <div v-for="(problem, index) in problems" :key="problem.problemId" class="custom-table-row">
          <div class="col pid">{{ problem.problemId }}</div>
          <div class="col title">
            <a :href="`/problem/${problem.problemId}`" target="_blank" class="problem-link">{{ problem.title }}</a>
            <n-space v-if="editableLabels" size="small">
              <n-input v-model:value="problem.displayId" size="small" placeholder="自定义题号" :maxlength="30" />
              <n-input v-model:value="problem.displayTitle" size="small" placeholder="自定义题名" :maxlength="200" />
            </n-space>
          </div>
          <div class="col difficulty">
            <n-tag :color="getDiffStyle(problem.difficulty)" size="small" style="font-weight: 600">
              {{ getDiffLabel(problem.difficulty) }}
            </n-tag>
          </div>
          <div class="col actions">
            <n-space>
              <n-button size="tiny" secondary circle :disabled="index === 0" @click="$emit('moveUp', index)">
                <template #icon><n-icon><ArrowUpOutline /></n-icon></template>
              </n-button>
              <n-button size="tiny" secondary circle :disabled="index === problems.length - 1" @click="$emit('moveDown', index)">
                <template #icon><n-icon><ArrowDownOutline /></n-icon></template>
              </n-button>
              <n-button size="tiny" type="error" secondary circle @click="$emit('remove', index)">
                <template #icon><n-icon><TrashOutline /></n-icon></template>
              </n-button>
            </n-space>
          </div>
        </div>
      </transition-group>
      <div v-if="problems.length === 0" class="empty-text">暂无题目</div>
    </div>

    <n-modal
      v-if="enablePicker"
      v-model:show="pickerVisible"
      preset="card"
      title="从题库选择题目"
      :bordered="false"
      style="width: 760px; max-width: calc(100vw - 32px)"
    >
      <div class="picker-search-bar">
        <n-input
          v-model:value="pickerQuery"
          size="small"
          clearable
          placeholder="搜索 Display ID（如 P1001、H1000）、标题或标签"
          @keydown.enter="handlePickerSearch"
          @clear="handlePickerSearch"
        >
          <template #prefix><n-icon><SearchOutline /></n-icon></template>
        </n-input>
        <n-button size="small" type="primary" :loading="pickerLoading" @click="handlePickerSearch">
          搜索
        </n-button>
      </div>

      <n-data-table
        remote
        size="small"
        :columns="pickerColumns"
        :data="pickerRows"
        :loading="pickerLoading"
        :row-key="(row: ProblemRow) => row.id"
        :checked-row-keys="checkedKeys"
        :pagination="pickerPagination"
        :max-height="360"
        :bordered="true"
        @update:checked-row-keys="handleCheckedKeysChange"
      />

      <template #footer>
        <div class="picker-footer">
          <span class="picker-count oj-tabular">已选 {{ selectedMap.size }} 题</span>
          <div class="picker-footer-actions">
            <n-button size="small" @click="pickerVisible = false">取消</n-button>
            <n-button
              size="small"
              type="primary"
              :disabled="selectedMap.size === 0"
              @click="confirmPicker"
            >
              添加所选题目
            </n-button>
          </div>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, h, reactive, ref } from 'vue'
import { AddOutline, ArrowUpOutline, ArrowDownOutline, SearchOutline, TrashOutline } from '@vicons/ionicons5'
import {
  NButton,
  NDataTable,
  NFormItem,
  NIcon,
  NInput,
  NInputGroup,
  NModal,
  NSpace,
  NTag,
  type DataTableColumns,
  type DataTableRowKey,
} from 'naive-ui'
import { loadData, pageData } from '@/utils/api'
import { getDifficultyBadgeStyle } from '@/utils/difficulty'
import { levels, type ProblemRow } from '@/utils/dto'

const props = defineProps<{
  problems: any[]
  loading: boolean
  modelValue: string
  showLabel?: boolean
  editableLabels?: boolean
  enablePicker?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'add'): void
  (e: 'remove', index: number): void
  (e: 'moveUp', index: number): void
  (e: 'moveDown', index: number): void
  (e: 'pick', rows: Array<{ id: string; title: string; difficulty: number }>): void
}>()

const LEGACY_DIFF_MAP: Record<string, string> = { Low: '简单', Mid: '中等', High: '困难' }

const getDiffLabel = (diff: string) => LEGACY_DIFF_MAP[diff] || diff || '未知'

const getDiffStyle = (diff: string) => getDifficultyBadgeStyle(getDiffLabel(diff))

const pickerVisible = ref(false)
const pickerLoading = ref(false)
const pickerQuery = ref('')
const pickerRows = ref<ProblemRow[]>([])
const selectedMap = ref<Map<string, ProblemRow>>(new Map())

const existingSet = computed(() => new Set(props.problems.map((p) => String(p.problemId))))
const checkedKeys = computed(() => Array.from(selectedMap.value.keys()))

const pickerPagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  onChange: (page: number) => {
    pickerPagination.page = page
    void fetchPickerRows()
  },
})

const pickerColumns = computed<DataTableColumns<ProblemRow>>(() => [
  {
    type: 'selection',
    disabled: (row) => existingSet.value.has(row.id),
  },
  {
    title: '题号',
    key: 'id',
    width: 108,
    render: (row) => h('span', { class: 'oj-mono' }, row.id),
  },
  {
    title: '题目名称',
    key: 'title',
    ellipsis: { tooltip: true },
  },
  {
    title: '难度',
    key: 'difficulty',
    width: 78,
    align: 'center',
    render: (row) => {
      const label = getDiffLabel(levels[row.difficulty] || '')
      return h(
        NTag,
        { size: 'small', color: getDiffStyle(label), style: { fontWeight: 600 } },
        { default: () => label },
      )
    },
  },
  {
    title: '可见性',
    key: 'public',
    width: 76,
    align: 'center',
    render: (row) =>
      h(
        NTag,
        { size: 'small', type: row.public ? 'success' : 'default', bordered: false },
        { default: () => (row.public ? '公开' : '私有') },
      ),
  },
  {
    title: '状态',
    key: 'addedState',
    width: 76,
    align: 'center',
    render: (row) =>
      existingSet.value.has(row.id)
        ? h('span', { style: 'font-size: 12px; color: var(--oj-text-tertiary);' }, '已添加')
        : '—',
  },
])

function fetchPickerRows() {
  return loadData(pickerLoading, async () => {
    const q = pickerQuery.value.trim()
    const data = await pageData<ProblemRow>('/admin/problems', {
      q,
      page: pickerPagination.page,
      size: pickerPagination.pageSize,
    })
    pickerRows.value = data.rows
    pickerPagination.itemCount = data.total
  })
}

function openPicker() {
  selectedMap.value = new Map()
  pickerQuery.value = ''
  pickerPagination.page = 1
  pickerVisible.value = true
  void fetchPickerRows()
}

function handlePickerSearch() {
  pickerPagination.page = 1
  void fetchPickerRows()
}

function handleCheckedKeysChange(keys: DataTableRowKey[]) {
  const next = new Map(selectedMap.value)
  const keySet = new Set(keys.map(String))
  for (const row of pickerRows.value) {
    if (keySet.has(row.id) && !existingSet.value.has(row.id)) {
      next.set(row.id, row)
    } else if (!keySet.has(row.id)) {
      next.delete(row.id)
    }
  }
  selectedMap.value = next
}

function confirmPicker() {
  const rows = Array.from(selectedMap.value.values()).map((r) => ({
    id: r.id,
    title: r.title,
    difficulty: r.difficulty,
  }))
  emit('pick', rows)
  pickerVisible.value = false
}
</script>

<style scoped lang="less">
.problem-config-container {
  .add-row {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;

    .add-input-group {
      flex: 1;
      max-width: 420px;
    }
  }

  .problem-list-wrapper {
    margin-bottom: 24px;
    padding-left: 100px;
  }

  .custom-table-header {
    display: flex;
    padding: 9px 16px;
    background-color: var(--oj-bg-muted);
    border: 1px solid var(--oj-border-color);
    border-radius: var(--oj-radius-sm) var(--oj-radius-sm) 0 0;
    font-weight: 600;
    font-size: 13px;
    color: var(--oj-text-secondary);
  }

  .custom-table-row {
    display: flex;
    padding: 9px 16px;
    border: 1px solid var(--oj-border-color);
    border-top: 0;
    align-items: center;
    background-color: var(--oj-bg-card);
  }

  .col {
    padding: 0 8px;

    &.pid {
      width: 100px;
      color: var(--oj-text-primary);
      font-family: var(--oj-font-mono);
    }
    &.title {
      flex: 1;
      min-width: 200px;
    }
    &.difficulty {
      width: 100px;
    }
    &.actions {
      width: 150px;
    }
  }

  .problem-link {
    color: var(--oj-color-primary);
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  .empty-text {
    padding: 20px;
    text-align: center;
    color: var(--oj-text-tertiary);
    border: 1px solid var(--oj-border-color);
    border-top: 0;
    border-radius: 0 0 var(--oj-radius-sm) var(--oj-radius-sm);
  }

  .list-move,
  .list-enter-active,
  .list-leave-active {
    transition: all 0.3s ease;
  }

  .list-enter-from,
  .list-leave-to {
    opacity: 0;
    transform: translateX(20px);
  }

  .list-leave-active {
    position: absolute;
    width: 100%;
    max-width: 800px;
    box-sizing: border-box;
  }
}

.picker-search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.picker-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  .picker-count {
    font-size: 13px;
    color: var(--oj-text-secondary);
  }

  .picker-footer-actions {
    display: flex;
    gap: 8px;
  }
}
</style>
