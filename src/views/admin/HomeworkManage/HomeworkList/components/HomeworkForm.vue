<template>
  <div class="homework-form-page">
    <div class="top-action-bar flat-card">
      <div class="bar-left">
        <n-button quaternary size="small" @click="goToList">
          <template #icon><n-icon><ArrowBackOutline /></n-icon></template>
          返回列表
        </n-button>
        <h2 class="page-title">{{ isEdit ? `编辑作业 #${homeworkId}` : '创建作业' }}</h2>
      </div>
      <div v-if="!(isEdit && loadError)" class="bar-right">
        <n-button
          v-if="isEdit"
          size="small"
          secondary
          tag="a"
          :href="`/homework/${homeworkId}`"
          target="_blank"
        >
          前台预览
        </n-button>
        <n-button type="primary" size="small" :loading="loading" @click="submitForm">
          {{ isEdit ? '保存修改' : '创建作业' }}
        </n-button>
      </div>
    </div>

    <n-card v-if="isEdit && loadError" :bordered="false" class="section-card">
      <n-result
        :status="loadErrorStatus"
        :title="loadErrorStatus === '403' ? '无权编辑该作业' : '作业不存在或已删除'"
        :description="loadError"
      >
        <template #footer>
          <n-button type="primary" size="small" @click="goToList">
            返回作业列表
          </n-button>
        </template>
      </n-result>
    </n-card>

    <n-spin v-else-if="isEdit && !hasLoaded" :show="true">
      <div class="loading-placeholder" />
    </n-spin>

    <template v-else>
      <div v-if="!isEdit && restoredDraft" class="draft-banner">
        <span>已恢复上次未保存的草稿</span>
        <n-button size="tiny" text type="primary" @click="clearLocalDraft">清空草稿</n-button>
      </div>

      <div class="form-stack">
        <!-- 1. 基础信息 -->
        <n-card :bordered="false" class="section-card">
          <template #header>
            <div class="card-heading">
              <span class="step-num oj-mono">1</span>
              <span>基础信息</span>
            </div>
          </template>

          <n-form :model="formValue" label-placement="top" size="small">
            <div class="grid-2">
              <n-form-item label="作业名称" required>
                <n-input v-model:value="formValue.title" placeholder="请输入作业名称" />
              </n-form-item>
              <n-form-item label="课程 / 来源">
                <n-input v-model:value="formValue.source" placeholder="例如：陈明远 · 数据结构" />
              </n-form-item>
            </div>

            <div class="grid-time">
              <n-form-item label="起止时间" required>
                <n-date-picker
                  v-model:value="formValue.timeRange"
                  type="datetimerange"
                  clearable
                  style="width: 100%"
                />
                <template #feedback>
                  <span v-if="durationLabel" class="duration-hint oj-tabular">{{ durationLabel }}</span>
                </template>
              </n-form-item>

              <n-form-item label="发布状态">
                <n-radio-group v-model:value="formValue.status" size="small">
                  <n-radio-button :value="true">发布</n-radio-button>
                  <n-radio-button :value="false">草稿</n-radio-button>
                </n-radio-group>
              </n-form-item>
            </div>

            <n-form-item label="标签">
              <n-dynamic-tags v-model:value="formValue.tags" />
            </n-form-item>
          </n-form>
        </n-card>

        <!-- 2. 赛制与成绩单 -->
        <n-card :bordered="false" class="section-card">
          <template #header>
            <div class="card-heading">
              <span class="step-num oj-mono">2</span>
              <span>赛制与成绩单</span>
            </div>
          </template>

          <n-form :model="formValue" label-placement="top" size="small">
            <div class="grid-2">
              <n-form-item label="评分模式">
                <n-radio-group v-model:value="formValue.rule" size="small">
                  <n-radio-button value="OI">OI（按最高分计分）</n-radio-button>
                  <n-radio-button value="ACM">ACM（按题数与罚时）</n-radio-button>
                </n-radio-group>
              </n-form-item>

              <n-form-item label="成绩单可见性">
                <n-radio-group v-model:value="formValue.rankPrivate" size="small">
                  <n-radio-button :value="false">公开成绩单</n-radio-button>
                  <n-radio-button :value="true">仅教师与管理员可见</n-radio-button>
                </n-radio-group>
              </n-form-item>
            </div>
          </n-form>
        </n-card>

        <!-- 3. 面向班级与限定名单 -->
        <n-card :bordered="false" class="section-card">
          <template #header>
            <div class="card-heading">
              <span class="step-num oj-mono">3</span>
              <span>面向班级与限定名单</span>
            </div>
          </template>

          <div class="scope-box">
            <!-- 教师少量班级：直接平铺勾选 -->
            <template v-if="useFlatClassPicker">
              <div class="scope-header">
                <span class="scope-sublabel">选择负责班级（{{ allClasses.length }} 个）</span>
                <n-space v-if="allClasses.length > 1" :size="8">
                  <n-button text size="tiny" type="primary" @click="handleToggleAllClasses(true)">
                    全选
                  </n-button>
                  <n-button text size="tiny" @click="handleToggleAllClasses(false)">
                    清空
                  </n-button>
                </n-space>
              </div>
              <div v-if="allClasses.length === 0" class="hint-text">
                暂未分配负责班级，请联系管理员配置班级任课信息
              </div>
              <n-checkbox-group v-else v-model:value="formValue.targetClassIds">
                <div class="flat-class-grid">
                  <label
                    v-for="c in allClasses"
                    :key="c.id"
                    class="flat-class-card"
                    :class="{ 'is-checked': formValue.targetClassIds.includes(c.id) }"
                  >
                    <n-checkbox :value="c.id" />
                    <div class="class-card-info">
                      <span class="class-name">{{ c.name }}</span>
                      <span class="class-meta">{{ c.college }} · {{ c.grade }}级</span>
                    </div>
                  </label>
                </div>
              </n-checkbox-group>
            </template>

            <!-- 管理员或班级较多：学院 / 年级级联 + 快速搜索 -->
            <template v-else>
              <div class="cascade-row">
                <n-select
                  v-model:value="studentSelectState.filterCollegeId"
                  :options="studentSelectState.colleges"
                  placeholder="选择学院"
                  size="small"
                  clearable
                  style="width: 220px"
                  @update:value="fetchMajors"
                />
                <n-select
                  v-model:value="studentSelectState.filterMajorId"
                  :options="studentSelectState.majors"
                  placeholder="选择年级"
                  size="small"
                  clearable
                  :disabled="!studentSelectState.filterCollegeId"
                  style="width: 150px"
                  @update:value="fetchClasses"
                />
                <n-input
                  v-model:value="classSearchKeyword"
                  placeholder="或按班级名快速搜索..."
                  size="small"
                  clearable
                  style="width: 220px"
                />
              </div>

              <div v-if="filteredCascadeClasses.length > 0" class="cascade-checkbox-box">
                <n-checkbox-group v-model:value="formValue.targetClassIds">
                  <div class="cascade-checkbox-grid">
                    <n-checkbox
                      v-for="c in filteredCascadeClasses"
                      :key="c.value"
                      :value="c.value"
                      :label="c.label"
                    />
                  </div>
                </n-checkbox-group>
              </div>
              <div v-else class="hint-text">
                请选择学院和年级，或在右侧直接搜索班级名称以勾选目标班级
              </div>
            </template>

            <div v-if="selectedClassList.length > 0" class="selected-classes-area">
              <div class="selected-label">已选班级（{{ selectedClassList.length }} 个）：</div>
              <n-space :size="[6, 6]">
                <n-tag
                  v-for="item in selectedClassList"
                  :key="item.value"
                  closable
                  size="small"
                  :color="NEUTRAL_TAG_COLOR"
                  @close="handleRemoveClass(item.value)"
                >
                  {{ item.label }}
                </n-tag>
              </n-space>
            </div>
          </div>

          <n-form :model="formValue" label-placement="top" size="small" class="roster-form">
            <n-form-item label="限定学生名单（可选）">
              <n-input
                v-model:value="formValue.accountNames"
                type="textarea"
                :rows="3"
                placeholder="每行一个登录账号。留空时分发给目标班级全体学生"
              />
              <template #feedback>
                <span class="roster-hint oj-tabular">
                  {{
                    rosterCount > 0
                      ? `当前已填写 ${rosterCount} 个账号，仅名单内学生可见`
                      : '留空则面向已选班级全体学生'
                  }}
                </span>
              </template>
            </n-form-item>
          </n-form>
        </n-card>

        <!-- 4. 题目编排与作业要求 -->
        <n-card :bordered="false" class="section-card">
          <template #header>
            <div class="card-heading">
              <span class="step-num oj-mono">4</span>
              <span>题目编排与作业要求</span>
            </div>
          </template>

          <ProblemConfig
            v-model="problemInput"
            :problems="formValue.problems"
            :loading="loading"
            editable-labels
            enable-picker
            @add="handleAddProblem"
            @pick="handlePickProblems"
            @remove="handleRemoveProblem"
            @moveUp="handleMoveUp"
            @moveDown="handleMoveDown"
          />

          <div class="desc-section">
            <div class="desc-label">作业要求</div>
            <div class="editor-wrap">
              <v-md-editor
                v-model="formValue.description"
                height="100%"
                placeholder="请输入作业要求与提交说明..."
              />
            </div>
          </div>
        </n-card>

        <div class="bottom-actions">
          <n-button size="small" @click="goToList">取消</n-button>
          <n-button type="primary" size="small" :loading="loading" @click="submitForm">
            {{ isEdit ? '保存修改' : '创建作业' }}
          </n-button>
        </div>
      </div>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ArrowBackOutline } from '@vicons/ionicons5'
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDatePicker,
  NDynamicTags,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NRadioButton,
  NRadioGroup,
  NResult,
  NSelect,
  NSpace,
  NSpin,
  NTag,
} from 'naive-ui'
import ProblemConfig from '@/components/ProblemConfig.vue'
import { useHomeworkForm } from '@/composables/admin/useHomeworkManage'
import { useUserStore } from '@/stores/userStore'
import { dialog } from '@/utils/discreteApi'

