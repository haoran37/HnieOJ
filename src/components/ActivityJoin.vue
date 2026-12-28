<template>
  <div v-if="statusTag || canJoin || canCancel || showJoinedBadge" class="activity-join-bar">
    <n-tag v-if="statusTag" :type="statusTag.type" size="small" :bordered="false">
      {{ statusTag.text }}
    </n-tag>

    <n-button
      v-else-if="canJoin && activity?.locked"
      type="primary"
      size="small"
      @click="openPasswordModal"
    >
      <template #icon>
        <n-icon><LockIcon /></n-icon>
      </template>
      {{ activity.kind === 'contest' ? '报名参赛' : '口令加入' }}
    </n-button>

    <n-button
      v-else-if="canJoin"
      type="primary"
      size="small"
      :loading="busy"
      @click="joinDirect"
    >
      报名参赛
    </n-button>

    <template v-else>
      <n-tag v-if="showJoinedBadge" type="success" size="small" :bordered="false">已报名</n-tag>
      <n-popconfirm v-if="canCancel" @positive-click="cancel">
        <template #trigger>
          <n-button size="small" secondary type="error" :loading="busy">取消报名</n-button>
        </template>
        确定取消本场比赛报名吗？
      </n-popconfirm>
    </template>

    <n-modal
      v-model:show="showModal"
      preset="card"
      :title="activity?.kind === 'contest' ? '口令报名' : '口令加入'"
      :bordered="false"
      style="width: 380px; max-width: calc(100vw - 32px)"
    >
      <n-form label-placement="top" @submit.prevent="submitPassword">
        <n-form-item :label="activity?.kind === 'contest' ? '报名口令' : '加入口令'" required>
          <n-input
            v-model:value="key"
            type="password"
            show-password-on="click"
            placeholder="请输入口令"
            @keydown.enter.prevent="submitPassword"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer-actions">
          <n-button size="small" @click="showModal = false">取消</n-button>
          <n-button type="primary" size="small" :loading="busy" @click="submitPassword">
            确认
          </n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, ref } from 'vue'
import { LockClosedOutline as LockIcon } from '@vicons/ionicons5'
import { api, message, useAction, useData } from '@/utils/api'
import { useTimer } from '@/composables/useTime'
import type { ActivityDetail } from '@/utils/dto'
import { useUserStore } from '@/stores/userStore'

const props = withDefaults(
  defineProps<{
    id: string
    compact?: boolean
  }>(),
  { compact: false },
)

const emit = defineEmits<{
  (event: 'changed'): void
}>()

const instance = getCurrentInstance()
const hasChangedListener = computed(() => Boolean(instance?.vnode.props?.onChanged))

const userStore = useUserStore()
const { now } = useTimer()
const { data, reload } = useData<ActivityDetail>(() => '/activities/' + props.id)
const activity = computed(() => data.value?.activity)
const isTeamAccount = computed(() => userStore.userInfo?.accountType === 'team')
const isTeamContest = computed(() => activity.value?.kind === 'contest' && activity.value.teamSize > 1)

const accountTypeMismatch = computed(() => {
  const a = activity.value
  if (!a || a.kind !== 'contest' || !userStore.isLogin || userStore.isAdmin) return ''
  if (a.teamSize > 1 && !isTeamAccount.value) return '团队赛需使用团队账号'
  if (a.teamSize <= 1 && isTeamAccount.value) return '个人赛需使用个人账号'
  return ''
})

const statusTag = computed<{ text: string; type: 'success' | 'default' | 'warning' } | null>(() => {
  const a = activity.value
  if (!a || a.kind !== 'contest' || a.scope === 'EXTERNAL' || !userStore.isLogin) return null
  if (a.accessMode === 'private') {
    if (!a.eligible) return { text: '仅限白名单账号', type: 'default' }
    if (accountTypeMismatch.value) return { text: accountTypeMismatch.value, type: 'warning' }
    return null
  }
  if (!a.joined && accountTypeMismatch.value) {
    return { text: accountTypeMismatch.value, type: 'warning' }
  }
  return null
})

const canJoin = computed(() => {
  const a = activity.value
  if (!a || a.joined || a.scope === 'EXTERNAL') return false
  if (a.end && a.end * 1000 <= now.value.getTime()) return false
  if (a.kind === 'contest') {
    if (!a.public || !userStore.isLogin || a.accessMode === 'private' || accountTypeMismatch.value) return false
    return true
  }
  return a.locked
})

const showJoinedBadge = computed(
  () => !!activity.value && activity.value.kind === 'contest' && activity.value.joined,
)

const canCancel = computed(() => {
  const a = activity.value
  return (
    !userStore.isNavRestricted &&
    !!a &&
    a.kind === 'contest' &&
    a.joined &&
    a.scope !== 'EXTERNAL' &&
    a.start * 1000 > now.value.getTime()
  )
})

const { busy, run } = useAction()
const showModal = ref(false)
const key = ref('')

function openPasswordModal() {
  key.value = ''
  showModal.value = true
}

async function syncAfterMutation() {
  if (hasChangedListener.value) {
    await reload()
    emit('changed')
    return
  }
  window.location.reload()
}

function joinDirect() {
  if (isTeamContest.value && !isTeamAccount.value) {
    return message.warning('团队赛需使用团队账号')
  }
  run(async () => {
    await api('/activities/' + props.id + '/join', { key: '' })
    message.success('报名成功')
    await syncAfterMutation()
  })
}

function submitPassword() {
  if (!key.value.trim()) return message.warning('请输入口令')
  run(async () => {
    await api('/activities/' + props.id + '/join', { key: key.value })
    showModal.value = false
    message.success(activity.value?.kind === 'contest' ? '报名成功' : '加入成功')
    await syncAfterMutation()
  })
}

function cancel() {
  run(async () => {
    await api('/activities/' + props.id + '/join', undefined, 'DELETE')
    message.success('已取消报名')
    await syncAfterMutation()
  })
}
</script>

<style scoped lang="less">
.activity-join-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.modal-footer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
