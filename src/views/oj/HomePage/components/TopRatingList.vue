<template>
  <BoardCard title="Top 评分" class="leader-card">
    <template #icon>
      <n-icon :size="20"><BarChartIcon /></n-icon>
    </template>

    <template #extra>
      <n-button
        text
        size="small"
        type="primary"
        aria-label="View all Top 评分"
        @click="handleViewAll"
      >
        查看全部 →
      </n-button>
    </template>

    <n-spin :show="loading">
      <n-table
        v-if="ratingList.length > 0"
        :bordered="false"
        :single-line="true"
        size="small"
        class="leader-table"
      >
        <thead>
          <tr>
            <th style="width: 44px">#</th>
            <th>专业</th>
            <th>姓名</th>
            <th style="width: 100px; text-align: right">评分</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(user, index) in ratingList" :key="index">
            <td class="index-col oj-tabular">{{ user.rank ?? index + 1 }}</td>
            <td class="major-col">{{ user.major || '—' }}</td>
            <td class="name-col">{{ user.name }}</td>
            <td class="score-col oj-tabular"><RatingValue v-if="user.release" :value="user.score" /><span v-else>{{ user.score }}</span></td>
          </tr>
        </tbody>
      </n-table>
      <n-empty v-else-if="!loading" description="暂无数据" size="small" class="empty-block" />
    </n-spin>
  </BoardCard>
</template>

<script setup lang="ts">
import RatingValue from '@/components/RatingValue.vue'
import { api, loadData } from '@/utils/api'
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { BarChartOutline as BarChartIcon } from '@vicons/ionicons5'
import BoardCard from '@/components/BoardCard.vue'

interface RatingUser {
  rank: number
  release: number
  major: string
  name: string
  score: number
}

const router = useRouter()
const loading = ref(false)
const ratingList = ref<RatingUser[]>([])

const fetchTopRatings = () =>
  loadData(loading, async () => {
    const rows = await api<RatingUser[]>('/leaders?by=score')
    ratingList.value = rows.slice(0, 10)
  })

const handleViewAll = () => router.push({ path: '/rank', query: { by: 'score' } })

onMounted(fetchTopRatings)
</script>

<style scoped lang="less">
.leader-card {
  :deep(.card-content) {
    padding: 8px 14px 12px;
  }
}

.leader-table {
  width: 100%;

  th {
    font-size: 16px;
    font-weight: 700;
    color: var(--oj-text-primary);
    padding: 8px 6px;
    line-height: 1.4;
  }

  td {
    font-size: 14px;
    font-weight: 400;
    padding: 6px 6px;
    line-height: 1.6;
    color: var(--oj-text-primary);
  }

  .index-col {
    font-weight: 700;
    color: var(--oj-text-secondary);
  }

  .major-col {
    color: var(--oj-text-primary);
    font-size: 14px;
    font-weight: 400;
  }

  .name-col {
    color: var(--oj-text-primary);
    font-weight: 400;
  }

  .score-col {
    text-align: right;
    font-weight: 700;
    color: var(--oj-text-primary);
  }
}

.empty-block {
  padding: 20px 0;
}
</style>
