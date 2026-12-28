<template>
  <div class="status-code-view">
    <n-alert v-if="detail?.compilerOutput" type="warning" class="compiler-msg">
      <template #header>
        <div class="msg-header">
          <span>{{ compilerTitle }}</span>
          <n-button
            text
            size="tiny"
            :type="copiedKey === 'msg' ? 'success' : 'warning'"
            @click="handleCopy(detail.compilerOutput || '', 'msg')"
          >
            <template #icon>
              <n-icon>
                <CheckIcon v-if="copiedKey === 'msg'" />
                <CopyIcon v-else />
              </n-icon>
            </template>
            {{ copiedKey === 'msg' ? '已复制' : '复制' }}
          </n-button>
        </div>
      </template>
      <pre class="msg-content oj-mono">{{ detail.compilerOutput }}</pre>
    </n-alert>

    <div v-if="!detail?.codeVisible" class="code-locked">
      <n-empty description="仅提交者和教学管理人员可查看源代码">
        <template #icon>
          <n-icon :size="36"><LockIcon /></n-icon>
        </template>
      </n-empty>
    </div>

    <div v-else class="code-container">
      <div class="code-toolbar">
        <div class="lang-info">
          <span class="lang oj-mono">{{ detail.language }}</span>
          <span class="meta-sep" aria-hidden="true" />
          <span class="meta oj-tabular">共 {{ lineCount }} 行</span>
          <span class="meta-sep" aria-hidden="true" />
          <span class="meta oj-mono oj-tabular">{{ detail.codeLength }}</span>
        </div>
        <div class="toolbar-actions">
          <n-button
            size="tiny"
            :type="wordWrap ? 'primary' : 'default'"
            secondary
            @click="wordWrap = !wordWrap"
          >
            自动换行
          </n-button>
          <n-button
            size="tiny"
            :type="copiedKey === 'code' ? 'success' : 'primary'"
            secondary
            class="copy-btn"
            @click="handleCopy(detail.code, 'code')"
          >
            <template #icon>
              <n-icon>
                <CheckIcon v-if="copiedKey === 'code'" />
                <CopyIcon v-else />
              </n-icon>
            </template>
            {{ copiedKey === 'code' ? '已复制' : '复制代码' }}
          </n-button>
        </div>
      </div>

      <n-scrollbar x-scrollable style="max-height: 620px">
        <div class="code-scroll-inner" :class="{ 'is-wrap': wordWrap }">
          <n-code
            :code="detail.code"
            :language="highlightLang"
            :hljs="hljs"
            :trim="false"
            :word-wrap="wordWrap"
            show-line-numbers
            class="code-content"
          />
        </div>
      </n-scrollbar>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  CheckmarkOutline as CheckIcon,
  CopyOutline as CopyIcon,
  LockClosedOutline as LockIcon,
} from '@vicons/ionicons5'
import type { StatusDetail } from '@/composables/oj/useStatusDetail'
import { copyToClipboard } from '@/utils/clipboard'
import hljs from '@/utils/hljs'

const props = defineProps<{ detail: StatusDetail }>()

const wordWrap = ref(false)
const copiedKey = ref('')
let copyTimer: ReturnType<typeof setTimeout> | null = null

const compilerTitle = computed(() => {
  const status = props.detail?.status || ''
  if (status.includes('Compil')) return '编译器信息'
  return '评测信息'
})

const highlightLang = computed(() => {
  const raw = (props.detail?.language || '').toLowerCase().trim()
  if (raw.includes('python')) return 'python'
  if (raw.includes('java')) return 'java'
  if (raw.includes('go')) return 'go'
  if (raw.includes('c++') || raw.includes('cpp')) return 'cpp'
  if (raw === 'c' || /^c\d/.test(raw)) return 'c'
  return 'plaintext'
})

const lineCount = computed(() => {
  const code = props.detail?.code || ''
  if (!code) return 0
  return code.split('\n').length
})

const handleCopy = async (text: string, key: string) => {
  if (!text) return
  const ok = await copyToClipboard(text, '')
  if (!ok) return
  copiedKey.value = key
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 1500)
}

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<style scoped lang="less">
.compiler-msg {
  margin-bottom: 16px;

  .msg-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .msg-content {
    margin: 0;
    max-height: 280px;
    overflow: auto;
    font-size: 13px;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-word;
  }
}

.code-locked {
  padding: 56px 20px;
  border: 1px dashed var(--oj-border-strong);
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-muted);
}

.code-container {
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  overflow: hidden;
  background: var(--oj-bg-code);

  .code-toolbar {
    background: var(--oj-bg-muted);
    padding: 8px 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    border-bottom: 1px solid var(--oj-border-color);

    .lang-info {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12.5px;

      .lang {
        font-weight: 600;
        color: var(--oj-text-primary);
      }

      .meta-sep {
        width: 1px;
        height: 12px;
        background: var(--oj-border-strong);
      }

      .meta {
        color: var(--oj-text-tertiary);
      }
    }

    .toolbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }

  .code-scroll-inner {
    min-width: max-content;

    &.is-wrap {
      min-width: 0;
      width: 100%;
    }
  }

  .code-content {
    display: flex;
    padding: 14px 16px;
    font-family: var(--oj-font-mono);
    font-size: 13.5px;
    line-height: 1.6;
    tab-size: 4;

    :deep(.n-code__line-numbers) {
      min-width: 2.5em;
      padding-right: 12px;
      margin-right: 14px;
      border-right: 1px solid var(--oj-border-subtle);
      color: var(--oj-text-tertiary);
      user-select: none;
    }

    :deep(.__code__) {
      margin: 0;
      tab-size: 4;
    }
  }
}

html[data-theme='dark'] {
  .code-container {
    .code-content {
      :deep(.hljs-comment),
      :deep(.hljs-quote) {
        color: #7f8ca3;
      }

      :deep(.hljs-keyword),
      :deep(.hljs-selector-tag),
      :deep(.hljs-doctag) {
        color: #c792ea;
      }

      :deep(.hljs-string),
      :deep(.hljs-addition),
      :deep(.hljs-meta-string) {
        color: #86efac;
      }

      :deep(.hljs-number),
      :deep(.hljs-literal),
      :deep(.hljs-type),
      :deep(.hljs-attr) {
        color: #fbbf24;
      }

      :deep(.hljs-title),
      :deep(.hljs-meta),
      :deep(.hljs-built_in) {
        color: #7dd3fc;
      }
    }
  }
}
</style>
