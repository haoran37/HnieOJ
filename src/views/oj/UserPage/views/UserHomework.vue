<template>
  <div class="user-list-page">
    <div class="list-header">
      <h3>{{ isOwner ? '我的作业' : '参与的作业' }}</h3>
      <span class="section-count oj-mono oj-tabular">{{ homeworkList.length }}</span>
    </div>

    <n-alert v-if="error" type="error" style="margin-bottom: 14px">
      {{ error }}
      <n-button text @click="reload">重试</n-button>
    </n-alert>

    <n-spin :show="loading">
      <div v-if="homeworkList.length" class="list-content">
        <ContestItem
          v-for="hw in homeworkList"
          :key="hw.id"
          :title="hw.title"
          :tags="hw.tags"
          :source="resolveSource(hw)"
          :begin-time="hw.beginTime"
          :end-time="hw.endTime"
          :participant-count="hw.participantCount"
          :compact="false"
          :show-follow="false"
          :show-participants="false"
          ended-label="已截止"
          source-label="课程 / 班级："
          :meta-text="formatProgress(hw)"
          @click="handleItemClick(hw.id)"
        />
      </div>
      <n-empty v-else-if="!loading && !error" description="暂无作业记录" class="empty-block" />
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useData } from '@/utils/api'
import type { Activity } from '@/utils/dto'
import { useUserStore } from '@/stores/userStore'
import ContestItem from '@/components/ContestItem.vue'
import { USER_PROFILE_KEY } from '../profileContext'

const router = useRouter()
const route = useRoute()
const session = useUserStore()
const profileCtx = inject(USER_PROFILE_KEY, null)

const isOwner = computed(
  () => profileCtx?.isOwner.value ?? (Boolean(session.isLogin) && String(route.params.uid) === session.userInfo.id),
)

const { data: rows, loading, error, reload } = useData<Activity[]>(() =>
  typeof route.params.uid === 'string' && route.params.uid
    ? '/activities?size=200&kind=homework&user=' + route.params.uid
    : '',
)

const activities = computed(
  () =>
    rows.value?.map((a) => ({
      ...a,
      id: String(a.id),
      source: a.source || a.author,
      classNames: a.classNames || [],
      legacyClass: a.class || '',
      beginTime: new Date(a.start * 1000).toISOString(),
      endTime: new Date(a.end * 1000).toISOString(),
      participantCount: a.participants,
      count: a.count || 0,
      solved: a.solved || 0,
    })) || [],
)

const homeworkList = computed(() =>
  activities.value.filter(
    (a) =>
      !isOwner.value ||
      a.joined ||
      a.solved ||
      a.legacyClass.split(',').includes(session.userInfo.class || ''),
  ),
)

function resolveSource(hw: { source: string; classNames: string[]; legacyClass: string }) {
  if (hw.source) return hw.source
  if (hw.classNames.length > 0) return hw.classNames.join(' / ')
  if (hw.legacyClass) return hw.legacyClass
  return '公开作业'
}

function formatProgress(hw: { count: number; solved: number }) {
  if (!hw.count || hw.count <= 0) return ''
  if (isOwner.value) return `已完成 ${hw.solved} / ${hw.count} 题`
  return `共 ${hw.count} 题`
}

const handleItemClick = (id: string) => {
  router.push(`/homework/${id}`)
}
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
  border-left: 3px solid var(--oj-color-primary);
  padding-left: 10px;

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

.list-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-block {
  padding: 36px 0;
}
</style>
