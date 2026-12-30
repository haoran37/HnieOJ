<template>
  <div class="problem-detail-container">
    <n-card v-if="loadError" :bordered="false" class="error-card">
      <n-result
        :status="loadErrorStatus"
        :title="loadErrorStatus === '404' ? '题目不存在或暂未开放' : '无权查看该题目'"
        :description="loadError"
      >
        <template #footer>
          <n-button
            type="primary"
            size="small"
            @click="
              router.push(
                activityId
                  ? isFromHomework
                    ? `/homework/${activityId}/problems`
                    : `/contest/${activityId}/problems`
                  : '/problem',
              )
            "
          >
            {{ activityId ? (isFromHomework ? '返回作业题目' : '返回比赛题目') : '返回题库' }}
          </n-button>
        </template>
      </n-result>
    </n-card>

    <n-spin v-else-if="!hasLoaded" :show="true">
      <div class="loading-placeholder" />
    </n-spin>

    <n-spin v-else :show="loading">
      <n-card :bordered="false" class="header-card">
        <div class="header-content">
          <div class="title-section">
            <h1 class="problem-title">
              <span class="pid">{{ problem.id }}</span>
              <span>{{ problem.title }}</span>
            </h1>
          </div>

          <div class="stats-section">
            <div class="stat-item">
              <n-icon :size="16" class="stat-icon"><TimeIcon /></n-icon>
              <span>Time Limit: <span class="highlight">{{ problem.timeLimit }}ms</span></span>
            </div>
            <div class="stat-item">
              <n-icon :size="16" class="stat-icon"><HardwareChipIcon /></n-icon>
              <span>Memory Limit: <span class="highlight">{{ memoryLimitText }}</span></span>
            </div>
            <div class="stat-item">
              <n-icon :size="16" class="stat-icon stat-icon-ratio"><BarChartIcon /></n-icon>
              <span>
                Ratio:
                <span class="highlight">{{ passRateText }}</span>
                <span class="sub-text">({{ problem.accepted }} / {{ problem.submitted }})</span>
              </span>
            </div>
          </div>
        </div>
      </n-card>

      <n-grid :x-gap="20" :y-gap="20" cols="1 m:4" responsive="screen" item-responsive class="main-grid">
        <n-grid-item span="1 m:3">
          <n-card :bordered="false" class="problem-card">
            <div v-if="isSubmitMode">
              <ProblemSubmit
                :languages="allowed"
                :disabled="isActivityEnded"
                disabled-reason="该活动已结束，已停止提交"
              />
            </div>

            <div v-else class="statement-body">
              <div v-if="problem.description" class="section-block">
                <h2 class="oj-section-heading">题目描述</h2>
                <v-md-preview :text="problem.description" />
              </div>

              <div v-if="problem.inputFormat" class="section-block">
                <h2 class="oj-section-heading">输入格式</h2>
                <v-md-preview :text="problem.inputFormat" />
              </div>

              <div v-if="problem.outputFormat" class="section-block">
                <h2 class="oj-section-heading">输出格式</h2>
                <v-md-preview :text="problem.outputFormat" />
              </div>

              <div v-for="(sample, index) in problem.examples" :key="index" class="section-block">
                <h2 class="oj-section-heading">输入输出样例 {{ index + 1 }}</h2>
                <n-grid :x-gap="12" :y-gap="12" cols="1 s:2" responsive="screen" class="sample-grid">
                  <n-grid-item class="sample-grid-item">
                    <div class="sample-box">
                      <div class="sample-header">
                        <span>输入</span>
                        <n-button
                          text
                          size="tiny"
                          :type="copiedKey === `in-${index}` ? 'success' : 'primary'"
                          @click="handleCopy(sample.input, `in-${index}`)"
                        >
                          <template #icon>
                            <n-icon>
                              <CheckIcon v-if="copiedKey === `in-${index}`" />
                              <CopyIcon v-else />
                            </n-icon>
                          </template>
                          {{ copiedKey === `in-${index}` ? '已复制' : '复制' }}
                        </n-button>
                      </div>
                      <pre class="sample-content oj-mono">{{ sample.input }}</pre>
                    </div>
                  </n-grid-item>
                  <n-grid-item class="sample-grid-item">
                    <div class="sample-box">
                      <div class="sample-header">
                        <span>输出</span>
                        <n-button
                          text
                          size="tiny"
                          :type="copiedKey === `out-${index}` ? 'success' : 'primary'"
                          @click="handleCopy(sample.output, `out-${index}`)"
                        >
                          <template #icon>
                            <n-icon>
                              <CheckIcon v-if="copiedKey === `out-${index}`" />
                              <CopyIcon v-else />
                            </n-icon>
                          </template>
                          {{ copiedKey === `out-${index}` ? '已复制' : '复制' }}
                        </n-button>
                      </div>
                      <pre class="sample-content oj-mono">{{ sample.output }}</pre>
                    </div>
                  </n-grid-item>
                </n-grid>
              </div>

              <div v-if="problem.hint" class="section-block">
                <h2 class="oj-section-heading">说明 / 提示</h2>
                <v-md-preview :text="problem.hint" />
              </div>

              <div v-if="sortedSources.length" class="section-block">
                <h2 class="oj-section-heading">来源</h2>
                <n-space :size="[6, 6]">
                  <n-tag
                    v-for="tag in sortedSources"
                    :key="tag"
                    size="small"
                    :color="NEUTRAL_TAG_COLOR"
                    class="detail-neutral-tag"
                  >
                    {{ tag }}
                  </n-tag>
                </n-space>
              </div>
            </div>
          </n-card>
        </n-grid-item>

        <n-grid-item span="1 m:1">
          <div class="sidebar-sticky">
            <n-space vertical :size="16">
              <n-card :bordered="false" size="small" class="sidebar-card info-card">
                <div class="info-list">
                  <div class="info-row">
                    <span class="label">上传者</span>
                    <span class="value user-link">{{ problem.uploader || '—' }}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">提交记录</span>
                    <button
                      class="oj-link link-btn"
                      type="button"
                      @click="handleViewStatus"
                    >
                      查看记录
                    </button>
                  </div>
                  <div class="info-row">
                    <span class="label">难度</span>
                    <n-tag
                      :color="getDifficultyBadgeStyle(problem.difficulty)"
                      size="small"
                      style="font-weight: 600"
                    >
                      <span>{{ problem.difficulty || '未知' }}</span>
                      <span
                        v-if="difficultyRating != null"
                        class="oj-mono oj-tabular"
                        style="margin-left: 4px; opacity: 0.85; font-size: 11.5px; font-weight: 500"
                      >{{ difficultyRating }}</span>
                    </n-tag>
                  </div>
                  <div v-if="sortedTags.length" class="info-row tags-row">
                    <span class="label">标签</span>
                    <div class="tags-wrapper">
                      <n-tag
                        v-for="tag in sortedTags"
                        :key="tag"
                        size="small"
                        :color="NEUTRAL_TAG_COLOR"
                        class="detail-neutral-tag"
                      >
                        {{ tag }}
                      </n-tag>
                    </div>
                  </div>
                </div>

                <div class="submit-btn-wrapper">
                  <n-alert
                    v-if="isActivityEnded"
                    type="warning"
                    :bordered="false"
                    class="ended-alert"
                  >
                    该活动已结束，已停止提交
                  </n-alert>

                  <n-button
                    v-if="!isSubmitMode"
                    type="primary"
                    block
                    size="large"
                    class="submit-btn"
                    :disabled="isActivityEnded"
                    @click="toggleSubmitMode"
                  >
                    <template #icon><n-icon><CloudUploadIcon /></n-icon></template>
                    {{ isActivityEnded ? '活动已结束' : '提交代码' }}
                  </n-button>

                  <n-button
                    v-else
                    secondary
                    type="info"
                    block
                    size="large"
                    class="submit-btn"
                    @click="toggleSubmitMode"
                  >
                    <template #icon><n-icon><ReturnIcon /></n-icon></template>
                    返回题目
                  </n-button>
                </div>
              </n-card>

              <n-card
                v-if="!inContestContext && userStore.config.discussEnabled !== false"
                :bordered="false"
                size="small"
                class="sidebar-card"
              >
                <n-collapse arrow-placement="right">
                  <n-collapse-item :title="discussTitle" name="1">
                    <div v-if="relatedDiscussions.length > 0">
                      <n-list hoverable clickable size="small" class="rec-list">
                        <n-list-item v-for="discuss in relatedDiscussions" :key="discuss.id">
                          <div class="rec-item" @click="handleDiscussClick(discuss.id)">
                            <n-icon :size="15" class="rec-icon"><ChatbubblesIcon /></n-icon>
                            <span class="rec-title">{{ discuss.title }}</span>
                          </div>
                        </n-list-item>
                      </n-list>
                    </div>
                    <n-empty v-else description="暂无讨论" size="small" />
                    <template
                      v-if="userStore.config.discussPostingEnabled !== false || userStore.isAdmin"
                      #header-extra
                    >
                      <n-button text size="tiny" type="primary" @click.stop="handleCreateDiscuss">
                        新建讨论
                      </n-button>
                    </template>
                  </n-collapse-item>
                </n-collapse>
              </n-card>

              <n-card v-if="!inContestContext" :bordered="false" size="small" class="sidebar-card">
                <n-collapse arrow-placement="right" :default-expanded-names="['2']">
                  <n-collapse-item title="推荐题目" name="2">
                    <n-list hoverable clickable size="small" class="rec-list">
                      <n-list-item v-for="rec in recommendedProblems" :key="rec.id">
                        <div class="rec-item" @click="handleRecClick(rec.id)">
                          <div class="status-icon">
                            <component :is="renderStatusIcon(userStore.getProblemStatus(rec.id), 15)" />
                          </div>
                          <span class="rec-id oj-mono">{{ rec.id }}</span>
                          <span class="rec-title" :title="rec.title">{{ rec.title }}</span>
                        </div>
                      </n-list-item>
                    </n-list>
                  </n-collapse-item>
                </n-collapse>
              </n-card>
            </n-space>
          </div>
        </n-grid-item>
      </n-grid>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import { api, query } from '@/utils/api'
