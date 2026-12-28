<template>
  <AuthCard
    title="注册账号"
    :subtitle="`创建 ${session.siteName} 账号，加入在线评测与学习`"
    wide
    mode="register"
  >
    <n-alert v-if="!session.canRegister" type="info" :bordered="false" class="reg-alert">
      本站暂未开放注册
    </n-alert>

    <template v-else>
      <n-alert v-if="session.config.notice" type="info" :bordered="false" class="reg-alert">
        {{ session.config.notice }}
      </n-alert>

      <form class="auth-fields" @submit.prevent="submit">
        <div class="field-row-2">
          <label class="auth-field">
            <span class="auth-label">学号</span>
            <n-input
              v-model:value="username"
              size="large"
              autocomplete="username"
              placeholder="3–32 位字母、数字或 _ . -"
            />
          </label>
          <label class="auth-field">
            <span class="auth-label">姓名</span>
            <n-input v-model:value="name" size="large" placeholder="姓名或昵称" />
          </label>
        </div>

        <div class="auth-field">
          <span class="auth-label">学院</span>
          <n-select
            :value="collegeId"
            :options="colleges"
            size="large"
            placeholder="选择学院"
            filterable
            :loading="loading"
            :consistent-menu-width="false"
            @update:value="selectCollege"
          />
        </div>

        <div class="group">
          <div class="auth-field">
            <span class="auth-label">年级</span>
            <n-select
              :value="grade"
              :options="grades"
              size="large"
              placeholder="选择年级"
              :disabled="!collegeId"
              :loading="gradesLoading"
              :consistent-menu-width="false"
              @update:value="selectGrade"
            />
          </div>
          <div class="auth-field">
            <span class="auth-label">行政班级</span>
            <n-select
              v-model:value="classId"
              :options="classes"
              size="large"
              placeholder="选择班级"
              filterable
              :disabled="!grade"
              :loading="classesLoading"
              :consistent-menu-width="false"
            />
          </div>
        </div>

        <n-alert v-if="error" type="error" :bordered="false" class="reg-alert">
          {{ error }}
          <n-button text type="error" @click="reload">重新加载</n-button>
        </n-alert>

        <label class="auth-field">
          <span class="auth-label">{{ needsCode ? '邮箱' : '邮箱（选填）' }}</span>
          <n-input
            v-model:value="email"
            size="large"
            autocomplete="email"
            placeholder="输入邮箱地址"
            :input-props="{ type: 'email' }"
            :disabled="sending"
          />
        </label>

        <div v-if="needsCode" class="auth-field">
          <span class="auth-label">邮件验证码</span>
          <div class="verification">
            <n-input
              v-model:value="code"
              size="large"
              autocomplete="one-time-code"
              placeholder="输入验证码"
            />
            <n-button
              class="auth-inline-action"
              :loading="sending"
              :disabled="!validEmail || remaining > 0 || busy"
              @click="send"
            >
              {{ remaining ? remaining + ' 秒后重发' : '发送验证码' }}
            </n-button>
          </div>
        </div>

        <label class="auth-field">
          <span class="auth-label">密码</span>
          <n-input
            v-model:value="password"
            size="large"
            type="password"
            autocomplete="new-password"
            show-password-on="click"
            placeholder="至少 8 位"
          />
          <span v-if="password.length > 0" class="pwd-hint" :class="{ 'is-valid': password.length >= 8 }">
            {{ password.length >= 8 ? `密码长度符合要求（${password.length} 位）` : `已输入 ${password.length} 位，至少需要 8 位` }}
          </span>
        </label>

        <n-button
          type="primary"
          size="large"
          block
          attr-type="submit"
          class="submit-btn"
          :loading="busy"
          :disabled="!ready"
        >
          {{ session.config.registration === 'review' ? '提交注册申请' : '提交注册' }}
        </n-button>
      </form>
    </template>
  </AuthCard>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useClassFilters } from '@/composables/oj/useClassFilters'
import { useUserStore } from '@/stores/userStore'
import { api, message, useAction } from '@/utils/api'
import AuthCard from './AuthCard.vue'

const session = useUserStore()
const router = useRouter()
const {
  collegeId,
  grade,
  classId,
  colleges,
  grades,
  classes,
  selectCollege,
  selectGrade,
  loading,
  gradesLoading,
  classesLoading,
  error,
  reload,
} = useClassFilters(() => session.canRegister)

const username = ref('')
const name = ref('')
const password = ref('')
const email = ref('')
const code = ref('')
const needsCode = computed(() => !!session.config.registrationEmailRequired)
const validEmail = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))
const { busy, run } = useAction()
const { busy: sending, run: sendAction } = useAction()
const remaining = ref(0)
let timer: number
let disposed = false

onScopeDispose(() => {
  disposed = true
  window.clearInterval(timer)
})

watch(email, () => {
  code.value = ''
})

watch(
  () => session.canRegister,
  () => {
    selectCollege(null)
    password.value = code.value = ''
  },
)

const ready = computed(() =>
  Boolean(
    session.canRegister &&
      username.value.trim() &&
      name.value.trim() &&
      password.value.length >= 8 &&
      collegeId.value &&
      grade.value &&
      classId.value &&
      !sending.value &&
      (needsCode.value ? validEmail.value && code.value.trim() : !email.value.trim() || validEmail.value),
  ),
)

function send() {
  if (!session.canRegister || !needsCode.value || !validEmail.value || remaining.value || busy.value) {
    return
  }
  sendAction(async () => {
    await api('/auth/register/code', { email: email.value.trim() })
    if (disposed) return
    message.success('验证码已发送，请查收邮件')
    code.value = ''
    remaining.value = 60
    const deadline = Date.now() + 60000
    timer = window.setInterval(() => {
      remaining.value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      if (!remaining.value) window.clearInterval(timer)
    }, 1000)
  })
}

function submit() {
  if (!ready.value) return
  run(async () => {
    const result = await api<{ state: string }>('/auth/register', {
      username: username.value.trim(),
      name: name.value.trim(),
      password: password.value,
      email: email.value.trim(),
      code: needsCode.value ? code.value.trim() : undefined,
      extra: { collegeId: collegeId.value, grade: grade.value, classId: classId.value },
    })
    message.success(result.state === 'pending' ? '已提交注册申请，请等待审核' : '注册成功，请登录')
    await router.replace('/login')
  })
}
</script>

<style scoped lang="less">
.reg-alert {
  border-radius: 10px;
}

.field-row-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.group {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 12px;
}

.verification {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
}

.pwd-hint {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: var(--oj-text-tertiary);
  transition: color 150ms ease;

  &.is-valid {
    color: var(--oj-color-success);
  }
}

@media (max-width: 520px) {
  .field-row-2 {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}

@media (max-width: 390px) {
  .group {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}
</style>
