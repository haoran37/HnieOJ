<template>
  <div class="tag-manage-container">
    <n-card title="标签管理" :bordered="false" class="main-card">
      <template #header-extra>
        <n-space :size="8">
          <n-button
            size="small"
            type="primary"
            :loading="loading"
            :disabled="!ready || !isDirty || !!jsonError"
            @click="saveTagGroups"
          >
            保存修改
          </n-button>
          <n-button
            size="small"
            secondary
            :disabled="!ready || isDirty || loading || !tagOptions.length"
            @click="openRename"
          >
            重命名标签
          </n-button>
          <n-button size="small" type="info" secondary @click="handleExport">
            导出配置
          </n-button>
        </n-space>
      </template>

      <n-alert v-if="!ready && !loading" type="error" class="mb-3">
        加载标签配置失败。<n-button text @click="fetchTagGroups">重试</n-button>
      </n-alert>

      <div class="content-layout">
        <!-- Left: Visual Editor -->
        <div class="visual-editor">
          <n-scrollbar style="max-height: calc(100vh - 220px)">
            <transition-group name="list" tag="div" class="tag-group-list">
              <div v-for="(group, index) in tagGroups" :key="group._id" class="tag-group-item">
                <n-card size="small" class="group-card">
                  <template #header>
                    <n-input
                      v-model:value="group.title"
                      size="small"
                      placeholder="分类名称"
                      class="group-title-input"
                    />
                  </template>
                  <template #header-extra>
                    <n-space :size="4">
                      <n-button
                        size="tiny"
                        quaternary
                        circle
                        aria-label="上移分类"
                        :disabled="index === 0"
                        @click="moveTagGroup(index, 'up')"
                      >
                        <template #icon><n-icon><ArrowUpOutline /></n-icon></template>
                      </n-button>
                      <n-button
                        size="tiny"
                        quaternary
                        circle
                        aria-label="下移分类"
                        :disabled="index === tagGroups.length - 1"
                        @click="moveTagGroup(index, 'down')"
                      >
                        <template #icon><n-icon><ArrowDownOutline /></n-icon></template>
                      </n-button>
                      <n-popconfirm @positive-click="removeTagGroup(index)">
                        <template #trigger>
                          <n-button size="tiny" quaternary circle type="error" aria-label="删除分类">
                            <template #icon><n-icon><TrashOutline /></n-icon></template>
                          </n-button>
                        </template>
                        确定删除该分类吗？
                      </n-popconfirm>
                    </n-space>
                  </template>

                  <n-dynamic-tags v-model:value="group.tags" />
                </n-card>
              </div>
            </transition-group>

            <n-button dashed block size="small" class="add-btn" @click="addTagGroup">
              <template #icon><n-icon><AddOutline /></n-icon></template>
              添加新分类
            </n-button>
          </n-scrollbar>
        </div>

        <!-- Right: JSON Editor -->
        <div class="json-editor">
          <div class="json-header">
            <span>JSON 配置（双向绑定可直接修改）</span>
            <n-tag v-if="jsonError" type="error" :bordered="false" size="small">格式错误</n-tag>
            <n-tag v-else type="success" :bordered="false" size="small">格式正确</n-tag>
          </div>
          <div class="editor-box">
            <codemirror
              v-model="jsonString"
              placeholder="// JSON configuration..."
              :style="{ height: '100%', width: '100%' }"
              :autofocus="false"
              :indent-with-tab="true"
              :tab-size="2"
              :extensions="extensions"
              @change="handleJsonInput"
            />
          </div>
          <div v-if="jsonError" class="error-message">
            {{ jsonError }}
          </div>
        </div>
      </div>
    </n-card>

    <n-modal
      v-model:show="showRename"
      preset="card"
      title="重命名标签"
      style="width: min(480px, 92vw)"
    >
      <n-form label-placement="top" :disabled="loading">
        <n-form-item label="原标签">
          <n-select v-model:value="renameForm.from" :options="tagOptions" filterable placeholder="选择原标签" />
        </n-form-item>
        <n-form-item label="新名称">
          <n-input v-model:value="renameForm.to" placeholder="输入新标签名称" />
        </n-form-item>
      </n-form>
      <p class="rename-hint">保存后，使用该标签的题目将同步更新。</p>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" :disabled="loading" @click="showRename = false">取消</n-button>
          <n-button size="small" type="primary" :loading="loading" @click="renameTag">确认重命名</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script lang="ts" setup>
import { onMounted, computed } from 'vue'
import {
  NCard,
  NSpace,
  NButton,
  NInput,
  NDynamicTags,
  NScrollbar,
  NIcon,
  NPopconfirm,
  NTag,
  useDialog,
  useMessage,
} from 'naive-ui'
import { ArrowUpOutline, ArrowDownOutline, TrashOutline, AddOutline } from '@vicons/ionicons5'
import { Codemirror } from 'vue-codemirror'
import { json } from '@codemirror/lang-json'
import { Decoration, EditorView, MatchDecorator, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import { useAppStore } from '@/stores/app'
import { useTagManage } from '@/composables/admin/useTagManage'

const dialog = useDialog()
const message = useMessage()
const appStore = useAppStore()

const {
  loading,
  ready,
  isDirty,
  tagGroups,
  jsonString,
  jsonError,
  fetchTagGroups,
  saveTagGroups,
  addTagGroup,
  removeTagGroup,
  moveTagGroup,
  handleJsonInput,
  showRename,
  renameForm,
  tagOptions,
  openRename,
  renameTag,
} = useTagManage()

const jsonMatcher = new MatchDecorator({
  regexp: /"(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|[{}[\],:]/g,
  decoration: (match) => {
    const token = match[0]
    if (token.startsWith('"')) {
      const cls = /^"(?:\\.|[^"\\])*"$/.test(token) ? 'oj-json-token' : 'oj-json-str'
      return Decoration.mark({ class: cls })
    }
    if (/^-?\d/.test(token)) return Decoration.mark({ class: 'oj-json-num' })
    if (token === 'true' || token === 'false' || token === 'null') {
      return Decoration.mark({ class: 'oj-json-bool' })
    }
    return Decoration.mark({ class: 'oj-json-punct' })
  },
})

