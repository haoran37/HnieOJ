<template>
  <div class="problem-form-page">
    <div class="top-action-bar flat-card">
      <div class="bar-left">
        <n-button quaternary size="small" @click="router.push({ name: 'AdminProblemList' })">
          <template #icon><n-icon><ArrowBackOutline /></n-icon></template>
          返回列表
        </n-button>
        <h2 class="page-title">{{ isEdit ? `编辑题目 ${id}` : '添加题目' }}</h2>
      </div>
      <div v-if="!(isEdit && loadError)" class="bar-right">
        <n-button
          v-if="isEdit && problem.problem.problemId"
          size="small"
          secondary
          tag="a"
          :href="`/problem/${encodeURIComponent(problem.problem.problemId)}`"
          target="_blank"
        >
          前台预览
        </n-button>
        <n-button type="primary" size="small" :loading="loading" @click="onSubmit">
          {{ isEdit ? '保存修改' : '提交' }}
        </n-button>
      </div>
    </div>

    <n-card v-if="isEdit && loadError" :bordered="false" class="section-card">
      <n-result
        :status="loadErrorStatus"
        :title="loadErrorStatus === '403' ? '无权编辑该题目' : '题目不存在或已删除'"
        :description="loadError"
      >
        <template #footer>
          <n-button type="primary" size="small" @click="router.push({ name: 'AdminProblemList' })">
            返回题目列表
          </n-button>
        </template>
      </n-result>
    </n-card>

    <n-spin v-else-if="isEdit && !hasLoaded" :show="true">
      <div class="loading-placeholder" />
    </n-spin>

    <n-form
      v-else
      ref="formRef"
      :model="problem"
      :rules="rules"
      label-placement="top"
      size="small"
      class="form-stack"
    >
      <!-- 1. 基础信息与判题配置 -->
      <n-card :bordered="false" class="section-card">
        <template #header>
          <div class="card-heading">
            <span class="step-num oj-mono">1</span>
            <span>基础信息与判题配置</span>
          </div>
        </template>

        <div class="grid-2">
          <n-form-item label="标题" path="problem.title">
            <n-input v-model:value="problem.problem.title" placeholder="请输入题目标题" />
          </n-form-item>
          <n-form-item label="Display ID" path="problem.problemId">
            <n-input
              v-model:value="problem.problem.problemId"
              :disabled="isEdit"
              placeholder="请输入全站唯一 Display ID（如 P1001、H1000、CF1A）"
            />
          </n-form-item>
        </div>

        <div class="grid-2">
          <n-form-item label="判题模式">
            <n-radio-group v-model:value="problem.judgeMode" size="small">
              <n-radio-button value="default">普通判题</n-radio-button>
              <n-radio-button value="spj">特殊判题</n-radio-button>
              <n-radio-button value="interactive">交互判题</n-radio-button>
            </n-radio-group>
          </n-form-item>
          <n-form-item label="题目类型">
            <n-radio-group v-model:value="problem.problem.type" size="small">
              <n-radio-button :value="0">ACM</n-radio-button>
              <n-radio-button :value="1">OI</n-radio-button>
            </n-radio-group>
          </n-form-item>
        </div>

        <div class="grid-3">
          <n-form-item label="时间限制 (ms)">
            <n-input-number v-model:value="problem.problem.timeLimit" :min="0" placeholder="1000" style="width: 100%" />
          </n-form-item>
          <n-form-item label="空间限制 (MB)">
            <n-input-number v-model:value="problem.problem.memoryLimit" :min="0" placeholder="256" style="width: 100%" />
          </n-form-item>
          <n-form-item label="难度">
            <n-select v-model:value="problem.problem.difficulty" :options="difficultyOptions" />
          </n-form-item>
        </div>

        <n-form-item v-if="problem.problem.type === 1" label="OI 总分" style="max-width: 240px">
          <n-input-number v-model:value="problem.problem.ioScore" :min="0" placeholder="100" style="width: 100%" />
        </n-form-item>

        <n-form-item label="支持语言">
          <n-select v-model:value="problem.languages" multiple :options="languageOptions" placeholder="请选择支持的语言" />
        </n-form-item>

        <div class="grid-2">
          <n-form-item label="来源">
            <n-input-group>
              <n-select
                v-model:value="problem.problem.source"
                multiple
                filterable
                tag
                :show-arrow="false"
                placeholder="请选择来源"
              />
              <n-button type="primary" secondary @click="showSourceModal = true">选择来源</n-button>
            </n-input-group>
          </n-form-item>
          <n-form-item label="标签">
            <n-input-group>
              <n-select
                v-model:value="problem.tags"
                multiple
                filterable
                tag
                :show-arrow="false"
                placeholder="请选择标签"
              />
              <n-button type="primary" secondary @click="showAlgorithmModal = true">选择标签</n-button>
            </n-input-group>
          </n-form-item>
        </div>

        <div class="switch-row">
          <n-form-item label="公开状态">
            <n-switch v-model:value="problem.problem.auth" :checked-value="1" :unchecked-value="2">
              <template #checked>公开</template>
              <template #unchecked>私有</template>
            </n-switch>
          </n-form-item>
          <n-form-item label="去除行末空格">
            <n-switch v-model:value="problem.problem.isRemoveEndBlank" />
          </n-form-item>
          <n-form-item label="公开评测结果">
            <n-switch v-model:value="problem.problem.openCaseResult" />
          </n-form-item>
        </div>
      </n-card>

      <!-- 2. 题目内容与样例 -->
      <n-card :bordered="false" class="section-card">
        <template #header>
          <div class="card-heading">
            <span class="step-num oj-mono">2</span>
            <span>题目内容与样例</span>
          </div>
        </template>

        <n-form-item label="题目描述">
          <v-md-editor v-model="problem.problem.description" height="380px" />
        </n-form-item>

        <n-form-item label="输入描述">
          <v-md-editor v-model="problem.problem.input" height="220px" />
        </n-form-item>
        <n-form-item label="输出描述">
          <v-md-editor v-model="problem.problem.output" height="220px" />
        </n-form-item>

        <n-form-item label="样例">
          <div class="examples-container">
            <div class="examples-header">
              <span>输入样例</span>
              <span>输出样例</span>
              <span class="col-center">操作</span>
            </div>
            <div v-for="(example, index) in problem.problem.examples" :key="index" class="example-item">
              <n-input
                type="textarea"
                v-model:value="example.input"
                placeholder="输入..."
                :autosize="{ minRows: 2, maxRows: 5 }"
                class="oj-mono"
              />
              <n-input
                type="textarea"
                v-model:value="example.output"
                placeholder="输出..."
                :autosize="{ minRows: 2, maxRows: 5 }"
                class="oj-mono"
              />
              <div class="delete-btn-col">
                <n-button
                  v-if="problem.problem.examples.length > 1"
                  size="tiny"
                  secondary
                  type="error"
                  @click="removeExample(index)"
                >
                  <template #icon><n-icon><TrashOutline /></n-icon></template>
                </n-button>
              </div>
            </div>
            <n-button dashed block size="small" @click="addExample">
              <template #icon><n-icon><AddOutline /></n-icon></template>
              添加样例
            </n-button>
          </div>
        </n-form-item>

        <n-form-item label="提示" style="margin-bottom: 0">
          <v-md-editor v-model="problem.problem.hint" height="200px" />
        </n-form-item>
      </n-card>

      <!-- 3. 测试数据与校验程序 -->
      <n-card :bordered="false" class="section-card">
        <template #header>
          <div class="card-heading">
            <span class="step-num oj-mono">3</span>
            <span>测试数据与校验程序</span>
          </div>
        </template>

        <TestCases
          v-model="problem.testData.pairs"
          v-model:uploading="uploadingTests"
          :version="problem.testData.version"
          :problem-id="isEdit ? problem.problem.problemId : undefined"
          :saved="savedPairs"
          :disabled="loading"
        />

        <template v-if="problem.judgeMode !== 'default'">
          <n-divider style="margin: 18px 0 14px" />
          <n-form-item label="校验程序" style="margin-bottom: 0">
            <n-space vertical style="width: 100%" :size="10">
              <n-select v-model:value="problem.checker.language" :options="languageOptions" style="max-width: 220px" />
              <n-input
                v-model:value="problem.checker.source"
                type="textarea"
                :rows="10"
                placeholder="请输入校验程序源代码"
                class="oj-mono"
              />
            </n-space>
          </n-form-item>
        </template>
      </n-card>

      <div class="bottom-actions">
        <n-button size="small" @click="router.push({ name: 'AdminProblemList' })">取消</n-button>
        <n-button type="primary" size="small" :loading="loading" @click="onSubmit">
          {{ isEdit ? '保存修改' : '提交' }}
        </n-button>
      </div>
    </n-form>

    <TagSelectModal v-model:show="showSourceModal" v-model="problem.problem.source" mode="source" manage multiple />
    <TagSelectModal v-model:show="showAlgorithmModal" v-model="problem.tags" mode="algorithm" manage multiple />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { ArrowBackOutline, TrashOutline, AddOutline } from '@vicons/ionicons5'
