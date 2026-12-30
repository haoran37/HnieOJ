<template>
  <div class="problem-list-container page-shell">
    <div class="problem-filter-card flat-card">
      <div class="filter-body">
        <div class="filter-row inline-form">
          <div class="filter-item">
            <span class="filter-label">筛选条件</span>
            <n-dropdown
              :options="difficultyOptions"
              :render-label="renderDifficultyLabel"
              @select="(_: string | number, option: DropdownOption) => { localSearch.difficulty = String(option.label); triggerSearch() }"
            >
              <n-button
                size="small"
                :type="localSearch.difficulty ? 'primary' : 'default'"
                secondary
                icon-placement="right"
              >
                {{ localSearch.difficulty || '题目难度' }}
                <template #icon>
                  <n-icon><ChevronDown /></n-icon>
                </template>
              </n-button>
            </n-dropdown>
          </div>

          <div class="filter-item">
            <n-button
              size="small"
              :type="localSearch.tags.length + localSearch.source.length > 0 ? 'primary' : 'default'"
              secondary
              @click="showTagModal = true"
            >
              高级筛选 / 标签
            </n-button>
          </div>

          <div class="filter-item keyword-search">
            <span class="filter-label compact">关键词</span>
            <n-input
              v-model:value="localSearch.keyword"
              size="small"
              placeholder="算法、标题或题目编号"
              clearable
              @keydown.enter="triggerSearch"
              @clear="localSearch.keyword = ''; triggerSearch()"
            />
            <n-checkbox
              :checked="localSearch.searchInContent"
              class="content-checkbox"
              @update:checked="toggleContentSearch"
            >
              搜索题面
            </n-checkbox>
          </div>

          <div class="search-action">
            <n-button type="primary" size="small" @click="triggerSearch">
              <template #icon><n-icon><SearchIcon /></n-icon></template>
              搜索
            </n-button>
          </div>
        </div>

        <div class="filter-row selected-tags-row">
          <div class="tags-left">
            <span class="filter-label">已选择</span>
            <div class="tag-container">
              <template v-if="hasActiveFilters">
                <n-tag
                  v-if="localSearch.difficulty"
                  closable
                  size="small"
                  :color="getDifficultyBadgeStyle(localSearch.difficulty)"
                  class="selected-chip difficulty-chip"
                  @close="removeDifficulty"
                >
                  {{ localSearch.difficulty }}
                </n-tag>
                <n-tag
                  v-for="source in localSearch.source"
                  :key="`src-${source}`"
                  closable
                  size="small"
                  :color="neutralChipColor"
                  class="selected-chip"
                  @close="removeSource(source)"
                >
                  来源：{{ source }}
                </n-tag>
                <n-tag
                  v-for="tag in sortedSelectedTags"
                  :key="`tag-${tag}`"
                  closable
                  size="small"
                  :color="neutralChipColor"
                  class="selected-chip"
                  @close="removeTag(tag)"
                >
                  {{ tag }}
                </n-tag>
                <n-button text type="primary" size="tiny" class="clear-btn" @click="clearAll">
                  清空筛选
                </n-button>
              </template>
              <span v-else class="placeholder-text">暂无筛选条件，可在上方筛选或点击列表标签</span>
            </div>
          </div>

          <div class="result-summary">
            共 <span class="count oj-mono oj-tabular">{{ total }}</span> 题
          </div>
        </div>
      </div>
    </div>

    <div class="problem-table-wrapper flat-card oj-paginated-shell">
      <div
        class="oj-paginated-body problem-table-body"
        :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
      >
        <n-data-table
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :row-key="(row: ProblemRow) => row.id"
          :bordered="false"
          :scroll-x="860"
          class="custom-table"
        />
      </div>

      <div class="pagination-bar oj-pagination-footer">
        <n-pagination
          :page="page"
          :page-count="Math.max(1, Math.ceil(total / pageSize))"
          :page-slot="7"
          @update:page="handlePageChange"
        >
          <template #prefix>
            <span class="pagination-prefix">共 {{ total }} 题</span>
          </template>
        </n-pagination>
      </div>
    </div>

    <TagSelectModal
      v-model:show="showTagModal"
      v-model:source="localSearch.source"
      v-model:tags="localSearch.tags"
      mode="all"
      @confirm="triggerSearch"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, h, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronDownOutline as ChevronDown, SearchOutline as SearchIcon } from '@vicons/ionicons5'
import type { DropdownOption } from 'naive-ui'
import { useUserStore } from '@/stores/userStore'
import { useProblemsList } from '@/composables/oj/useProblemsList'
import { levels } from '@/utils/dto'
import { getDefaultDifficultyRating, getDifficultyBadgeStyle } from '@/utils/difficulty'
import { createColumns, sortProblemTags } from '@/utils/problemColumns'
import TagSelectModal from '@/components/TagSelectModal.vue'
import type { ProblemRow, ProblemSearchParams } from '@/types/problem'

const router = useRouter()
const userStore = useUserStore()
const { tableData, loading, total, page, pageSize, updateSearch, handlePageChange, searchParams } =
  useProblemsList()

const showTagModal = ref(false)

const localSearch = reactive<ProblemSearchParams>({ ...searchParams.value })
watch(searchParams, (params) => Object.assign(localSearch, params))

const neutralChipColor = {
  color: 'var(--oj-bg-card)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-strong)',
}