import { type ActivityDetail, type Problem as ProblemDTO, type Post, levels } from '@/utils/dto'
import { useTimer } from '@/composables/useTime'
import { copyToClipboard } from '@/utils/clipboard'
import { getDifficultyBadgeStyle, resolveDifficultyRating } from '@/utils/difficulty'
import { NEUTRAL_TAG_COLOR, sortProblemTags } from '@/utils/problemColumns'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  TimeOutline as TimeIcon,
  HardwareChipOutline as HardwareChipIcon,
  BarChartOutline as BarChartIcon,
  CopyOutline as CopyIcon,
  CheckmarkOutline as CheckIcon,
  CloudUploadOutline as CloudUploadIcon,
  ArrowBackOutline as ReturnIcon,
  ChatbubblesOutline as ChatbubblesIcon,
} from '@vicons/ionicons5'
import { useUserStore } from '@/stores/userStore'
import { renderStatusIcon } from '@/utils/statusUtils'
import ProblemSubmit from './components/ProblemSubmit.vue'

interface ProblemSample {
  input: string
  output: string
}

interface Problem {
  id: string
  title: string
  timeLimit: number
  memoryLimit: number
  accepted: number
  submitted: number
  difficulty: string
  difficultyRating?: number
  uploader: string
  tags: string[]
  source: string[]
  description: string
  inputFormat: string
  outputFormat: string
  examples: ProblemSample[]
  hint: string
}

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const { now } = useTimer()