const DRAFT_KEY = 'hnieoj:admin-homework-draft:v1' + ':' + useUserStore().userInfo.id

const NEUTRAL_TAG_COLOR = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

const props = withDefaults(
  defineProps<{
    isEdit?: boolean
    homeworkId?: string
  }>(),
  {
    isEdit: false,
    homeworkId: '',
  },
)

const userStore = useUserStore()

const {
  formValue,
  allClasses,
  classSearchKeyword,
  studentSelectState,
  filteredCascadeClasses,
  selectedClassList,
  problemInput,
  loading,
  hasLoaded,
  loadError,
  loadErrorStatus,
  fetchMajors,
  fetchClasses,
  handleRemoveClass,
  handleToggleAllClasses,
  handleAddProblem,
  handlePickProblems,
  handleRemoveProblem,
  handleMoveUp,
  handleMoveDown,
  resetForm,
  loadForCreate,
  loadForEdit,
  handleSubmit,
  goToList,
} = useHomeworkForm()

const useFlatClassPicker = computed(() => !userStore.isAdmin && allClasses.value.length <= 12)

const durationLabel = computed(() => {
  const range = formValue.timeRange
  if (!range || range[1] <= range[0]) return ''
  const totalMinutes = Math.round((range[1] - range[0]) / 60000)
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days} 天`)
  if (hours > 0) parts.push(`${hours} 小时`)
  if (minutes > 0 || parts.length === 0) parts.push(`${minutes} 分钟`)
  return `总时长：${parts.join(' ')}`
})

const rosterCount = computed(
  () =>
    Array.from(
      new Set((formValue.accountNames || '').split(/[\s,，、]+/).filter(Boolean)),
    ).length,
)

// 草稿暂存（新建）与未保存离开拦截（编辑）
const restoredDraft = ref(false)
const initialSnapshot = ref('')
const skipLeaveGuard = ref(false)
let draftTimer: ReturnType<typeof setTimeout> | null = null

const serializeForm = () =>
  JSON.stringify({
    title: formValue.title,
    source: formValue.source,
    status: formValue.status,
    rule: formValue.rule,
    rankPrivate: formValue.rankPrivate,
    timeRange: formValue.timeRange,
    tags: formValue.tags,
    description: formValue.description,
    targetClassIds: formValue.targetClassIds,
    accountNames: formValue.accountNames,
    problems: formValue.problems,
  })

const isDirty = computed(
  () => props.isEdit && hasLoaded.value && !skipLeaveGuard.value && serializeForm() !== initialSnapshot.value,
)

function hasMeaningfulDraft(data: Partial<typeof formValue>) {
  return Boolean(
    data.title?.trim() ||
      data.source?.trim() ||
      data.description?.trim() ||
      data.accountNames?.trim() ||
      data.timeRange ||
      (Array.isArray(data.tags) && data.tags.length > 0) ||
      (Array.isArray(data.targetClassIds) && data.targetClassIds.length > 0) ||
      (Array.isArray(data.problems) && data.problems.length > 0),
  )
}

function restoreLocalDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && hasMeaningfulDraft(parsed)) {
      Object.assign(formValue, parsed)
      restoredDraft.value = true
    }
  } catch {
    // ignore malformed draft storage
  }
}

function clearLocalDraft() {
  localStorage.removeItem(DRAFT_KEY)
  restoredDraft.value = false
  resetForm()
}

function saveDraftNow() {
  if (props.isEdit || skipLeaveGuard.value) return
  try {
    if (hasMeaningfulDraft(formValue)) {
      localStorage.setItem(DRAFT_KEY, serializeForm())
    } else {
      localStorage.removeItem(DRAFT_KEY)
    }
  } catch {
    // ignore storage quota failures
  }
}

watch(
  formValue,
  () => {
    if (props.isEdit) return
    if (draftTimer) clearTimeout(draftTimer)
    draftTimer = setTimeout(saveDraftNow, 300)
  },
  { deep: true },
)

async function submitForm() {
  const ok = await handleSubmit(props.isEdit, props.homeworkId)
  if (!ok) return
  skipLeaveGuard.value = true
  if (!props.isEdit) {
    localStorage.removeItem(DRAFT_KEY)
    restoredDraft.value = false
  }
  await goToList()
}

function handleBeforeUnload(e: BeforeUnloadEvent) {
  if (!isDirty.value) return
  e.preventDefault()
  e.returnValue = ''
}

onBeforeRouteLeave((_to, _from, next) => {
  if (!isDirty.value) {
    next()
    return
  }
  dialog.warning({
    title: '有未保存的修改',
    content: '当前作业修改尚未保存，确定离开此页面吗？',
    positiveText: '离开',
    negativeText: '继续编辑',
    onPositiveClick: () => {
      skipLeaveGuard.value = true
      next()
    },
    onNegativeClick: () => next(false),
    onClose: () => next(false),
  })
})

async function initPage() {
  skipLeaveGuard.value = false
  if (props.isEdit && props.homeworkId) {
    await loadForEdit(props.homeworkId)
    if (hasLoaded.value) {
      initialSnapshot.value = serializeForm()
    }
  } else {
    restoreLocalDraft()
    await loadForCreate()
  }
}

watch(
  () => [props.isEdit, props.homeworkId],
  () => {
    void initPage()
  },
)

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  void initPage()
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  if (draftTimer) clearTimeout(draftTimer)
})
</script>

<style scoped lang="less">
.homework-form-page {
  max-width: 1080px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.top-action-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  border-radius: var(--oj-radius-sm);

  .bar-left {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .page-title {
    margin: 0;
    font-size: 16.5px;
    font-weight: 600;
    color: var(--oj-text-primary);
  }

  .bar-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.loading-placeholder {
  min-height: 360px;
  background: var(--oj-bg-card);
  border-radius: var(--oj-radius-sm);
}

.draft-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  font-size: 13px;
  color: var(--oj-color-info);
  background: rgba(32, 128, 240, 0.08);
  border: 1px solid rgba(32, 128, 240, 0.24);
  border-radius: var(--oj-radius-sm);
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-card {
  border-radius: var(--oj-radius-sm);

  .card-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 600;
    color: var(--oj-text-primary);

    .step-num {
      width: 22px;
      height: 22px;
      border-radius: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
      color: var(--oj-color-primary);
      background: var(--oj-color-primary-soft);
    }
  }
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
}

.grid-time {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 14px 20px;
  align-items: start;
}

.duration-hint,
.roster-hint {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.scope-box {
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  padding: 14px 16px;
  margin-bottom: 16px;

  .scope-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;

    .scope-sublabel {
      font-size: 13px;
      font-weight: 500;
      color: var(--oj-text-secondary);
    }
  }

  .flat-class-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 10px;
  }

  .flat-class-card {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: var(--oj-radius-sm);
    background: var(--oj-bg-card);
    border: 1px solid var(--oj-border-color);
    cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease;

    &:hover {
      border-color: var(--oj-color-primary);
    }

    &.is-checked {
      border-color: var(--oj-color-primary);
      background: var(--oj-color-primary-soft);
    }

    .class-card-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;

      .class-name {
        font-size: 13.5px;
        font-weight: 600;
        color: var(--oj-text-primary);
      }

      .class-meta {
        font-size: 12px;
        color: var(--oj-text-tertiary);
      }
    }
  }

  .cascade-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 10px;
  }

  .cascade-checkbox-box {
    max-height: 220px;
    overflow-y: auto;
    padding: 10px 12px;
    background: var(--oj-bg-card);
    border: 1px solid var(--oj-border-color);
    border-radius: var(--oj-radius-sm);
  }

  .cascade-checkbox-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 8px 14px;
  }

  .hint-text {
    font-size: 13px;
    color: var(--oj-text-tertiary);
    padding: 6px 0;
  }

  .selected-classes-area {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px dashed var(--oj-border-strong);

    .selected-label {
      font-size: 12.5px;
      color: var(--oj-text-secondary);
      margin-bottom: 8px;
    }
  }
}

.roster-form {
  margin-top: 4px;
}

.desc-section {
  margin-top: 8px;

  .desc-label {
    font-size: 13.5px;
    font-weight: 500;
    color: var(--oj-text-primary);
    margin-bottom: 8px;
  }

  .editor-wrap {
    width: 100%;
    height: 360px;
  }
}

.bottom-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-bottom: 20px;
}

@media (max-width: 768px) {
  .grid-2,
  .grid-time {
    grid-template-columns: 1fr;
  }
}
</style>