const difficultyOptions = levels.slice(1).map((label, index) => ({ label, key: index + 1 }))

const renderDifficultyLabel = (option: DropdownOption) => {
  const label = String(option.label || '')
  const rating = getDefaultDifficultyRating(label)
  return h(
    'span',
    { style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minWidth: '88px' } },
    [
      h('span', label),
      rating != null
        ? h('span', { class: 'oj-mono oj-tabular', style: { fontSize: '12px', color: 'var(--oj-text-tertiary)' } }, String(rating))
        : null,
    ],
  )
}

const sortedSelectedTags = computed(() => sortProblemTags(localSearch.tags))

const hasActiveFilters = computed(
  () =>
    localSearch.tags.length > 0 ||
    localSearch.source.length > 0 ||
    Boolean(localSearch.difficulty),
)

// Lock container height ONLY when multiple pages exist (total > pageSize) so paging never shifts;
// when total <= pageSize (all rows already visible), never add blank rows.
const tableMinHeight = computed(() =>
  total.value > pageSize ? 46 + pageSize * 48 : 0,
)

function toggleContentSearch(value: boolean) {
  localSearch.searchInContent = value
  triggerSearch()
}

const triggerSearch = () => {
  updateSearch({ ...localSearch })
}

const handleQuickTagClick = (tag: string) => {
  if (localSearch.tags.includes(tag)) {
    localSearch.tags = localSearch.tags.filter((item) => item !== tag)
  } else {
    localSearch.tags = [...localSearch.tags, tag]
  }
  triggerSearch()
}

const columns = createColumns(
  (id) => userStore.getProblemStatus(id),
  (id) => router.push(`/problem/${id}`),
  {
    onTagClick: handleQuickTagClick,
    activeTags: () => localSearch.tags,
  },
)

const removeDifficulty = () => {
  localSearch.difficulty = ''
  triggerSearch()
}

const removeTag = (tag: string) => {
  localSearch.tags = localSearch.tags.filter((item) => item !== tag)
  triggerSearch()
}

const removeSource = (source: string) => {
  localSearch.source = localSearch.source.filter((item) => item !== source)
  triggerSearch()
}

const clearAll = () => {
  localSearch.tags = []
  localSearch.source = []
  localSearch.difficulty = ''
  localSearch.keyword = ''
  localSearch.searchInContent = false
  triggerSearch()
}

</script>

<style scoped lang="less">
.problem-list-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.problem-filter-card {
  .filter-body {
    padding: 14px 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .filter-row {
    display: flex;
    align-items: center;

    .filter-label {
      width: 64px;
      color: var(--oj-text-primary);
      font-size: 13.5px;
      font-weight: 600;
      flex-shrink: 0;

      &.compact {
        width: auto;
        margin-left: 6px;
        color: var(--oj-text-secondary);
        font-weight: 500;
      }
    }
  }

  .inline-form {
    gap: 10px;
    flex-wrap: wrap;

    .filter-item {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .keyword-search {
      flex: 1 1 300px;
      min-width: 260px;

      .n-input {
        flex: 0 1 320px;
        min-width: 180px;
      }

      .content-checkbox {
        flex-shrink: 0;
        white-space: nowrap;
      }
    }

    .search-action {
      margin-left: auto;
      flex-shrink: 0;
    }
  }

  .selected-tags-row {
    justify-content: space-between;
    gap: 12px;
    padding: 8px 12px;
    border-radius: var(--oj-radius-sm);
    background: var(--oj-bg-muted);

    .tags-left {
      display: flex;
      flex: 1;
      align-items: center;
      min-width: 0;
    }

    .tag-container {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;

      .selected-chip {
        font-weight: 400;

        &.difficulty-chip {
          font-weight: 600;
        }
      }

      .clear-btn {
        margin-left: 2px;
      }

      .placeholder-text {
        color: var(--oj-text-tertiary);
        font-size: 13px;
      }
    }

    .result-summary {
      flex-shrink: 0;
      color: var(--oj-text-secondary);
      font-size: 13px;
      white-space: nowrap;

      .count {
        font-weight: 600;
        color: var(--oj-text-primary);
        margin: 0 2px;
      }
    }
  }
}

.problem-table-wrapper {
  overflow: hidden;

  .pagination-bar {
    padding: 12px 18px;
    border-top: 1px solid var(--oj-border-subtle);
  }

  .pagination-prefix {
    color: var(--oj-text-secondary);
    font-size: 13px;
  }
}

:deep(.problem-tag-chip) {
  border-radius: var(--oj-radius-sm);
  transition: border-color 0.16s ease, background-color 0.16s ease, color 0.16s ease;

  &.is-clickable {
    cursor: pointer;

    &:hover {
      border-color: var(--oj-color-primary-border) !important;
      color: var(--oj-color-primary) !important;
      background-color: var(--oj-color-primary-soft) !important;
    }
  }

  &.problem-tag-more {
    color: var(--oj-text-tertiary);
  }
}

@media (max-width: 820px) {
  .problem-filter-card {
    .inline-form {
      .keyword-search {
        min-width: 100%;

        .n-input {
          flex: 1;
        }
      }

      .filter-label.compact {
        margin-left: 0;
      }

      .search-action {
        margin-left: 0;
      }
    }

    .selected-tags-row {
      align-items: flex-start;
      flex-direction: column;
      gap: 8px;
    }
  }
}
</style>
