<template>
  <div class="scores-manage-page">
    <!-- Section 1: Overview & Runtime Controls -->
    <n-card :bordered="false" size="small">
      <template #header>
        <div class="card-header-title">
          <n-badge
            dot
            :processing="Boolean(data && data.pending > 0)"
            :type="headerBadgeType"
          />
          <span>评分与贡献</span>
          <n-tag v-if="data" size="small" :bordered="false" class="oj-mono">
            规则 {{ data.rule }}
          </n-tag>
        </div>
      </template>
      <template #header-extra>
        <n-space :size="8" align="center">
          <n-tag v-if="data && data.pending > 0" size="small" :bordered="false" type="info">
            自动同步中
          </n-tag>
          <n-button
            size="small"
            type="primary"
            secondary
            :loading="loading"
            :disabled="busy"
            @click="reload"
          >
            <template #icon><n-icon><RefreshOutline /></n-icon></template>
            刷新
          </n-button>
        </n-space>
      </template>

      <n-result v-if="error && !data" status="error" title="无法加载评分状态" :description="error">
        <template #footer>
          <n-button size="small" type="primary" secondary @click="reload">重新加载</n-button>
        </template>
      </n-result>

      <template v-else>
        <n-alert v-if="error && data" type="error" show-icon class="mb-3">
          {{ error }}，当前保留上次成功获取的数据。
          <n-button text type="error" @click="reload">重试</n-button>
        </n-alert>

        <n-skeleton v-if="loading && !data" height="164px" :sharp="false" />

        <n-space v-else-if="data" vertical :size="14">
          <div class="status-banner" :class="bannerClass">
            <div class="banner-left">
              <div class="banner-tags">
                <n-tag :type="bannerTagType" :bordered="false" size="small">
                  {{ bannerTagLabel }}
                </n-tag>
                <span class="banner-summary oj-tabular">
                  最新水位 #{{ data.watermark }} ·
                  {{ data.pending > 0 ? `待处理 ${data.pending} 条事件` : '已同步' }}
                </span>
              </div>
              <n-text v-if="data.error" depth="3" class="banner-meta">
                最近一次后台计算失败，请查看下方异常详情并按需重试。
              </n-text>
            </div>

            <n-space :size="8" align="center" wrap>
              <n-button
                size="small"
                secondary
                :disabled="busy"
                @click="openOpModal('retry')"
              >
                <template #icon><n-icon><RefreshOutline /></n-icon></template>
                重新计算
              </n-button>

              <n-tooltip v-if="!data.enabled && enableBlocked" trigger="hover" :style="{ maxWidth: '300px' }">
                <template #trigger>
                  <n-button
                    size="small"
                    type="primary"
                    secondary
                    disabled
                  >
                    恢复新榜
                  </n-button>
                </template>
                请等待当前待处理事件全部发布完成且无异常后再恢复新榜。
              </n-tooltip>
              <n-button
                v-else
                size="small"
                :type="data.enabled ? 'warning' : 'primary'"
                secondary
                :disabled="busy"
                @click="openOpModal(data.enabled ? 'disable' : 'enable')"
              >
                {{ data.enabled ? '回退到旧榜' : '恢复新榜' }}
              </n-button>
            </n-space>
          </div>

          <n-alert v-if="data.error" type="error" :bordered="false" show-icon>
            {{ data.error }} · 已重试 <strong class="oj-tabular">{{ data.attempts }}</strong> 次
          </n-alert>

          <n-grid cols="2 l:4" responsive="screen" :x-gap="12" :y-gap="12">
            <n-gi>
              <div class="telemetry-tile" :class="{ 'is-warning': !data.enabled }">
                <div class="tile-label">当前发布</div>
                <div class="tile-value oj-tabular">
                  {{ data.enabled && data.current ? `第 ${data.current} 版` : '旧榜模式' }}
                </div>
                <div class="tile-sub oj-tabular">水位线 #{{ data.watermark }}</div>
              </div>
            </n-gi>
            <n-gi>
              <div class="telemetry-tile" :class="{ 'is-info': data.pending > 0 }">
                <div class="tile-label">待处理事件</div>
                <div class="tile-value oj-tabular">{{ data.pending }}</div>
                <div class="tile-sub">
                  {{ data.pending > 0 ? '后台队列自动结算中' : '当前无积压事件' }}
                </div>
              </div>
            </n-gi>
            <n-gi>
              <div class="telemetry-tile">
                <div class="tile-label">期初普通 AC</div>
                <div class="tile-value oj-tabular">{{ data.opening }}</div>
                <div class="tile-sub oj-tabular">排除 {{ data.excluded }} 条非个人/私有/活动记录</div>
              </div>
            </n-gi>
            <n-gi>
              <div class="telemetry-tile">
                <div class="tile-label">历史发布记录</div>
                <div class="tile-value oj-tabular">{{ data.releases.length }}</div>
                <div class="tile-sub oj-mono">规则 {{ data.rule }} · 展示最近 20 次</div>
              </div>
            </n-gi>
          </n-grid>
        </n-space>
      </template>
    </n-card>

    <!-- Section 2: Difficulty Calibration & Family Merge -->
    <n-grid v-if="data" cols="1 l:2" responsive="screen" :x-gap="16" :y-gap="16">
      <!-- Left: Difficulty Calibration -->
      <n-gi>
        <n-card :bordered="false" size="small" class="h-full">
          <template #header>
            <div class="card-header-title">
              <n-icon :size="17" class="card-header-icon"><OptionsOutline /></n-icon>
              <span>题难校准与发布</span>
            </div>
          </template>
          <template #header-extra>
            <n-tag size="small" :bordered="false">自动调整已关闭</n-tag>
          </template>

          <n-space vertical :size="12">
            <div class="inline-note">
              按题库档位（入门 800 / 简单 1200 / 中等 1600 / 困难 2000 / 挑战 2600）生成调整建议，每学期每题族最多调整 ±30 分。
            </div>

            <n-form label-placement="top" size="small" :show-feedback="false" class="compact-form">
              <n-grid cols="1 s:2" responsive="screen" :x-gap="12" :y-gap="12">
                <n-form-item-gi label="题目编号" required>
                  <n-input
                    v-model:value="diffProblem"
                    clearable
                    class="oj-mono"
                    placeholder="如 P1001"
                    @keyup.enter="canPreview && handlePreview()"
                  />
                </n-form-item-gi>
                <n-form-item-gi label="证据批次编号">
                  <n-input
                    v-model:value="evidence"
                    clearable
                    placeholder="预览可选，发布必填且全局唯一"
                  />
                </n-form-item-gi>
              </n-grid>

              <n-form-item label="操作原因（记入审计）" required class="mt-3">
                <n-input
                  v-model:value="diffReason"
                  clearable
                  :maxlength="2000"
                  placeholder="说明本次校准背景或依据"
                />
              </n-form-item>
            </n-form>

            <n-space :size="8" align="center">
              <n-button
                size="small"
                type="primary"
                secondary
                :loading="busyAction === 'preview'"
                :disabled="!canPreview"
                @click="handlePreview"
              >
                生成校准预览
              </n-button>
              <n-button
                size="small"
                quaternary
                :disabled="busy || (!diffProblem && !evidence && !diffReason && !preview)"
                @click="resetDifficultyForm"
              >
                清空
              </n-button>
            </n-space>

            <div v-if="preview" class="preview-panel">
              <div class="preview-head">
                <n-space :size="8" align="center" wrap>
                  <n-tag size="small" :bordered="false" class="oj-mono">学期 {{ preview.term }}</n-tag>
                  <n-tag size="small" :bordered="false" class="oj-mono">题族 {{ preview.family }}</n-tag>
                </n-space>
                <n-tag size="small" :bordered="false" :type="previewDeltaType" class="oj-tabular">
                  {{ previewDeltaLabel }}
                </n-tag>
              </div>

              <div class="preview-score-row oj-tabular">
                <span class="score-before">{{ preview.before }}</span>
                <span class="score-arrow" aria-hidden="true">→</span>
                <span class="score-after">{{ preview.after }}</span>
              </div>

              <div v-if="preview.before === preview.after" class="tip-text">
                当前题族分值已与目标档位一致，无需发布。
              </div>

              <div v-else class="preview-actions">
                <span v-if="!evidence.trim()" class="tip-text is-warn">
                  发布前请在上方填写全局唯一的「证据批次编号」。
                </span>
                <n-popconfirm
                  positive-text="确认发布"
                  negative-text="取消"
                  @positive-click="handlePublish"
                >
                  <template #trigger>
                    <n-button
                      size="small"
                      type="primary"
                      :loading="busyAction === 'publish'"
                      :disabled="busy || !evidence.trim() || !diffReason.trim()"
                    >
                      发布题难
                    </n-button>
                  </template>
                  确认将题族 {{ preview.family }} 在 {{ preview.term }} 从 {{ preview.before }} 调整为 {{ preview.after }} 并触发全量重算？
                </n-popconfirm>
              </div>
            </div>
          </n-space>
        </n-card>
      </n-gi>

      <!-- Right: Family Merge -->
      <n-gi>
        <n-card :bordered="false" size="small" class="h-full">
          <template #header>
            <div class="card-header-title">
              <n-icon :size="17" class="card-header-icon"><GitMergeOutline /></n-icon>
              <span>题族合并</span>
            </div>
          </template>
          <template #header-extra>
            <n-tag size="small" :bordered="false" type="warning">高影响操作</n-tag>
          </template>

          <n-space vertical :size="12">
            <div class="inline-note">
              合并同题不同题族后将重新计算相关用户成绩；仅允许合并同难度的不同题族，且不可用于已声明计分的比赛题目。
            </div>

            <n-form label-placement="top" size="small" :show-feedback="false" class="compact-form">
              <n-grid cols="1 s:2" responsive="screen" :x-gap="12" :y-gap="12">
                <n-form-item-gi label="待合并题号" required>
                  <n-input
                    v-model:value="mergeProblem"
                    clearable
                    class="oj-mono"
                    placeholder="如 P1002"
                  />
                </n-form-item-gi>
                <n-form-item-gi label="目标题号" required>
                  <n-input
                    v-model:value="mergeTarget"
                    clearable
                    class="oj-mono"
                    placeholder="确认同题的目标题号"
                  />
                </n-form-item-gi>
              </n-grid>

              <n-form-item label="操作原因（记入审计）" required class="mt-3">
                <n-input
                  v-model:value="mergeReason"
                  clearable
                  :maxlength="2000"
                  placeholder="说明确认为同题的依据"
                />
              </n-form-item>
            </n-form>

            <n-space :size="8" align="center" wrap>
              <n-popconfirm
                positive-text="确认合并"
                negative-text="取消"
                @positive-click="handleMerge"
              >
                <template #trigger>
                  <n-button
                    size="small"
                    type="warning"
                    secondary
                    :loading="busyAction === 'merge'"
                    :disabled="!canMerge"
                  >
                    合并题族
                  </n-button>
                </template>
                合并 {{ mergeProblem.trim() }} 所属题族到 {{ mergeTarget.trim() }}，并重新计算所有相关成绩？
              </n-popconfirm>
              <n-button
                size="small"
                quaternary
                :disabled="busy || (!mergeProblem && !mergeTarget && !mergeReason)"
                @click="resetMergeForm"
              >
                清空
              </n-button>
            </n-space>

            <div class="merge-checklist">
              <div class="checklist-title">操作校验提醒</div>
              <ul>
                <li>两侧题目必须属于不同题族且初始难度档位一致。</li>
                <li>若任一题族已被已声明计分的比赛引用，服务端将拒绝合并。</li>
                <li>合并成功后会自动写入评分事件队列并异步重算相关成绩。</li>
              </ul>
            </div>
          </n-space>
        </n-card>
      </n-gi>
    </n-grid>

    <!-- Section 3: Recent Releases -->
    <n-card v-if="data" :bordered="false" size="small">
      <template #header>
        <div class="card-header-title">
          <n-icon :size="17" class="card-header-icon"><TimeOutline /></n-icon>
          <span>最近发布记录</span>
        </div>
      </template>
      <template #header-extra>
        <n-tag size="small" :bordered="false" class="oj-tabular">
          最近 {{ data.releases.length }} 条
        </n-tag>
      </template>

      <n-data-table
        size="small"
        :columns="releaseColumns"
        :data="data.releases"
        :row-key="(r: ReleaseRow) => r.id"
        :scroll-x="620"
      >
        <template #empty>
          <n-empty description="暂无发布记录" size="small" class="empty-pad" />
        </template>
      </n-data-table>
    </n-card>

    <!-- Operations Modal: retry / disable / enable -->
    <n-modal
      v-model:show="opModalVisible"
      preset="card"
      :title="opModalMeta.title"
      :bordered="false"
      :mask-closable="!busy"
      style="width: min(480px, 92vw)"
    >
      <n-space vertical :size="12">
        <n-alert :type="opModalMeta.alertType" :bordered="false" show-icon>
          {{ opModalMeta.desc }}
        </n-alert>
        <n-form label-placement="top" size="small" :show-feedback="false">
          <n-form-item label="操作原因（必填，将记入管理审计）" required>
            <n-input
              v-model:value="opReason"
              type="textarea"
              :rows="3"
              :maxlength="2000"
              show-count
              placeholder="请填写本次操作原因"
            />
          </n-form-item>
        </n-form>
      </n-space>
      <template #footer>
        <n-space justify="end" :size="8">
          <n-button size="small" :disabled="busy" @click="opModalVisible = false">取消</n-button>
          <n-button
            size="small"
            :type="opModalMeta.buttonType"
            :loading="Boolean(busyAction && busyAction === opAction)"
            :disabled="busy || !opReason.trim()"
            @click="submitOpModal"
          >
            {{ opModalMeta.confirmText }}
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, h, ref, watch } from 'vue'
import { NSpace, NTag, type DataTableColumns } from 'naive-ui'
import {
  GitMergeOutline,
  OptionsOutline,
  RefreshOutline,
  TimeOutline,
} from '@vicons/ionicons5'
import { api, message, useData } from '@/utils/api'
import { formatFullTime } from '@/composables/useTime'

