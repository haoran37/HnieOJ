<template>
  <div class="user-list-page">
    <n-alert v-if="error" type="error" style="margin-bottom: 14px">
      {{ error }}
      <n-button text @click="reload">重试</n-button>
    </n-alert>

    <n-spin :show="loading">
      <template v-if="isOwner">
        <div class="section">
          <div class="list-header green">
            <h3>收藏的题单</h3>
            <span class="section-count oj-mono oj-tabular">{{ favData.length }}</span>
          </div>
          <n-data-table
            v-if="favData.length"
            :columns="columns"
            :data="favData"
            :bordered="false"
            size="small"
            :scroll-x="640"
          />
          <n-empty v-else-if="!loading && !error" size="small" description="暂无收藏的题单" />
        </div>

        <n-divider />
      </template>

      <div class="section">
        <div class="list-header blue">
          <h3>分享的题单</h3>
          <span class="section-count oj-mono oj-tabular">{{ shareData.length }}</span>
        </div>
        <n-data-table
          v-if="shareData.length"
          :columns="columns"
          :data="shareData"
          :bordered="false"
          size="small"
          :scroll-x="640"
        />
        <n-empty v-else-if="!loading && !error" size="small" description="暂无分享的题单" />
      </div>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, h, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NProgress, NRate, NTooltip, type DataTableColumns } from 'naive-ui'
import { useData } from '@/utils/api'
import type { Activity } from '@/utils/dto'
import { useUserStore } from '@/stores/userStore'
import { USER_PROFILE_KEY } from '../profileContext'

interface TrainingRow {
  id: number
  title: string
  progress: number
  solved: number
  count: number
  rate: number
  ratingCount: number
  creator: string
  scope: string
  author: string
  favorite: boolean
}

const router = useRouter()
const route = useRoute()
const session = useUserStore()
const profileCtx = inject(USER_PROFILE_KEY, null)

const isOwner = computed(
  () => profileCtx?.isOwner.value ?? (Boolean(session.isLogin) && String(route.params.uid) === session.userInfo.id),
)
const targetUsername = computed(
  () => profileCtx?.profile.value?.user.username || (isOwner.value ? session.userInfo.username : ''),
)

const columns: DataTableColumns<TrainingRow> = [
  {
    title: '编号',
    key: 'id',
    width: 72,
    align: 'center',
    className: 'col-id oj-mono oj-tabular',
    render: (row) => row.id,
  },
  {
    title: '名称',
    key: 'title',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: (row) =>
      h(
        'a',
        {
          href: `/training/${row.id}`,
          class: 'oj-link',
          style: { fontWeight: 600 },
          onClick: (e: MouseEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            router.push(`/training/${row.id}`)
          },
        },
        row.title,
      ),
  },
  {
    title: '完成度',
    key: 'progress',
    width: 170,
    render: (row) => {
      const pct = Math.max(0, Math.min(100, row.progress))
      return h(
        NTooltip,
        { trigger: 'hover' },
        {
          trigger: () =>
            h('div', { class: 'progress-cell' }, [
              h(NProgress, {
                percentage: pct,
                height: 6,
                borderRadius: 999,
                type: 'line',
                showIndicator: false,
                color: pct === 100 ? 'var(--oj-color-success)' : 'var(--oj-color-primary)',
                style: { flex: 1 },
              }),
              h('span', { class: 'progress-text oj-mono oj-tabular' }, `${pct}%`),
            ]),
          default: () => `已完成 ${row.solved} / 总计 ${row.count}`,
        },
      )
    },
  },
  {
    title: '评分',
    key: 'rate',
    width: 140,
    align: 'center',
    render: (row) => {
      const starValue = Math.round((row.rate || 0) * 2) / 2
      const tooltipText =
        row.ratingCount > 0
          ? `${row.rate.toFixed(1)} 分（${row.ratingCount} 人评分）`
          : '暂无评分'
      return h(
        NTooltip,
        { trigger: 'hover' },
        {
          trigger: () =>
            h('span', { style: { display: 'inline-flex', alignItems: 'center' } }, [
              h(NRate, {
                readonly: true,
                value: starValue,
                size: 'small',
                allowHalf: true,
              }),
            ]),
          default: () => tooltipText,
        },
      )
    },
  },
  {
    title: '创建者',
    key: 'creator',
    width: 120,
    ellipsis: { tooltip: true },
    className: 'col-creator',
    render: (row) => row.creator,
  },
]

const { data: rows, loading, error, reload } = useData<Activity[]>(() =>
  typeof route.params.uid === 'string' && route.params.uid
    ? '/activities?size=200&kind=training&user=' + route.params.uid
    : '',
)
const training = computed<TrainingRow[]>(
  () =>
    rows.value?.map((a) => ({
      id: a.id,
      title: a.title,
      solved: a.solved || 0,
      count: a.count || 0,
      progress: isOwner.value ? Math.round(((a.solved || 0) * 100) / Math.max(a.count || 0, 1)) : 0,
      creator: a.author,
      rate: a.rating || 0,
      ratingCount: a.ratingCount || 0,
      scope: a.scope,
      author: a.author,
      favorite: Boolean(a.favorite),
    })) || [],
)
const favData = computed(() => training.value.filter((a) => isOwner.value && a.favorite))
const shareData = computed(() =>
  training.value.filter(
    (a) => a.scope === 'USER' && (!targetUsername.value || a.author === targetUsername.value),
  ),
)
</script>

<style scoped lang="less">
.user-list-page {
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
  padding: 20px 22px;
  border-radius: var(--oj-radius-md);
  box-shadow: var(--oj-shadow-xs);
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  padding-left: 10px;

  &.green {
    border-left: 3px solid var(--oj-color-success);
  }

  &.blue {
    border-left: 3px solid var(--oj-color-primary);
  }

  h3 {
    margin: 0;
    font-size: 15.5px;
    font-weight: 600;
    color: var(--oj-text-primary);
  }

  .section-count {
    font-size: 12px;
    color: var(--oj-text-tertiary);
  }
}

:deep(.col-id),
:deep(.col-creator) {
  color: var(--oj-text-secondary);
}

:deep(.progress-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.progress-text) {
  font-size: 12px;
  color: var(--oj-text-secondary);
  width: 36px;
  text-align: right;
  flex-shrink: 0;
}
</style>
