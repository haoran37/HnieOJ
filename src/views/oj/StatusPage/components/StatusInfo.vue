<template>
  <div class="status-info-view">
    <div class="section-header">
      <div class="header-text">
        <span class="title">测试点信息</span>
        <span v-if="detail?.testPoints?.length" class="count oj-tabular">
          通过 {{ passedCount }} / {{ detail.testPoints.length }} 个测试点 · 总分 {{ detail.score }} 分（各点等权折算）
        </span>
      </div>
      <div v-if="detail?.testPoints?.length" class="pass-bar-wrap">
        <n-progress
          type="line"
          :percentage="passPercentage"
          :show-indicator="false"
          :height="6"
          :border-radius="999"
          :color="passBarColor"
        />
      </div>
    </div>

    <div v-if="detail?.testPoints?.length" class="test-points-list">
      <div
        v-for="point in detail.testPoints"
        :key="point.id"
        class="point-item"
        :class="getStatusClass(point.status)"
      >
        <div class="left-part">
          <div class="status-icon">
            <n-icon :size="18"><component :is="getIcon(point.status)" /></n-icon>
          </div>
          <div class="point-info">
            <span class="point-idx oj-mono oj-tabular">#{{ point.id }}</span>
            <span class="point-text">{{ point.status }}</span>
          </div>
        </div>

        <div class="right-part">
          <div class="metric-tag metric-time oj-mono oj-tabular">
            <n-icon class="m-icon"><TimeIcon /></n-icon>
            <span>{{ point.time }}</span>
          </div>
          <div class="metric-tag metric-mem oj-mono oj-tabular">
            <n-icon class="m-icon"><HardwareChipIcon /></n-icon>
            <span>{{ point.memory }}</span>
          </div>
          <div
            class="score-tag oj-mono oj-tabular"
            :title="`该测试点得分率 ${point.score}%（共 ${detail.testPoints.length} 个等权测试点）`"
          >
            {{ point.score }}%
          </div>
        </div>
      </div>
    </div>
    <n-empty v-else :description="emptyDescription" class="points-empty" />

    <div v-if="userStore.isTeacher && detail?.testPoints?.length" class="download-area">
      <div class="header-bar">
        <span class="title">测试数据下载</span>
        <n-button
          size="small"
          type="primary"
          secondary
          :loading="downloadingKey === 'all'"
          @click="downloadData()"
        >
          <template #icon><n-icon><DownloadIcon /></n-icon></template>
          打包下载全部数据
        </n-button>
      </div>

      <n-grid :x-gap="10" :y-gap="10" cols="2 s:3 m:4 l:5" responsive="screen" class="dl-grid">
        <n-grid-item v-for="point in detail?.testPoints" :key="point.id">
          <n-button
            block
            size="small"
            dashed
            class="dl-item-btn"
            :loading="downloadingKey === String(point.id)"
            @click="downloadData(point.id)"
          >
            <template #icon><n-icon><DocumentIcon /></n-icon></template>
            Data #{{ point.id }}
          </n-button>
        </n-grid-item>
      </n-grid>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CheckmarkCircle,
  CloseCircle,
  AlertCircle,
  BugOutline,
  TimeOutline as TimeIcon,
  HardwareChipOutline as HardwareChipIcon,
  CloudDownloadOutline as DownloadIcon,
  DocumentTextOutline as DocumentIcon,
} from '@vicons/ionicons5'
import { downloadBlob, message } from '@/utils/api'
import { useUserStore } from '@/stores/userStore'
import type { StatusDetail } from '@/composables/oj/useStatusDetail'

const props = defineProps<{ detail: StatusDetail }>()
const userStore = useUserStore()
const downloadingKey = ref('')

const passedCount = computed(
  () => (props.detail?.testPoints || []).filter((p) => p.status === 'Accepted').length,
)

const passPercentage = computed(() => {
  const total = props.detail?.testPoints?.length || 0
  if (!total) return 0
  return Math.round((passedCount.value * 100) / total)
})

const passBarColor = computed(() => {
  if (passPercentage.value === 100) return 'var(--oj-color-success)'
  if (passPercentage.value > 0) return 'var(--oj-color-warning)'
  return 'var(--oj-color-danger)'
})

const emptyDescription = computed(() => {
  const d = props.detail
  if (!d) return '暂无测试点详情'
  if (d.isPending) return '正在评测中，请稍候...'
  if (d.status.includes('Compil')) return '编译未通过，请切换至「源代码」查看编译器信息'
  if (!d.casesVisible) return '当前题目未公开逐测试点详情'
  return '暂无测试点详情'
})