interface ReleaseRow {
  id: number
  at: number
  people: number
  reason: string
}

interface ScoreStatus {
  enabled: boolean
  current: number
  watermark: number
  pending: number
  opening: number
  excluded: number
  attempts: number
  error: string
  rule: string
  releases: ReleaseRow[]
}

interface PreviewResult {
  term: string
  family: string
  before: number
  after: number
}

type OpAction = 'retry' | 'disable' | 'enable'

const path = '/admin/scores'
const { data, loading, error, reload } = useData<ScoreStatus>(
  () => path,
  (s) => (s.pending > 0 ? 3000 : 0),
  { keepPrevious: true },
)

const busyAction = ref<string>('')
const busy = computed(() => Boolean(busyAction.value))

// Difficulty calibration state
const diffProblem = ref('')
const evidence = ref('')
const diffReason = ref('')
const preview = ref<PreviewResult>()

// Family merge state
const mergeProblem = ref('')
const mergeTarget = ref('')
const mergeReason = ref('')

// Operation modal state
const opModalVisible = ref(false)
const opAction = ref<OpAction>('retry')
const opReason = ref('')

watch([diffProblem, () => data.value?.watermark], () => {
  preview.value = undefined
})

const enableBlocked = computed(() =>
  Boolean(data.value && (data.value.pending > 0 || data.value.error)),
)