const loading = ref(false)
const hasLoaded = ref(false)
const loadError = ref('')
const loadErrorStatus = ref<'403' | '404' | '500'>('403')
const activityMeta = ref<{ id: string; kind: string; title: string; start: number; end: number } | null>(null)
const isSubmitMode = ref(false)
const copiedKey = ref('')
let copyTimer: ReturnType<typeof setTimeout> | null = null

const problem = ref<Problem>({
  id: '',
  title: '',
  timeLimit: 0,
  memoryLimit: 0,
  accepted: 0,
  submitted: 0,
  difficulty: '',
  difficultyRating: undefined,
  uploader: '',
  tags: [],
  source: [],
  description: '',
  inputFormat: '',
  outputFormat: '',
  examples: [],
  hint: '',
})

interface RecommendedProblem {
  id: string
  title: string
}

interface RelatedDiscussion {
  id: string
  title: string
}

const recommendedProblems = ref<RecommendedProblem[]>([])
const relatedDiscussions = ref<RelatedDiscussion[]>([])
const allowed = ref<string[]>([])

const sortedTags = computed(() => sortProblemTags(problem.value.tags))
const sortedSources = computed(() => sortProblemTags(problem.value.source))
const difficultyRating = computed(() =>
  resolveDifficultyRating(problem.value.difficulty, problem.value.difficultyRating),
)

const memoryLimitText = computed(() => {
  const kb = problem.value.memoryLimit
  if (kb >= 1024 && kb % 1024 === 0) {
    return `${kb / 1024}MB`
  }
  return `${kb}KB`
})

const passRateText = computed(() => {
  if (!problem.value.submitted) return '0%'
  return `${((problem.value.accepted / problem.value.submitted) * 100).toFixed(1)}%`
})