import { dialog } from '@/utils/discreteApi'
import { useProblemForm } from '@/composables/admin/useProblemForm'
import TagSelectModal from '@/components/TagSelectModal.vue'
import TestCases from './TestCases.vue'

const router = useRouter()
const {
  id,
  isEdit,
  formRef,
  loading,
  hasLoaded,
  loadError,
  loadErrorStatus,
  savedPairs,
  uploadingTests,
  languageOptions,
  difficultyOptions,
  problem,
  rules,
  addExample,
  removeExample,
  showSourceModal,
  showAlgorithmModal,
  handleSubmit,
} = useProblemForm()

const baseline = ref('')
let bypassLeave = false

function snapshot() {
  return JSON.stringify({
    judgeMode: problem.judgeMode,
    languages: problem.languages,
    tags: problem.tags,
    problem: problem.problem,
    testData: problem.testData,
    checker: problem.checker,
  })
}

watch(
  hasLoaded,
  (loaded) => {
    if (loaded && isEdit.value) {
      baseline.value = snapshot()
    }
  },
)

const isDirty = computed(() => isEdit.value && hasLoaded.value && Boolean(baseline.value) && snapshot() !== baseline.value)

function onSubmit() {
  return handleSubmit(() => {
    bypassLeave = true
  })
}