const getStatusClass = (status: string) => {
  if (status === 'Accepted') return 'is-ac'
  if (status === 'Wrong Answer') return 'is-wa'
  if (status.includes('Time') || status.includes('Memory')) return 'is-warn'
  if (
    status.includes('Runtime') ||
    status.includes('Output') ||
    status.includes('System') ||
    status.includes('Judgement') ||
    status.includes('Invalid')
  ) {
    return 'is-info'
  }
  return 'is-err'
}

const getIcon = (status: string) => {
  if (status === 'Accepted') return CheckmarkCircle
  if (status === 'Wrong Answer') return CloseCircle
  if (status.includes('Runtime') || status.includes('System') || status.includes('Judgement')) {
    return BugOutline
  }
  return AlertCircle
}

async function downloadData(id?: number) {
  const key = id ? String(id) : 'all'
  if (downloadingKey.value) return
  downloadingKey.value = key
  try {
    const url =
      '/api/admin/problems/' +
      encodeURIComponent(props.detail.problemId) +
      '/testdata' +
      (id ? '?case=' + id : '')
    const res = await fetch(url, { headers: { 'X-OJ-Request': '1' } })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: '下载测试数据失败' }))
      throw Error(err.error || '下载测试数据失败')
    }
    const disposition = res.headers.get('Content-Disposition') || ''
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
    const plainMatch = disposition.match(/filename="([^"]+)"/i)
    const filename = utf8Match
      ? decodeURIComponent(utf8Match[1] || '')
      : plainMatch
        ? plainMatch[1] || ''
        : id
          ? `${props.detail.problemId}-testdata-${id}.zip`
          : `${props.detail.problemId}.zip`
    downloadBlob(filename, await res.blob())
  } catch (err) {
    message.error((err as Error).message || '下载测试数据失败')
  } finally {
    downloadingKey.value = ''
  }
}
</script>

<style scoped lang="less">
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  margin-bottom: 14px;

  .header-text {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 10px;
  }

  .title {
    font-size: 15px;
    font-weight: 600;
    color: var(--oj-text-primary);
  }

  .count {
    font-size: 12.5px;
    color: var(--oj-text-tertiary);
  }

  .pass-bar-wrap {
    width: 140px;
    flex-shrink: 0;
  }
}

.test-points-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.point-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-color);
  border-left-width: 3px;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &:hover {
    box-shadow: var(--oj-shadow-xs);
  }

  .left-part {
    display: flex;
    align-items: center;
    gap: 10px;

    .status-icon {
      display: flex;
      align-items: center;
    }

    .point-info {
      display: flex;
      align-items: baseline;
      gap: 8px;

      .point-idx {
        font-weight: 600;
        color: var(--oj-text-secondary);
        min-width: 34px;
        font-size: 13px;
      }

      .point-text {
        font-weight: 600;
        font-size: 13.5px;
      }
    }
  }

  .right-part {
    display: flex;
    align-items: center;
    gap: 14px;

    .metric-tag {
      font-size: 12.5px;
      color: var(--oj-text-secondary);
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
      white-space: nowrap;

      .m-icon {
        color: var(--oj-text-tertiary);
        flex-shrink: 0;
      }
    }

    .metric-time {
      min-width: 88px;
    }

    .metric-mem {
      min-width: 108px;
    }

    .score-tag {
      font-weight: 600;
      font-size: 13px;
      color: var(--oj-text-primary);
      min-width: 56px;
      text-align: right;
      white-space: nowrap;
    }
  }

  &.is-ac {
    background-color: var(--oj-color-success-soft);
    border-left-color: var(--oj-color-success);

    .status-icon,
    .point-text {
      color: var(--oj-color-success);
    }
  }

  &.is-wa {
    background-color: var(--oj-color-danger-soft);
    border-left-color: var(--oj-color-danger);

    .status-icon,
    .point-text {
      color: var(--oj-color-danger);
    }
  }

  &.is-warn {
    background-color: var(--oj-color-warning-soft);
    border-left-color: var(--oj-color-warning);

    .status-icon,
    .point-text {
      color: var(--oj-color-warning);
    }
  }

  &.is-info {
    background-color: var(--oj-color-info-soft);
    border-left-color: var(--oj-color-info);

    .status-icon,
    .point-text {
      color: var(--oj-color-info);
    }
  }

  &.is-err {
    border-left-color: var(--oj-text-tertiary);

    .status-icon,
    .point-text {
      color: var(--oj-text-secondary);
    }
  }
}

.points-empty {
  padding: 40px 16px;
}

.download-area {
  margin-top: 24px;
  background: var(--oj-bg-muted);
  padding: 16px;
  border-radius: var(--oj-radius-sm);
  border: 1px dashed var(--oj-border-strong);

  .header-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
    gap: 12px;
    flex-wrap: wrap;
  }

  .title {
    font-size: 14.5px;
    font-weight: 600;
    color: var(--oj-text-primary);
  }
}
</style>
