<template>
  <div class="submit-container">
    <h2 class="oj-section-heading">提交代码</h2>
    <n-divider style="margin: 12px 0 20px" />

    <n-alert v-if="disabled" type="warning" :bordered="false" style="margin-bottom: 16px">
      {{ disabledReason || '当前不可提交' }}
    </n-alert>

    <n-form ref="formRef" label-placement="top" size="medium">
      <n-form-item label="编程语言与编译器">
        <n-select
          v-model:value="language"
          :options="languageOptions"
          placeholder="选择语言"
          class="lang-select"
        />
      </n-form-item>

      <n-form-item label="源代码">
        <div class="editor-box">
          <codemirror
            v-model="code"
            placeholder="// 在此编写你的代码..."
            :style="{ height: '100%', width: '100%' }"
            :autofocus="true"
            :indent-with-tab="true"
            :tab-size="4"
            :extensions="extensions"
          />
        </div>
      </n-form-item>

      <div class="footer-actions">
        <div class="upload-area">
          <input ref="sourcePicker" hidden type="file" @change="handleFileChange" />
          <n-button secondary :loading="readingFile" @click="sourcePicker?.click()">
            <template #icon><n-icon><FolderOpenOutline /></n-icon></template>
            上传源码文件
          </n-button>
        </div>

        <div class="submit-area">
          <n-button
            type="primary"
            size="large"
            class="submit-btn"
            :loading="submitting"
            :disabled="disabled"
            @click="handleSubmit"
          >
            <template #icon>
              <n-icon><PaperPlaneOutline /></n-icon>
            </template>
            Submit
          </n-button>
        </div>
      </div>
    </n-form>
  </div>
</template>

<script setup lang="ts">
import { api } from '@/utils/api'
import { languages as languageNames } from '@/utils/dto'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/userStore'
import { ref, computed, watch } from 'vue'
import { useMessage } from 'naive-ui'
import { PaperPlaneOutline, FolderOpenOutline } from '@vicons/ionicons5'
import { Codemirror } from 'vue-codemirror'
import { cpp } from '@codemirror/lang-cpp'
import { java } from '@codemirror/lang-java'
import { python } from '@codemirror/lang-python'
import { go } from '@codemirror/lang-go'

const router = useRouter()
const message = useMessage()
const submitting = ref(false)
const readingFile = ref(false)
const sourcePicker = ref<HTMLInputElement>()

const props = defineProps<{
  languages: string[]
  disabled?: boolean
  disabledReason?: string
}>()
const route = useRoute()
const session = useUserStore()
const language = ref(props.languages[0] || '')
const code = ref('')

const languageOptions = computed(() =>
  props.languages.map((value) => ({ value, label: languageNames[value] })),
)
const activity = computed(() => Number(route.query.activity || route.query.cid || 0))
const draft = computed(() => {
  const fields = ['draft', session.userInfo.id, route.params.id, language.value]
  if (activity.value) fields.push(String(activity.value))
  return fields.join(':')
})

watch(
  () => props.languages,
  (allowed) => {
    if (!allowed.includes(language.value)) language.value = allowed[0] || ''
  },
)
watch(
  draft,
  (key) => {
    code.value = sessionStorage.getItem(key) || ''
  },
  { immediate: true, flush: 'sync' },
)
watch(
  code,
  (value) => sessionStorage.setItem(draft.value, value),
  { flush: 'sync' },
)

const extensions = computed(() => {
  switch (language.value) {
    case 'cpp':
    case 'c':
      return [cpp()]
    case 'java':
      return [java()]
    case 'python':
      return [python()]
    case 'go':
      return [go()]
    default:
      return [cpp()]
  }
})

const handleFileChange = async (event: Event) => {
  const picker = event.target as HTMLInputElement
  const file = picker.files?.[0]
  picker.value = ''
  if (!file) return
  if (file.size > 131072) return message.error('源文件不能超过 128 KiB')
  const key = draft.value
  readingFile.value = true
  try {
    const source = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    if (!source.trim()) return message.warning('源文件为空')
    if (draft.value === key && (!code.value || window.confirm('用本地文件替换当前代码？'))) {
      code.value = source
    }
  } catch {
    message.error('请使用 UTF-8 编码的源码文件')
  } finally {
    readingFile.value = false
  }
}

const handleSubmit = async () => {
  if (props.disabled) return
  if (!code.value.trim() || !language.value) return message.warning('请选择语言并输入代码')
  if (submitting.value) return
  submitting.value = true
  try {
    await api<{ id: number }>('/submissions', {
      problem: String(route.params.id),
      activity: activity.value,
      language: language.value,
      code: code.value,
    })
    const query: Record<string, string> = {}
    if (session.userInfo.username) {
      query.user = session.userInfo.username
    }
    if (activity.value) {
      query.activity = String(activity.value)
      query.cid = String(activity.value)
    }
    await router.push({ path: '/status', query })
  } catch (err) {
    message.error((err as Error).message)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped lang="less">
.lang-select {
  width: 280px;
  max-width: 100%;
}

.editor-box {
  width: 100%;
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  overflow: hidden;
  height: 480px;
  background-color: var(--oj-bg-code);
  font-size: 14px;
  font-family: var(--oj-font-mono);
}

.footer-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.submit-area {
  flex-shrink: 0;
}

.submit-btn {
  min-width: 132px;
  font-weight: 600;
}
</style>