const discussTitle = computed(() =>
  relatedDiscussions.value.length ? `相关讨论 (${relatedDiscussions.value.length})` : '相关讨论',
)

const handleCopy = async (text: string, key: string) => {
  const ok = await copyToClipboard(text, '')
  if (!ok) return
  copiedKey.value = key
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 1500)
}

const activityId = computed(() => String(route.query.activity || route.query.cid || ''))
const isFromHomework = computed(
  () => activityMeta.value?.kind === 'homework' || route.query.from === 'homework',
)
const inContestContext = computed(() => Boolean(activityId.value) || userStore.isNavRestricted)
const isActivityEnded = computed(() =>
  Boolean(
    activityMeta.value &&
      activityMeta.value.end > 0 &&
      now.value.getTime() >= activityMeta.value.end * 1000,
  ),
)

const handleViewStatus = () => {
  if (activityId.value) {
    router.push({ path: '/status', query: { pid: problem.value.id, activity: activityId.value } })
  } else {
    router.push(`/status?pid=${problem.value.id}`)
  }
}

const fetchProblemDetail = async (pid: string) => {
  loading.value = true
  loadError.value = ''
  hasLoaded.value = false
  activityMeta.value = null
  try {
    const data = await api<ProblemDTO & { total: number; accepted: number; uploader: string }>(
      '/problems/' + pid + query({ activity: activityId.value }),
    )
    problem.value = {
      ...data,
      source: (data.source || '')
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean),
      timeLimit: data.time,
      memoryLimit: data.memory * 1024,
      submitted: data.total,
      difficulty: levels[data.difficulty] || '',
      description: data.body,
      inputFormat: data.input,
      outputFormat: data.output,
    }
    allowed.value = data.languages
    hasLoaded.value = true
    if (activityId.value) {
      try {
        const res = await api<ActivityDetail>('/activities/' + activityId.value)
        activityMeta.value = {
          id: activityId.value,
          kind: res.activity.kind,
          title: res.activity.title,
          start: res.activity.start,
          end: res.activity.end,
        }
      } catch {
        // ignore metadata lookup failure; backend still enforces submission deadline
      }
    }
    if (inContestContext.value) {
      recommendedProblems.value = []
      relatedDiscussions.value = []
      return
    }
    try {
      const discussOn = userStore.config.discussEnabled !== false
      const [rec, posts] = await Promise.all([
        api<ProblemDTO[]>('/problems?size=5'),
        discussOn
          ? api<Post[]>('/posts' + query({ kind: 'discuss', problem: pid, size: 4 }))
          : Promise.resolve([] as Post[]),
      ])
      recommendedProblems.value = rec.filter((p) => p.id !== pid).slice(0, 4)
      relatedDiscussions.value = posts.map((p) => ({ id: String(p.id), title: p.title }))
    } catch {
      recommendedProblems.value = []
      relatedDiscussions.value = []
    }
  } catch (err) {
    const status = (err as { status?: number })?.status
    loadErrorStatus.value = status === 404 ? '404' : status === 403 || status === 401 ? '403' : '500'
    loadError.value = (err as Error).message || '无法加载题目'
  } finally {
    loading.value = false
  }
}

const handleRecClick = (id: string) => {
  router.push(`/problem/${id}`)
  isSubmitMode.value = false
}

const handleDiscussClick = (id: string) => {
  router.push(`/discuss/${id}`)
}

const handleCreateDiscuss = () => {
  router.push(`/discuss/add?problemId=${problem.value.id}`)
}

