<template>
  <div class="training-form-page">
    <div class="top-action-bar flat-card">
      <div class="bar-left">
        <n-button quaternary size="small" @click="router.push({ name: 'AdminTrainingList' })">
          <template #icon><n-icon><ArrowBackOutline /></n-icon></template>
          返回列表
        </n-button>
        <h2 class="page-title">{{ isEdit ? `编辑题单 #${trainingId}` : '添加题单' }}</h2>
      </div>
      <div v-if="!(isEdit && loadError)" class="bar-right">
        <n-button
          v-if="isEdit"
          size="small"
          secondary
          tag="a"
          :href="`/training/${trainingId}`"
          target="_blank"
        >
          前台预览
        </n-button>
        <n-button type="primary" size="small" :loading="loading" @click="onSubmit">
          保存
        </n-button>
      </div>
    </div>

    <n-card v-if="isEdit && loadError" :bordered="false" class="section-card">
      <n-result
        :status="loadErrorStatus"
        :title="loadErrorStatus === '403' ? '无权编辑该题单' : '题单不存在或已删除'"
        :description="loadError"
      >
        <template #footer>
          <n-button type="primary" size="small" @click="router.push({ name: 'AdminTrainingList' })">
            返回题单列表
          </n-button>
        </template>
      </n-result>
    </n-card>

    <n-spin v-else-if="isEdit && !hasLoaded" :show="true">
      <div class="loading-placeholder" />
    </n-spin>

    <div v-else class="form-stack">
      <!-- 1. 基础信息与访问权限 -->
      <n-card :bordered="false" class="section-card">
        <template #header>
          <div class="card-heading">
            <span class="step-num oj-mono">1</span>
            <span>基础信息与访问权限</span>
          </div>
        </template>

        <n-form :model="formValue" label-placement="top" size="small">
          <div class="grid-2">
            <n-form-item label="题单名称" path="title" required>
              <n-input v-model:value="formValue.title" placeholder="请输入题单名称" />
            </n-form-item>
            <n-form-item label="题单类型" path="type">
              <n-select v-model:value="formValue.type" :options="typeOptions" />
            </n-form-item>
          </div>

          <div class="grid-3">
            <n-form-item label="排序优先级">
              <n-input-number v-model:value="formValue.trainingOrder" :min="0" :max="100000" style="width: 100%" />
            </n-form-item>
            <n-form-item label="访问权限">
              <n-select
                v-model:value="formValue.permission"
                :options="[
                  { label: '公开', value: 'Public' },
                  { label: '口令 / 受限访问', value: 'Private' },
                ]"
              />
            </n-form-item>
            <n-form-item label="题单状态" path="status">
              <n-switch v-model:value="formValue.status">
                <template #checked>已发布</template>
                <template #unchecked>未发布</template>
              </n-switch>
            </n-form-item>
          </div>

          <n-form-item v-if="formValue.permission === 'Private'" label="访问口令">
            <n-input
              v-model:value="formValue.key"
              type="password"
              show-password-on="click"
              style="max-width: 360px"
              :placeholder="formValue.locked ? '留空保留原口令' : formValue.accountList.length ? '可选。现有名单继续生效' : '请输入口令'"
            />
          </n-form-item>

          <n-alert
            v-if="formValue.permission === 'Private' && formValue.accountList.length"
            type="info"
            :bordered="false"
            style="margin-bottom: 14px"
          >
            已限定 {{ formValue.accountList.length }} 个账号。
          </n-alert>

          <n-form-item label="分类标签" style="margin-bottom: 0">
            <n-dynamic-tags v-model:value="formValue.tags" />
          </n-form-item>
        </n-form>
      </n-card>

      <!-- 2. 题目编排 -->
      <n-card :bordered="false" class="section-card">
        <template #header>
          <div class="card-heading">
            <span class="step-num oj-mono">2</span>
            <span>题目编排（{{ formValue.problems.length }} 题）</span>
          </div>
        </template>

        <ProblemConfig
          v-model:modelValue="problemInput"
          :problems="formValue.problems"
          :loading="loading"
          enable-picker
          @add="handleAddProblem"
          @pick="handlePickProblems"
          @remove="handleRemoveProblem"
          @moveUp="handleMoveUp"
          @moveDown="handleMoveDown"
        />
      </n-card>

      <!-- 3. 题单描述 -->
      <n-card :bordered="false" class="section-card">
        <template #header>
          <div class="card-heading">
            <span class="step-num oj-mono">3</span>
            <span>题单描述</span>
          </div>
        </template>

        <v-md-editor v-model="formValue.description" height="360px" />
      </n-card>

      <div class="bottom-actions">
        <n-button size="small" @click="router.push({ name: 'AdminTrainingList' })">取消</n-button>
        <n-button type="primary" size="small" :loading="loading" @click="onSubmit">
          保存
        </n-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { ArrowBackOutline } from '@vicons/ionicons5'
import {
  NAlert,
  NButton,
  NCard,
  NDynamicTags,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NResult,
  NSelect,
  NSpin,
  NSwitch,
} from 'naive-ui'
import ProblemConfig from '@/components/ProblemConfig.vue'
import { dialog } from '@/utils/discreteApi'
import { useTrainingForm } from '@/composables/admin/useTrainingManage'

const props = withDefaults(
  defineProps<{
    isEdit?: boolean
    trainingId?: string
  }>(),
  {
    isEdit: false,
    trainingId: '',
  },
)

const router = useRouter()
const {
  formValue,
  typeOptions,
  problemInput,
  loading,
  hasLoaded,
  loadError,
  loadErrorStatus,
  handleAddProblem,
  handlePickProblems,
  handleRemoveProblem,
  handleMoveUp,
  handleMoveDown,
  handleSubmit,
  loadData,
} = useTrainingForm()

const baseline = ref('')
let bypassLeave = false

function snapshot() {
  const { key: _omitKey, ...rest } = formValue
  return JSON.stringify(rest)
}

const isDirty = computed(
  () => props.isEdit && hasLoaded.value && Boolean(baseline.value) && (snapshot() !== baseline.value || Boolean(formValue.key)),
)

watch(hasLoaded, (loaded) => {
  if (loaded && props.isEdit) {
    baseline.value = snapshot()
  }
})

function onSubmit() {
  return handleSubmit(props.isEdit, props.trainingId, () => {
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
    content: '当前题单修改尚未保存，确定离开页面吗？',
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

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  if (props.isEdit && props.trainingId) {
    void loadData(props.trainingId)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
})
</script>

<style scoped lang="less">
.training-form-page {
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
  align-items: start;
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
}
</style>