const headerBadgeType = computed(() => {
  if (!data.value) return 'default'
  if (data.value.error) return 'error'
  if (!data.value.enabled || data.value.pending > 0) return 'warning'
  return 'success'
})

const bannerClass = computed(() => {
  if (!data.value) return ''
  if (data.value.error) return 'is-down'
  if (!data.value.enabled || data.value.pending > 0) return 'is-warn'
  return 'is-ok'
})

const bannerTagType = computed(() => {
  if (!data.value) return 'default'
  if (data.value.error) return 'error'
  if (!data.value.enabled) return 'warning'
  if (data.value.pending > 0) return 'info'
  return 'success'
})

const bannerTagLabel = computed(() => {
  if (!data.value) return '加载中'
  if (data.value.error) return '计算异常'
  if (data.value.enabled && data.value.current) return `新榜已启用 · 第 ${data.value.current} 版`
  if (data.value.enabled) return '新榜已启用 · 等待首版'
  return '已回退旧榜'
})

const previewDelta = computed(() => (preview.value ? preview.value.after - preview.value.before : 0))
const previewDeltaType = computed(() => {
  if (previewDelta.value > 0) return 'success'
  if (previewDelta.value < 0) return 'warning'
  return 'default'
})
const previewDeltaLabel = computed(() => {
  if (previewDelta.value > 0) return `上调 +${previewDelta.value}`
  if (previewDelta.value < 0) return `下调 ${previewDelta.value}`
  return '无变化'
})

