<template>
  <BoardCard title="公告" class="announcement-card">
    <template #icon>
      <n-icon :size="20"><MegaphoneIcon /></n-icon>
    </template>

    <template #extra>
      <n-button
        text
        size="small"
        type="primary"
        aria-label="View all 公告"
        @click="$router.push('/announcements')"
      >
        查看全部 →
      </n-button>
    </template>

    <div class="oj-paginated-shell">
      <div
        class="oj-paginated-body announcement-table-body"
        :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
      >
        <n-data-table
          class="announcement-table"
          :bordered="false"
          :columns="columns"
          remote
          :data="announcements"
          :loading="loading"
          :pagination="false"
          :row-key="(row: AnnouncementItem) => row.id"
          size="small"
        />
      </div>

      <div class="oj-pagination-footer announcement-pagination">
        <n-pagination
          v-model:page="page"
          v-model:page-size="pageSize"
          :item-count="Math.max(total, 1)"
          :page-sizes="[3, 5, 7]"
          show-size-picker
          size="small"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </div>
  </BoardCard>
</template>

<script lang="ts" setup name="AnnouncementCard">
import { h, computed } from 'vue'
import { useRouter } from 'vue-router'
import { MegaphoneOutline as MegaphoneIcon } from '@vicons/ionicons5'
import BoardCard from '@/components/BoardCard.vue'
import { useAnnouncementList, type AnnouncementItem } from '@/composables/oj/useAnnouncementList'

const router = useRouter()
const { loading, announcements, total, page, pageSize } = useAnnouncementList('', 3)

// Lock container height ONLY when multiple pages exist (total > pageSize) so paging never shifts;
// when total <= pageSize (all rows already visible), never add blank rows even if pageSize increases.
const tableMinHeight = computed(() =>
  total.value > pageSize.value ? 42 + pageSize.value * 41 : 0,
)

const handlePageSizeChange = (size: number) => {
  pageSize.value = size
  page.value = 1
}

const columns = [
  {
    title: '标题',
    key: 'title',
    ellipsis: { tooltip: true },
    render(row: AnnouncementItem) {
      return h(
        'a',
        {
          href: `/announcements/${row.id}`,
          class: 'oj-link announcement-link',
          onClick: (e: MouseEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            router.push(`/announcements/${row.id}`)
          },
        },
        row.title,
      )
    },
  },
  {
    title: '发布日期',
    key: 'createTime',
    width: 120,
    align: 'right' as const,
    render: (row: AnnouncementItem) =>
      h(
        'span',
        { class: 'oj-mono oj-tabular', style: { fontSize: '13.5px', color: 'var(--oj-text-secondary)' } },
        row.createTime,
      ),
  },
]
</script>

<style scoped lang="less">
.announcement-card {
  :deep(.card-content) {
    padding: 12px 18px 14px;
  }
}

.announcement-table-body {
  display: flex;
  flex-direction: column;
}

:deep(.announcement-table) {
  .n-data-table-th {
    font-size: 15px;
    font-weight: 700;
    color: var(--oj-text-primary);
    height: 42px;
    padding: 8px 10px;
  }

  .n-data-table-td {
    font-size: 14.5px;
    height: 41px;
    padding: 8px 10px;
    white-space: nowrap;
  }

  .announcement-link {
    font-size: 15px;
    font-weight: 400;
  }
}

.announcement-pagination {
  padding-top: 12px;
  border-top: 1px solid var(--oj-border-subtle);
}
</style>