const toggleSubmitMode = () => {
  if (!isSubmitMode.value && isActivityEnded.value) return
  isSubmitMode.value = !isSubmitMode.value
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(
  [() => route.params.id, () => activityId.value],
  ([newId]) => {
    if (newId && route.name === 'ProblemDetail') {
      fetchProblemDetail(newId as string)
      isSubmitMode.value = false
    }
  },
)

onMounted(() => {
  const pid = String(route.params.id)
  fetchProblemDetail(pid)
})

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<style scoped lang="less">
.problem-detail-container {
  width: 100%;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

.header-card,
.problem-card,
.sidebar-card,
.error-card {
  border: none !important;
  box-shadow: none !important;
  border-radius: 4px !important;
}

.error-card {
  padding: 56px 24px;
}

.loading-placeholder {
  min-height: 360px;
  border-radius: 4px;
  background: var(--oj-bg-card);
}

.header-card {
  margin-bottom: 10px;

  :deep(> .n-card__content) {
    padding: 20px 24px;
  }
}

.problem-card {
  :deep(> .n-card__content) {
    padding: 20px 24px;
  }
}

.sidebar-card {
  :deep(> .n-card__content) {
    padding: 12px 16px;
  }
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;

  .title-section {
    .problem-title {
      margin: 0;
      font-size: 26px;
      font-weight: 700;
      color: var(--oj-text-primary);
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 12px;

      .pid {
        font-size: 26px;
        color: var(--oj-text-secondary);
        font-weight: 500;
        font-family: monospace;
      }
    }
  }

  .stats-section {
    display: flex;
    flex-wrap: wrap;
    gap: 24px;
    font-size: 14px;
    color: var(--oj-text-secondary);

    .stat-item {
      display: flex;
      align-items: center;
      gap: 6px;

      .stat-icon {
        color: var(--oj-text-secondary);
        flex-shrink: 0;
      }

      .stat-icon-ratio {
        transform: translateY(-1.5px);
      }

      .highlight {
        color: var(--oj-text-primary);
        font-weight: 700;
      }

      .sub-text {
        font-size: 14px;
        color: var(--oj-text-tertiary);
        margin-left: 2px;
      }
    }
  }
}

.main-grid {
  align-items: start;
}

@media (min-width: 768px) {
  .sidebar-sticky {
    position: sticky;
    top: calc(var(--header-height) + 14px);
  }
}

.section-block {
  margin-bottom: 24px;

  &:last-child {
    margin-bottom: 0;
  }

  :deep(.github-markdown-body) {
    padding: 0;
    overflow-wrap: break-word;

    table {
      display: block;
      max-width: 100%;
      overflow-x: auto;
    }

    .katex-display {
      max-width: 100%;
      overflow-x: auto;
      overflow-y: hidden;
    }
  }
}

.sample-grid-item {
  display: flex;
}

.sample-box {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--oj-border-color);
  border-radius: 4px;
  overflow: hidden;
  background: var(--oj-bg-code);

  .sample-header {
    background-color: var(--oj-bg-muted);
    padding: 6px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid var(--oj-border-color);

    span {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--oj-text-secondary);
    }
  }

  .sample-content {
    flex: 1;
    margin: 0;
    padding: 12px 14px;
    min-height: 44px;
    max-height: 360px;
    overflow: auto;
    tab-size: 4;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--oj-text-primary);
    white-space: pre-wrap;
    word-break: break-word;
    background: var(--oj-bg-code);
  }
}

.detail-neutral-tag {
  font-weight: 400;
  border-radius: var(--oj-radius-sm);
}

.sidebar-card {
  .info-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .info-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    line-height: 1.6;

    &.tags-row {
      align-items: flex-start;

      .label {
        padding-top: 2px;
      }
    }

    .label {
      color: var(--oj-text-tertiary);
      flex-shrink: 0;
    }

    .value {
      color: var(--oj-text-primary);
      text-align: right;

      &.user-link {
        font-weight: 500;
      }
    }

    .tags-wrapper {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 6px;
    }
  }

  .submit-btn-wrapper {
    margin-top: 24px;

    .ended-alert {
      margin-bottom: 10px;
      font-size: 12.5px;
    }

    .submit-btn {
      font-weight: 700;
      height: 42px;
      font-size: 16px;
      border-radius: 3px;
      box-shadow: 0 4px 14px rgba(32, 128, 240, 0.3);
      transition: transform 0.3s ease, box-shadow 0.3s ease;

      &:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 6px 18px rgba(32, 128, 240, 0.4);
      }

      &:disabled {
        box-shadow: none;
      }
    }
  }
}

.link-btn {
  border: 0;
  background: transparent;
  padding: 0;
  font: inherit;

  &:focus-visible {
    outline: 2px solid var(--oj-color-primary);
    outline-offset: 2px;
    border-radius: 3px;
  }
}

.rec-list {
  background: transparent;
}

.rec-item {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 0;

  .rec-icon {
    color: var(--oj-text-tertiary);
    flex-shrink: 0;
  }

  .status-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    flex-shrink: 0;
  }

  .rec-id {
    font-weight: 600;
    font-size: 12.5px;
    color: var(--oj-text-secondary);
    flex-shrink: 0;
  }

  .rec-title {
    color: var(--oj-text-primary);
    flex: 1;
    min-width: 0;
    font-size: 13px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    &:hover {
      color: var(--oj-color-primary);
    }
  }
}
</style>
