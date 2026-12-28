<template>
  <div class="announcement-list-container">
    <div class="oj-page-banner">
      <div>
        <h1 class="oj-page-title">站点公告</h1>
        <p class="oj-page-subtitle">站点重要通知、维护预告与比赛公告</p>
      </div>
      <n-button v-if="userStore.isAdmin" type="primary" @click="handleAdd">
        <template #icon><n-icon><AddIcon /></n-icon></template>
        发布公告
      </n-button>
    </div>

    <n-card :bordered="false" class="list-card">
      <div class="list-filters">
        <form class="search-form" @submit.prevent="search">
          <n-input-group>
            <n-input
              v-model:value="searchText"
              placeholder="搜索公告标题或作者"
              size="small"
              clearable
              @clear="search"
            />
            <n-button attr-type="submit" size="small" type="primary" secondary>搜索</n-button>
          </n-input-group>
        </form>
      </div>

      <n-alert v-if="error" type="error" style="margin-bottom: 12px">
        {{ error }}
        <n-button text @click="reload">重试</n-button>
      </n-alert>

      <div class="oj-paginated-shell">
        <div
          class="oj-paginated-body"
          :style="tableMinHeight ? { minHeight: `${tableMinHeight}px` } : undefined"
        >
          <n-data-table
            :columns="columns"
            :data="announcements"
            :loading="loading"
            :row-key="(row: AnnouncementItem) => row.id"
            :bordered="false"
            :striped="true"
            :scroll-x="620"
            class="announcement-table"
          />
        </div>

        <div class="oj-pagination-footer pagination-wrapper">
          <n-pagination
            v-model:page="page"
            :item-count="Math.max(total, 1)"
            :page-size="pageSize"
            show-size-picker
            :page-sizes="[10, 15, 20, 50]"
            size="small"
            @update:page-size="handlePageSizeChange"
          >
            <template #prefix>
              <span class="pagination-prefix">共 {{ total }} 条公告</span>
            </template>
          </n-pagination>
        </div>
      </div>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { NTag } from 'naive-ui'
import { computed, h, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AddOutline as AddIcon, Flame as HotIcon } from '@vicons/ionicons5'
import {
  useAnnouncementList,
  type AnnouncementItem,
} from '@/composables/oj/useAnnouncementList'
import { useUserStore } from '@/stores/userStore'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const keyword = computed(() => (typeof route.query.q === 'string' ? route.query.q : ''))
const searchText = ref(keyword.value)
const { loading, error, reload, announcements, total, page, pageSize } =
  useAnnouncementList(keyword)

const tableMinHeight = computed(() =>
  total.value > pageSize.value ? 44 + pageSize.value * 44 : 0,
)

watch(keyword, () => {
  page.value = 1
  searchText.value = keyword.value
})

const handlePageSizeChange = (size: number) => {
  pageSize.value = size
  page.value = 1
}

const search = () =>
  router.replace({
    query: { q: searchText.value.trim() || undefined },
  })

const handleAdd = () => {
  router.push({ name: 'AdminAnnouncement' })
}

const CATEGORY_META: Record<string, { label: string; type: 'default' | 'warning' | 'info' }> = {
  NORMAL: { label: '普通', type: 'default' },
  MAINTENANCE: { label: '维护', type: 'warning' },
  CONTEST: { label: '比赛', type: 'info' },
}

const columns = [
  {
    title: '序号',
    key: 'index',
    width: 72,
    align: 'center' as const,
    render: (_: AnnouncementItem, index: number) =>
      h(
        'span',
        { class: 'oj-mono oj-tabular', style: { color: 'var(--oj-text-tertiary)' } },
        (page.value - 1) * pageSize.value + index + 1,
      ),
  },
  {
    title: '类型',
    key: 'category',
    width: 84,
    align: 'center' as const,
    render: (row: AnnouncementItem) => {
      const meta = CATEGORY_META[row.category] || { label: '普通', type: 'default' as const }
      return h(NTag, { size: 'small', bordered: false, type: meta.type }, () => meta.label)
    },
  },
  {
    title: '标题',
    key: 'title',
    render(row: AnnouncementItem) {
      const nodes = []
      if (row.isTop) {
        nodes.push(
          h(
            NTag,
            {
              type: 'error',
              size: 'small',
              bordered: false,
              style: { marginRight: '8px', fontWeight: 600 },
            },
            { default: () => '置顶' },
          ),
        )
      }
      nodes.push(
        h(
          'a',
          {
            href: '/announcements/' + row.id,
            class: 'announcement-link',
            onClick: (e: MouseEvent) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
              e.preventDefault()
              router.push(`/announcements/${row.id}`)
            },
          },
          row.title,
        ),
      )
      if (row.viewCount > 500) {
        nodes.push(
          h(
            'span',
            {
              style: {
                marginLeft: '8px',
                color: 'var(--oj-color-danger)',
                display: 'inline-flex',
                alignItems: 'center',
                fontSize: '12px',
              },
            },
            [h(HotIcon, { style: { width: '14px', marginRight: '2px' } }), row.viewCount],
          ),
        )
      }
      return h('div', { style: { display: 'flex', alignItems: 'center' } }, nodes)
    },
  },
  {
    title: '发布时间',
    key: 'createTime',
    width: 140,
    align: 'right' as const,
    render: (row: AnnouncementItem) =>
      h(
        'span',
        { class: 'oj-mono oj-tabular', style: { color: 'var(--oj-text-tertiary)', fontSize: '13px' } },
        row.createTime,
      ),
  },
]
</script>

<style scoped lang="less">
.announcement-list-container {
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.list-filters {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;

  .search-form {
    width: 300px;
    max-width: 100%;
  }
}

:deep(.announcement-table) {
  .announcement-link {
    text-decoration: none;
    color: var(--oj-text-primary);
    cursor: pointer;
    transition: color 0.18s ease;
    font-weight: 500;

    &:hover {
      color: var(--oj-color-primary);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  }
}

.pagination-wrapper {
  display: flex;
  justify-content: center;
  padding-top: 16px;
  border-top: 1px solid var(--oj-border-subtle);
}

.pagination-prefix {
  font-size: 13px;
  color: var(--oj-text-tertiary);
}
</style>
