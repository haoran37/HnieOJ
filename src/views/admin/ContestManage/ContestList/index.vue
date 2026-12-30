<template>
  <div class="contest-list-container">
    <n-card :bordered="false" title="比赛列表">
      <template #header-extra>
        <n-button size="small" type="primary" @click="router.push({ name: 'AdminContestAdd' })">
          添加比赛
        </n-button>
      </template>

      <div class="toolbar">
        <n-input-group class="search-bar">
          <n-input
            v-model:value="searchKeyword"
            size="small"
            clearable
            placeholder="搜索比赛..."
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <n-button size="small" type="primary" @click="handleSearch">搜索</n-button>
        </n-input-group>
        <n-space :size="8" align="center">
          <span v-if="selected.length" class="selected-count oj-tabular">已选 {{ selected.length }} 项</span>
          <n-button
            size="small"
            secondary
            :disabled="loading || !selected.length"
            @click="publishSelected(true)"
          >
            批量发布
          </n-button>
          <n-button
            size="small"
            secondary
            :disabled="loading || !selected.length"
            @click="publishSelected(false)"
          >
            批量撤下
          </n-button>
        </n-space>
      </div>

      <n-alert v-if="error" type="error" class="mb-3">
        {{ error }}
        <n-button text @click="fetchContests">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          ref="tableWrapRef"
          class="oj-paginated-body contest-table-wrap"
          :class="{
            'can-scroll-x': canScrollX,
            'is-scrolled-left': canScrollLeft,
            'is-scrolled-right': canScrollRight,
          }"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            size="small"
            remote
            :columns="tableColumns"
            v-model:checked-row-keys="selected"
            :data="tableData"
            :loading="loading"
            :row-key="(row) => row.id"
            :scroll-x="1660"
            :scrollbar-props="{ trigger: 'none' }"
            class="contest-table"
          />
        </div>

        <AdminPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.itemCount"
          :page-sizes="[10, 20, 50]"
          unit="场比赛"
          @update:page="pagination.onChange"
          @update:page-size="pagination.onUpdatePageSize"
        />
      </div>
    </n-card>
  </div>
</template>

<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  NAlert,
  NCard,
  NButton,
  NSpace,
  NInput,
  NInputGroup,
  NDataTable,
  type DataTableColumns,
} from 'naive-ui'
import AdminPagination from '@/components/admin/AdminPagination.vue'
import { calcTableMinHeight } from '@/utils/adminUi'
import { useContestList } from '@/composables/admin/useContestManage'
import { useBulkActivityPublication } from '@/composables/admin/activity'

const router = useRouter()
const { loading, error, tableData, pagination, columns, searchKeyword, handleSearch, fetchContests } =
  useContestList()
const { selected, publishSelected } = useBulkActivityPublication('比赛', tableData, loading, fetchContests)

const tableColumns = computed<DataTableColumns<any>>(() => [
  { type: 'selection', width: 44, fixed: 'left' },
  ...columns,
])

const tableMinHeight = computed(() =>
  calcTableMinHeight(pagination.itemCount, pagination.pageSize),
)

const tableWrapRef = ref<HTMLElement | null>(null)
const canScrollX = ref(false)
const canScrollLeft = ref(false)
const canScrollRight = ref(false)

let scrollEl: HTMLElement | null = null
let resizeObserver: ResizeObserver | null = null

function updateScrollState() {
  if (!scrollEl) {
    canScrollX.value = false
    canScrollLeft.value = false
    canScrollRight.value = false
    return
  }
  const { scrollLeft, scrollWidth, clientWidth } = scrollEl
  const maxScroll = Math.max(0, scrollWidth - clientWidth)
  canScrollX.value = maxScroll > 2
  canScrollLeft.value = scrollLeft > 2
  canScrollRight.value = maxScroll - scrollLeft > 2
}

function bindScrollContainer() {
  const el = tableWrapRef.value?.querySelector('.n-scrollbar-container') as HTMLElement | null
  if (el !== scrollEl) {
    scrollEl?.removeEventListener('scroll', updateScrollState)
    scrollEl = el
    scrollEl?.addEventListener('scroll', updateScrollState, { passive: true })
  }
  updateScrollState()
}

watch([tableData, loading], async () => {
  await nextTick()
  bindScrollContainer()
})

onMounted(async () => {
  await fetchContests()
  await nextTick()
  bindScrollContainer()
  if (typeof ResizeObserver !== 'undefined' && tableWrapRef.value) {
    resizeObserver = new ResizeObserver(() => {
      bindScrollContainer()
    })
    resizeObserver.observe(tableWrapRef.value)
  }
  window.addEventListener('resize', updateScrollState, { passive: true })
})

onBeforeUnmount(() => {
  scrollEl?.removeEventListener('scroll', updateScrollState)
  resizeObserver?.disconnect()
  window.removeEventListener('resize', updateScrollState)
})
</script>

<style scoped lang="less">
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.search-bar {
  width: 280px;
  max-width: 100%;
}

.mb-3 {
  margin-bottom: 12px;
}

.selected-count {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}

.contest-table-wrap {
  position: relative;

  &.can-scroll-x :deep(.n-scrollbar-container .n-scrollbar-content) {
    padding-bottom: 8px;
  }

  :deep(.n-scrollbar-rail--horizontal) {
    height: 5px;
    bottom: 1px;
    background: transparent;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.16s ease;
  }

  :deep(.n-scrollbar-rail--horizontal .n-scrollbar-rail__scrollbar) {
    height: 4px;
    top: 0.5px;
    border-radius: 999px;
    background: var(--oj-border-strong);
    transition: background-color 0.16s ease;
  }

  &:hover,
  &:focus-within {
    :deep(.n-scrollbar-rail--horizontal) {
      opacity: 1;
      pointer-events: auto;
    }
  }

  :deep(.n-scrollbar-rail--horizontal:hover .n-scrollbar-rail__scrollbar) {
    background: var(--oj-text-tertiary);
  }

  &.is-scrolled-left {
    :deep(.n-data-table-th--fixed-left),
    :deep(.n-data-table-td--fixed-left) {
      z-index: 3;
    }

    :deep(.n-data-table-td--fixed-left:nth-child(2)),
    :deep(.n-data-table-th--fixed-left:nth-child(2)),
    :deep(.n-data-table-td--last-left-fixed),
    :deep(.n-data-table-th--last-left-fixed) {
      box-shadow: 6px 0 10px -6px rgba(15, 23, 42, 0.2);
    }
  }

  &.is-scrolled-right {
    :deep(.n-data-table-td--fixed-right),
    :deep(.n-data-table-th--fixed-right) {
      box-shadow: -6px 0 10px -6px rgba(15, 23, 42, 0.2);
    }
  }
}

html[data-theme='dark'] {
  .contest-table-wrap {
    &.is-scrolled-left {
      :deep(.n-data-table-td--fixed-left:nth-child(2)),
      :deep(.n-data-table-th--fixed-left:nth-child(2)),
      :deep(.n-data-table-td--last-left-fixed),
      :deep(.n-data-table-th--last-left-fixed) {
        box-shadow: 6px 0 12px -4px rgba(0, 0, 0, 0.55);
      }
    }

    &.is-scrolled-right {
      :deep(.n-data-table-td--fixed-right),
      :deep(.n-data-table-th--fixed-right) {
        box-shadow: -6px 0 12px -4px rgba(0, 0, 0, 0.55);
      }
    }
  }
}
</style>