const canPreview = computed(() => !busy.value && Boolean(diffProblem.value.trim() && diffReason.value.trim()))
const canMerge = computed(
  () => !busy.value && Boolean(mergeProblem.value.trim() && mergeTarget.value.trim() && mergeReason.value.trim()),
)

const opModalMeta = computed(() => {
  if (opAction.value === 'retry') {
    return {
      title: '重新计算评分与贡献',
      desc: '将向事件队列提交一次全量重建事件，并由后台 worker 异步重算所有评分、比赛结算与贡献统计。',
      alertType: 'info' as const,
      buttonType: 'primary' as const,
      confirmText: '确认重算',
    }
  }
  if (opAction.value === 'disable') {
    return {
      title: '回退到旧榜',
      desc: '前台排名与个人页评分将立即切回旧版展示口径；新榜历史发布快照会保留，随时可恢复。',
      alertType: 'warning' as const,
      buttonType: 'warning' as const,
      confirmText: '确认回退',
    }
  }
  return {
    title: '恢复新榜',
    desc: '前台排名与个人页评分将切回当前已发布的最新版本，仅在待处理事件清空且无错误时允许启用。',
    alertType: 'info' as const,
    buttonType: 'primary' as const,
    confirmText: '确认恢复',
  }
})

function openOpModal(action: OpAction) {
  opAction.value = action
  opReason.value = ''
  opModalVisible.value = true
}

