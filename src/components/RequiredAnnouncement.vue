<template>
  <n-modal
    v-if="current"
    :show="true"
    preset="card"
    :title="current.title"
    class="required-announcement-modal"
    style="width: min(680px, 94vw)"
    :content-style="{ padding: '12px 24px 10px' }"
    :footer-style="{ padding: '10px 24px 14px' }"
    :mask-closable="!current.required"
    :close-on-esc="!current.required"
    :closable="!current.required"
    @update:show="dismiss"
  >
    <div v-if="current.required" class="required-hint">请阅读后点击右下角“确认”</div>
    <div class="required-body">
      <v-md-preview :text="current.body" />
    </div>
    <template #footer>
      <div class="required-footer">
        <n-button type="primary" size="small" :loading="busy" @click="acknowledge">确认</n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { api, useAction, useData } from '@/utils/api'
import { useUserStore } from '@/stores/userStore'

type Prompt = { id: number; title: string; body: string }
const userStore = useUserStore()
const enabled = computed(
  () =>
    userStore.isLogin &&
    !userStore.isAdmin &&
    !userStore.userInfo.resetRequired &&
    !userStore.config.contestId,
)
const { data, reload } = useData<Prompt[]>(
  () => (enabled.value ? '/me/announcements/required' : ''),
  () => 30000,
)
const { data: welcome, reload: reloadWelcome } = useData<{
  title?: string
  body?: string
  required?: boolean
}>(() => (enabled.value ? '/me/welcome' : ''))
const current = computed(() => {
  const prompt = data.value?.[0]
  if (prompt)
    return { ...prompt, required: true, endpoint: '/me/announcements/' + prompt.id + '/read' }
  if (welcome.value?.body)
    return {
      title: welcome.value.title,
      body: welcome.value.body,
      required: !!welcome.value.required,
      endpoint: '/me/welcome/read',
    }
  return undefined
})
const { busy, run } = useAction()
function acknowledge() {
  const row = current.value
  if (!row) return
  run(async () => {
    try {
      await api(row.endpoint, {}, 'PUT')
    } finally {
      await Promise.all([reload(), reloadWelcome()])
    }
  })
}
function dismiss(visible: boolean) {
  if (!visible && !current.value?.required) acknowledge()
}
</script>

<style scoped lang="less">
.required-hint {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
  margin-bottom: 8px;
}

.required-body {
  max-height: min(62vh, 520px);
  overflow-y: auto;

  :deep(.github-markdown-body) {
    padding: 0 !important;
  }

  :deep(.github-markdown-body > *:last-child) {
    margin-bottom: 0 !important;
  }
}

.required-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
