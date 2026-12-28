<template>
  <BoardCard title="近期比赛">
    <template #icon>
      <n-icon :size="20"><TrophyIcon /></n-icon>
    </template>

    <template #extra>
      <n-button
        text
        size="small"
        type="primary"
        aria-label="View all 比赛"
        @click="handleViewAll"
      >
        查看全部 →
      </n-button>
    </template>

    <n-spin :show="loading">
      <div class="contests-content">
        <ContestItem
          v-if="contest"
          v-bind="contest"
          :compact="true"
          @click="handleJump"
        />
        <n-empty v-else description="暂无近期比赛" size="small" />
      </div>
    </n-spin>
  </BoardCard>
</template>

<script setup lang="ts">
import { api, loadData } from '@/utils/api'
import type { Activity } from '@/utils/dto'
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { TrophyOutline as TrophyIcon } from '@vicons/ionicons5'
import BoardCard from '@/components/BoardCard.vue'
import ContestItem from '@/components/ContestItem.vue'

interface ContestCardItem {
  id: number
  activityId: string
  followed: boolean
  title: string
  tags: string[]
  source: string
  beginTime: string
  endTime: string
  participantCount: number
}

const router = useRouter()
const loading = ref(false)
const contest = ref<ContestCardItem | null>(null)

const fetchContest = () =>
  loadData(loading, async () => {
    const [v] = await api<(Activity & { participants: number })[]>(
      '/activities?kind=contest&size=1',
    )
    contest.value = v
      ? {
          id: v.id,
          activityId: String(v.id),
          followed: v.favorite,
          title: v.title,
          tags: [v.rule, v.teamSize > 1 ? '团队赛' : '个人赛'],
          source: v.class || 'HNIEOJ',
          beginTime: new Date(v.start * 1000).toISOString(),
          endTime: new Date(v.end * 1000).toISOString(),
          participantCount: v.participants,
        }
      : null
  })

const handleJump = () => {
  if (contest.value) {
    router.push(`/contest/${contest.value.id}`)
  }
}

const handleViewAll = () => {
  router.push('/contests')
}

onMounted(() => {
  fetchContest()
})
</script>

<style scoped lang="less">
.contests-content {
  min-height: 112px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
</style>