async function submitAction(
  action: string,
  payload: { reason: string; problem?: string; target?: string; evidence?: string },
) {
  if (busy.value || !data.value) return undefined
  busyAction.value = action
  try {
    return await api<PreviewResult>(path, {
      action,
      reason: payload.reason.trim(),
      problem: (payload.problem || '').trim(),
      target: (payload.target || '').trim(),
      evidence: (payload.evidence || '').trim(),
      watermark: data.value.watermark,
    })
  } catch (e) {
    const err = e as Error & { status?: number }
    if (err.status === 409) {
      message.warning('评分输入水位已更新，已自动刷新，请核对后重试')
      await reload()
    } else {
      message.error(err.message)
    }
    return undefined
  } finally {
    busyAction.value = ''
  }
}

async function submitOpModal() {
  if (!opReason.value.trim()) return
  const res = await submitAction(opAction.value, { reason: opReason.value })
  if (res !== undefined) {
    opModalVisible.value = false
    message.success('操作已记录')
    await reload()
  }
}

async function handlePreview() {
  const res = await submitAction('preview', {
    reason: diffReason.value,
    problem: diffProblem.value,
    evidence: evidence.value,
  })
  if (res !== undefined) {
    preview.value = res
  }
}

async function handlePublish() {
  const res = await submitAction('publish', {
    reason: diffReason.value,
    problem: diffProblem.value,
    evidence: evidence.value,
  })
  if (res !== undefined) {
    message.success('题难校准已发布，等待后台重算')
    preview.value = undefined
    evidence.value = ''
    await reload()
  }
}

async function handleMerge() {
  const res = await submitAction('merge', {
    reason: mergeReason.value,
    problem: mergeProblem.value,
    target: mergeTarget.value,
  })
  if (res !== undefined) {
    message.success('题族已合并，等待后台重算')
    resetMergeForm()
    await reload()
  }
}

function resetDifficultyForm() {
  diffProblem.value = ''
  evidence.value = ''
  diffReason.value = ''
  preview.value = undefined
}

function resetMergeForm() {
  mergeProblem.value = ''
  mergeTarget.value = ''
  mergeReason.value = ''
}

