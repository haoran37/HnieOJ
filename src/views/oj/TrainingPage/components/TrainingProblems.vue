<template>
  <div class="training-problems-view oj-paginated-shell">
    <div
      class="training-problems-body oj-paginated-body"
      :style="{ minHeight: `${tableMinHeight}px` }"
    >
      <n-alert
        v-if="showLockedTip"
        type="info"
        :bordered="false"
        class="locked-tip"
      >
        该题单需要口令访问，请在上方输入口令加入后查看题目。
      </n-alert>

      <n-data-table
        v-else
        :columns="columns"
        :data="displayRows"
        :loading="effectiveLoading"
        :row-key="(row: ProblemRow) => row.id"
        :bordered="false"
        :scroll-x="860"
        class="custom-table"
      />
    </div>

    <div class="pagination-bar oj-pagination-footer">
      <n-pagination
        v-model:page="currentPage"
        :page-count="Math.max(1, Math.ceil(totalCount / pageSize))"
        :page-slot="7"
        @update:page="onPageUpdate"
      >
        <template #prefix>
          <span class="pagination-prefix">共 {{ totalCount }} 题</span>
        </template>
      </n-pagination>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTrainingProblems } from '@/composables/oj/useTrainingProblems'
import type { TrainingDetail, TrainingProblemItem } from '@/composables/oj/useTrainingDetail'
import { createColumns } from '@/utils/problemColumns'
import { useUserStore } from '@/stores/userStore'
import type { ProblemRow } from '@/types/problem'

const props = defineProps<{
  detail?: TrainingDetail
  problems?: TrainingProblemItem[]
  loading?: boolean
}>()

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const localPage = ref(1)
const useParentData = computed(() => props.problems !== undefined)

const {
  loading: fallbackLoading,
  tableData: fallbackRows,
  total: fallbackTotal,
  page: fallbackPage,
  pageSize,
  fetchProblemsInTraining,
  handlePageChange,
} = useTrainingProblems()

const currentPage = computed({
  get: () => (useParentData.value ? localPage.value : fallbackPage.value),
  set: (val: number) => {
    if (useParentData.value) {
      localPage.value = val
    } else {
      fallbackPage.value = val
    }
  },
})

const totalCount = computed(() =>
  useParentData.value ? props.problems?.length ?? 0 : fallbackTotal.value,
)

const displayRows = computed(() => {
  if (!useParentData.value) return fallbackRows.value
  const start = (localPage.value - 1) * pageSize.value
  return (props.problems ?? []).slice(start, start + pageSize.value)
})

const effectiveLoading = computed(() =>
  useParentData.value ? Boolean(props.loading) : fallbackLoading.value,
)

const showLockedTip = computed(
  () =>
    !effectiveLoading.value &&
    Boolean(props.detail?.locked && !props.detail?.joined && totalCount.value === 0),
)

const tableMinHeight = computed(() =>
  totalCount.value > pageSize.value ? Math.max(400, 46 + pageSize.value * 48) : 400,
)

const handleProblemClick = (id: string) => {
  router.push({ path: '/problem/' + id, query: { activity: route.params.trainingId } })
}

const onPageUpdate = (p: number) => {
  if (useParentData.value) {
    localPage.value = p
    return
  }
  handlePageChange(p, String(route.params.trainingId))
}

const columns = createColumns((id) => userStore.getProblemStatus(id), handleProblemClick)

watch(
  () => route.params.trainingId,
  (tid) => {
    localPage.value = 1
    if (!useParentData.value && tid) {
      void fetchProblemsInTraining(String(tid), true)
    }
  },
)

onMounted(() => {
  if (!useParentData.value) {
    const tid = route.params.trainingId as string
    if (tid) void fetchProblemsInTraining(tid)
  }
})
</script>

<style scoped lang="less">
.training-problems-view {
  min-height: 400px;
}

.training-problems-body {
  min-height: 400px;
}

.locked-tip {
  margin-top: 8px;
}

.pagination-bar {
  padding-top: 16px;
}

.pagination-prefix {
  color: var(--oj-text-secondary);
  font-size: 13px;
}

:deep(.problem-tag-chip) {
  border-radius: var(--oj-radius-sm);
}
</style>
