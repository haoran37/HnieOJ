<template>
  <n-modal
    :show="show"
    @update:show="$emit('update:show', $event)"
    preset="card"
    :style="{ width: 'min(820px, calc(100vw - 32px))' }"
    :title="title"
    :auto-focus="false"
  >
    <n-spin :show="loading">
      <n-tabs type="line" animated :default-value="mode === 'source' ? 'source' : 'algorithm'">
        <template #suffix>
          <n-input
            v-model:value="filterKeyword"
            size="small"
            clearable
            placeholder="搜索标签或来源..."
            class="modal-search-input"
          >
            <template #prefix>
              <n-icon><SearchOutline /></n-icon>
            </template>
          </n-input>
        </template>

        <n-tab-pane v-for="cat in filteredTagData" :key="cat.id" :name="cat.id" :tab="cat.name">
          <n-scrollbar style="max-height: 440px">
            <div class="tag-modal-scroll-content">
              <template v-if="cat.groups.length > 0">
                <div v-for="group in cat.groups" :key="group.title" class="tag-group-section">
                  <div class="group-title">{{ group.title }}</div>
                  <div class="tag-options-grid">
                    <n-button
                      v-for="tag in group.tags"
                      :key="tag"
                      size="small"
                      :type="isSelected(tag, cat.id) ? 'primary' : 'default'"
                      :secondary="isSelected(tag, cat.id)"
                      class="tag-option-btn"
                      :class="{ 'is-selected': isSelected(tag, cat.id) }"
                      @click="toggleTag(tag, cat.id)"
                    >
                      {{ tag }}
                    </n-button>
                  </div>
                </div>
              </template>
              <n-empty
                v-else
                size="small"
                :description="filterKeyword.trim() ? '未找到匹配项' : '暂无可选项'"
                class="modal-empty"
              />
            </div>
          </n-scrollbar>
        </n-tab-pane>
      </n-tabs>
    </n-spin>

    <template #footer>
      <div class="modal-footer">
        <div class="footer-left">
          <span class="selected-summary">
            已选 <span class="count oj-mono oj-tabular">{{ selectedCount }}</span> 项
          </span>
          <n-button
            v-if="selectedCount > 0"
            text
            size="small"
            type="primary"
            @click="clearLocalSelection"
          >
            清空
          </n-button>
        </div>

        <div class="footer-right">
          <n-button size="small" @click="$emit('update:show', false)">取消</n-button>
          <n-button type="primary" size="small" @click="handleConfirm">确认选择</n-button>
        </div>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { SearchOutline } from '@vicons/ionicons5'
import { useTags } from '@/composables/useTags'

const props = defineProps<{
  show: boolean
  modelValue?: string | string[] // 用于单模式
  source?: string[] // 用于混合模式
  tags?: string[] // 用于混合模式
  mode: 'algorithm' | 'source' | 'all' // 过滤模式
  multiple?: boolean // 是否多选（仅对单模式有效，混合模式默认多选）
  manage?: boolean
}>()

const emit = defineEmits(['update:show', 'update:modelValue', 'update:source', 'update:tags', 'confirm'])

const { tagData, loading, fetchTags } = useTags(props.manage)

// 本地选中的标签与筛选关键词
const localSelected = ref<string[]>([])
const localSource = ref<string[]>([])
const localTags = ref<string[]>([])
const filterKeyword = ref('')

// 同步 props 到本地
watch(
  () => props.show,
  (val) => {
    if (val) {
      filterKeyword.value = ''
      fetchTags()
      if (props.mode === 'all') {
        localSource.value = [...(props.source || [])]
        localTags.value = [...(props.tags || [])]
      } else if (Array.isArray(props.modelValue)) {
        localSelected.value = [...props.modelValue]
      } else if (props.modelValue) {
        localSelected.value = [props.modelValue]
      } else {
        localSelected.value = []
      }
    }
  },
  { immediate: true },
)

const title = computed(() => {
  if (props.mode === 'source') return '选择来源'
  if (props.mode === 'algorithm') return '选择标签'
  return '筛选条件'
})

const selectedCount = computed(() => {
  if (props.mode === 'all') {
    return localSource.value.length + localTags.value.length
  }
  return localSelected.value.length
})

// 根据 mode 和关键词过滤 tagData（不修改原始数组）
const filteredTagData = computed(() => {
  if (!tagData.value) return []
  const kw = filterKeyword.value.trim().toLowerCase()
  const baseCats =
    props.mode === 'source'
      ? tagData.value.filter((cat) => cat.id === 'source')
      : props.mode === 'algorithm'
        ? tagData.value.filter((cat) => cat.id !== 'source')
        : tagData.value

  return baseCats.map((cat) => {
    const groups = cat.groups
      .map((group) => ({
        title: group.title,
        tags: kw ? group.tags.filter((tag) => tag.toLowerCase().includes(kw)) : group.tags,
      }))
      .filter((group) => group.tags.length > 0)
    return {
      ...cat,
      groups,
    }
  })
})

const isSelected = (tag: string, catId: string) => {
  if (props.mode === 'all') {
    return catId === 'source' ? localSource.value.includes(tag) : localTags.value.includes(tag)
  }
  return localSelected.value.includes(tag)
}

const toggleTag = (tag: string, catId: string) => {
  if (props.mode === 'all') {
    const target = catId === 'source' ? localSource.value : localTags.value
    const index = target.indexOf(tag)
    if (index > -1) target.splice(index, 1)
    else target.push(tag)
  } else if (props.multiple) {
    const index = localSelected.value.indexOf(tag)
    if (index > -1) localSelected.value.splice(index, 1)
    else localSelected.value.push(tag)
  } else {
    localSelected.value = [tag]
  }
}

const clearLocalSelection = () => {
  if (props.mode === 'all') {
    localSource.value = []
    localTags.value = []
  } else {
    localSelected.value = []
  }
}

const handleConfirm = () => {
  if (props.mode === 'all') {
    emit('update:source', localSource.value)
    emit('update:tags', localTags.value)
  } else if (props.multiple) {
    emit('update:modelValue', localSelected.value)
  } else {
    emit('update:modelValue', localSelected.value[0] || '')
  }
  emit('confirm')
  emit('update:show', false)
}
</script>

<style scoped lang="less">
.modal-search-input {
  width: 210px;
  max-width: 44vw;
  margin-bottom: 4px;
}

.tag-modal-scroll-content {
  padding: 6px 14px 4px 0;
}

.tag-group-section {
  margin-bottom: 18px;

  &:last-child {
    margin-bottom: 4px;
  }

  .group-title {
    font-weight: 600;
    font-size: 13.5px;
    color: var(--oj-text-primary);
    margin-bottom: 10px;
    border-left: 3px solid var(--oj-color-primary);
    padding-left: 10px;
    line-height: 1.25;
  }
}

.tag-options-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-option-btn {
  font-weight: 400;

  &:not(.is-selected) {
    --n-border: 1px solid var(--oj-border-color);
    --n-color: var(--oj-bg-muted);
    --n-text-color: var(--oj-text-secondary);
  }

  &.is-selected {
    font-weight: 600;
  }
}

.modal-empty {
  padding: 36px 0;
}

.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;

  .footer-left {
    display: flex;
    align-items: center;
    gap: 10px;

    .selected-summary {
      font-size: 13px;
      color: var(--oj-text-secondary);

      .count {
        font-weight: 600;
        color: var(--oj-text-primary);
        margin: 0 2px;
      }
    }
  }

  .footer-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}
</style>