const releaseColumns = computed<DataTableColumns<ReleaseRow>>(() => [
  {
    title: '发布版本',
    key: 'id',
    width: 140,
    render: (row) =>
      h(NSpace, { align: 'center', size: 6 }, () => [
        h('span', { class: 'oj-mono oj-tabular' }, `#${row.id}`),
        data.value?.current === row.id
          ? h(NTag, { size: 'small', type: 'success', bordered: false }, () => '当前')
          : null,
      ]),
  },
  {
    title: '发布时间',
    key: 'at',
    width: 184,
    render: (row) => h('span', { class: 'oj-tabular' }, formatFullTime(row.at * 1000)),
  },
  {
    title: '重算人数',
    key: 'people',
    width: 112,
    align: 'right',
    render: (row) => h('span', { class: 'oj-tabular' }, `${row.people} 人`),
  },
  {
    title: '触发原因',
    key: 'reason',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (row) => row.reason,
  },
])
</script>

<style scoped lang="less">
.scores-manage-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 20px;
}

.h-full {
  height: 100%;
}

.mb-3 {
  margin-bottom: 12px;
}

.mt-3 {
  margin-top: 12px;
}

.card-header-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--oj-text-primary);
}

.card-header-icon {
  color: var(--oj-text-secondary);
}

.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--oj-radius-md);
  border: 1px solid var(--oj-border-subtle);
  background: var(--oj-bg-muted);

  &.is-ok {
    border-left: 3px solid var(--oj-color-success);
  }

  &.is-warn {
    border-left: 3px solid var(--oj-color-warning);
    background: var(--oj-color-warning-soft);
  }

  &.is-down {
    border-left: 3px solid var(--oj-color-danger);
    background: var(--oj-color-danger-soft);
  }
}

.banner-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.banner-tags {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.banner-summary {
  font-size: 13px;
  font-weight: 500;
  color: var(--oj-text-primary);
}

.banner-meta {
  font-size: 12.5px;
}

.telemetry-tile {
  padding: 12px 14px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  height: 100%;

  &.is-info {
    border-color: var(--oj-color-primary-border);
    background: var(--oj-color-primary-soft);
  }

  &.is-warning {
    border-color: var(--oj-color-warning);
    background: var(--oj-color-warning-soft);
  }
}

.tile-label {
  font-size: 12.5px;
  color: var(--oj-text-secondary);
  margin-bottom: 4px;
}

.tile-value {
  font-size: 21px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: var(--oj-text-primary);
}

.tile-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.inline-note {
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--oj-text-secondary);
  padding: 10px 12px;
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  border-radius: var(--oj-radius-sm);
}

.compact-form {
  :deep(.n-form-item-label) {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--oj-text-secondary);
    padding-bottom: 4px;
  }
}

.preview-panel {
  padding: 12px 14px;
  border-radius: var(--oj-radius-md);
  border: 1px solid var(--oj-color-primary-border);
  background: var(--oj-color-primary-soft);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.preview-score-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  font-size: 22px;
  font-weight: 700;
  color: var(--oj-text-primary);
}

.score-before {
  color: var(--oj-text-secondary);
}

.score-arrow {
  font-size: 16px;
  color: var(--oj-text-tertiary);
}

.score-after {
  color: var(--oj-color-primary);
}

.preview-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.tip-text {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);

  &.is-warn {
    color: var(--oj-color-warning);
  }
}

.merge-checklist {
  padding: 10px 12px;
  border-radius: var(--oj-radius-sm);
  border: 1px dashed var(--oj-border-strong);
  background: var(--oj-bg-page);
  font-size: 12.5px;
  color: var(--oj-text-secondary);

  .checklist-title {
    font-weight: 600;
    margin-bottom: 4px;
    color: var(--oj-text-primary);
  }

  ul {
    margin: 0;
    padding-left: 18px;
    line-height: 1.65;
  }
}

.empty-pad {
  padding: 20px 0;
}

html[data-theme='dark'] {
  .telemetry-tile.is-warning {
    border-color: rgba(251, 191, 36, 0.36);
  }

  .merge-checklist {
    background: var(--oj-bg-muted);
  }
}
</style>