function handleBeforeUnload(e: BeforeUnloadEvent) {
  if (!isDirty.value || bypassLeave) return
  e.preventDefault()
  e.returnValue = ''
}

onBeforeRouteLeave((_to, _from, next) => {
  if (!isDirty.value || bypassLeave) {
    next()
    return
  }
  dialog.warning({
    title: '有未保存的修改',
    content: '当前题目修改尚未保存，确定离开页面吗？',
    positiveText: '离开',
    negativeText: '继续编辑',
    onPositiveClick: () => {
      bypassLeave = true
      next()
    },
    onNegativeClick: () => next(false),
    onClose: () => next(false),
  })
})

onMounted(() => window.addEventListener('beforeunload', handleBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', handleBeforeUnload))
</script>

<style scoped lang="less">
.problem-form-page {
  max-width: 1120px;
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
      border-radius: var(--oj-radius-sm);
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
  gap: 0 18px;
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 18px;
}

.switch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 36px;
}

.field-hint {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}

.examples-container {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;

  .examples-header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 56px;
    gap: 10px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--oj-text-secondary);
  }

  .col-center {
    text-align: center;
  }

  .example-item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 56px;
    gap: 10px;
    align-items: start;
  }

  .delete-btn-col {
    display: flex;
    justify-content: center;
    padding-top: 4px;
  }
}

.bottom-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-bottom: 16px;
}

@media (max-width: 768px) {
  .grid-2,
  .grid-3 {
    grid-template-columns: 1fr;
  }

  .examples-container .examples-header {
    display: none;
  }

  .examples-container .example-item {
    grid-template-columns: 1fr;
  }
}
</style>
