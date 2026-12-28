<template>
  <AuthCard
    title="找回密码"
    subtitle="通过已验证的账号邮箱重置登录密码"
    mode="reset"
  >
    <n-alert v-if="!userStore.canResetPassword" type="info" :bordered="false" class="reset-alert">
      本站暂未开放密码找回。
    </n-alert>

    <template v-else>
      <n-tabs v-model:value="step" type="line" animated class="auth-tabs">
        <n-tab-pane name="request" tab="发送验证码">
          <n-form class="reset-form" @submit.prevent="send">
            <n-form-item label="登录账号">
              <n-input
                v-model:value="username"
                size="large"
                placeholder="请输入登录账号"
                :input-props="{ autocomplete: 'username' }"
              />
            </n-form-item>
            <n-form-item label="已验证邮箱">
              <n-input
                v-model:value="email"
                size="large"
                placeholder="请输入已验证邮箱"
                :input-props="{ autocomplete: 'email' }"
              />
            </n-form-item>
            <n-button
              attr-type="submit"
              type="primary"
              size="large"
              block
              class="submit-btn"
              :loading="busy"
              :disabled="!username.trim() || !email.trim()"
            >
              发送验证码
            </n-button>
          </n-form>
        </n-tab-pane>

        <n-tab-pane name="confirm" tab="设置新密码">
          <n-form class="reset-form" @submit.prevent="confirm">
            <n-form-item label="邮件验证码">
              <n-input
                v-model:value="code"
                size="large"
                placeholder="请输入邮件验证码"
                :input-props="{ autocomplete: 'one-time-code' }"
              />
            </n-form-item>
            <n-form-item label="新密码">
              <n-input
                v-model:value="password"
                size="large"
                type="password"
                placeholder="至少 8 位"
                show-password-on="click"
                :input-props="{ autocomplete: 'new-password' }"
              />
            </n-form-item>
            <n-form-item
              label="确认新密码"
              :validation-status="passwordMismatch ? 'error' : undefined"
              :feedback="passwordMismatch ? '两次输入的新密码不一致' : undefined"
            >
              <n-input
                v-model:value="repeat"
                size="large"
                type="password"
                placeholder="再次输入新密码"
                show-password-on="click"
                :input-props="{ autocomplete: 'new-password' }"
              />
            </n-form-item>
            <n-button
              attr-type="submit"
              type="primary"
              size="large"
              block
              class="submit-btn"
              :loading="busy"
              :disabled="!code.trim() || password.length < 8 || passwordMismatch || !repeat"
            >
              更新密码
            </n-button>
          </n-form>
        </n-tab-pane>
      </n-tabs>
    </template>
  </AuthCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, useAction } from '@/utils/api'
import { useUserStore } from '@/stores/userStore'
import AuthCard from './AuthCard.vue'

const userStore = useUserStore()
const router = useRouter()
const { run, busy } = useAction()
const step = ref('request')
const username = ref('')
const email = ref('')
const code = ref('')
const password = ref('')
const repeat = ref('')
const passwordMismatch = computed(() => Boolean(repeat.value && password.value !== repeat.value))

function send() {
  if (!userStore.canResetPassword || !username.value.trim() || !email.value.trim()) return
  run(async () => {
    await api('/auth/password-reset/request', {
      username: username.value.trim(),
      email: email.value.trim(),
    })
    step.value = 'confirm'
  }, '若账号和已验证邮箱匹配，将收到验证码')
}

function confirm() {
  if (!userStore.canResetPassword || !code.value.trim() || password.value.length < 8) return
  run(async () => {
    if (password.value !== repeat.value) throw Error('两次输入的新密码不一致')
    await api('/auth/password-reset/confirm', {
      code: code.value.trim(),
      password: password.value,
    })
    password.value = repeat.value = code.value = ''
    userStore.clear()
    await router.replace('/login')
  }, '密码已更新，请重新登录')
}
</script>

<style scoped lang="less">
.reset-alert {
  border-radius: 10px;
}

.reset-form {
  margin-top: 10px;
}
</style>