const jsonHighlightPlugin = ViewPlugin.fromClass(
  class {
    decorations = jsonMatcher.createDeco
    viewDecorations
    constructor(view: EditorView) {
      this.viewDecorations = this.decorations(view)
    }
    update(update: ViewUpdate) {
      this.viewDecorations = jsonMatcher.updateDeco(update, this.viewDecorations)
    }
  },
  { decorations: (v) => v.viewDecorations },
)

const keyMatcher = new MatchDecorator({
  regexp: /"(?:\\.|[^"\\])*"(?=\s*:)/g,
  decoration: Decoration.mark({ class: 'oj-json-key' }),
})

const jsonKeyPlugin = ViewPlugin.fromClass(
  class {
    viewDecorations
    constructor(view: EditorView) {
      this.viewDecorations = keyMatcher.createDeco(view)
    }
    update(update: ViewUpdate) {
      this.viewDecorations = keyMatcher.updateDeco(update, this.viewDecorations)
    }
  },
  { decorations: (v) => v.viewDecorations },
)

const extensions = computed(() => {
  const dark = appStore.darkMode
  const theme = EditorView.theme(
    {
      '&': {
        backgroundColor: dark ? '#12161f' : '#f8fafc',
        color: dark ? '#f1f4f9' : '#1f2d3d',
        fontSize: '13.5px',
      },
      '.cm-content': {
        fontFamily: 'var(--oj-font-mono)',
        caretColor: dark ? '#5b84ff' : '#2f6ee5',
      },
      '.cm-gutters': {
        backgroundColor: dark ? '#1b212d' : '#f1f4f9',
        color: dark ? '#8490a5' : '#6b7280',
        borderRight: dark ? '1px solid rgba(255, 255, 255, 0.09)' : '1px solid #e4e8f0',
      },
      '.cm-activeLine': {
        backgroundColor: dark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(15, 23, 42, 0.03)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: dark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)',
      },
      '.oj-json-token, .oj-json-token *': { color: dark ? '#86efac !important' : '#15803d !important' },
      '.oj-json-key, .oj-json-key *': { color: dark ? '#93c5fd !important' : '#1d4ed8 !important', fontWeight: '500' },
      '.oj-json-num, .oj-json-num *': { color: dark ? '#fcd34d !important' : '#b45309 !important' },
      '.oj-json-bool, .oj-json-bool *': { color: dark ? '#c4b5fd !important' : '#6d28d9 !important' },
      '.oj-json-punct, .oj-json-punct *': { color: dark ? '#94a3b8 !important' : '#64748b !important' },
    },
    { dark },
  )
  return [json(), jsonHighlightPlugin, jsonKeyPlugin, theme]
})

const handleExport = () => {
  if (jsonError.value) {
    dialog.warning({
      title: '格式错误',
      content: '当前 JSON 格式不正确，是否仍要导出？',
      positiveText: '继续导出',
      negativeText: '取消',
      onPositiveClick: () => downloadJson(),
    })
  } else {
    downloadJson()
  }
}

const downloadJson = () => {
  const blob = new Blob([jsonString.value], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'tags-config.json'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  message.success('配置已导出')
}

onMounted(() => {
  void fetchTagGroups()
})
</script>

<style scoped lang="less">
.tag-manage-container {
  .main-card {
    display: flex;
    flex-direction: column;
  }
}

.mb-3 {
  margin-bottom: 12px;
}

.content-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 24px;
  min-height: 520px;

  .visual-editor {
    min-width: 0;

    .tag-group-list {
      position: relative;
    }

    .tag-group-item {
      margin-bottom: 12px;

      .group-card {
        border: 1px solid var(--oj-border-color);
        transition: border-color 0.2s ease;

        &:hover {
          border-color: var(--oj-color-primary-border);
        }
      }

      .group-title-input {
        font-weight: 600;
        max-width: 220px;
      }
    }

    .add-btn {
      margin-top: 8px;
      height: 40px;
    }
  }

  .json-editor {
    min-width: 0;
    display: flex;
    flex-direction: column;
    border-left: 1px solid var(--oj-border-color);
    padding-left: 24px;

    .json-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      font-size: 13.5px;
      font-weight: 600;
      color: var(--oj-text-primary);
    }

    .editor-box {
      flex: 1;
      min-height: 460px;
      max-height: calc(100vh - 250px);
      border: 1px solid var(--oj-border-color);
      border-radius: var(--oj-radius-sm);
      overflow: hidden;
      background-color: var(--oj-bg-code);
    }

    .error-message {
      margin-top: 8px;
      color: var(--oj-color-danger);
      font-size: 12.5px;
    }
  }
}

.rename-hint {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--oj-text-secondary);
}

@media (max-width: 1024px) {
  .content-layout {
    grid-template-columns: 1fr;

    .json-editor {
      border-left: none;
      padding-left: 0;
      border-top: 1px solid var(--oj-border-color);
      padding-top: 20px;
    }
  }
}

.list-move,
.list-enter-active,
.list-leave-active {
  transition: all 0.25s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}

.list-leave-active {
  position: absolute;
  width: 100%;
}
</style>
