<template>
  <AuthCard
    title="欢迎回来"
    :subtitle="`登录 ${session.siteName}，继续编程训练与竞赛`"
    login
    mode="login"
  >
    <n-alert
      v-if="session.config.contestId && session.config.contestMeta"
      :type="session.config.contestMeta.accessMode === 'private' ? 'warning' : 'info'"
      :bordered="false"
      class="contest-alert"
    >
      当前处于比赛模式：《{{ session.config.contestMeta.title }}》。{{ contestModeLoginHint }}
    </n-alert>

    <form class="auth-fields" @submit.prevent="submit">
      <label class="auth-field">
        <span class="auth-label">账号</span>
        <n-input
          v-model:value="username"
          size="large"
          autocomplete="username"
          placeholder="输入用户名"
        />
      </label>

      <label class="auth-field">
        <span class="auth-label">密码</span>
        <n-input
          v-model:value="password"
          size="large"
          type="password"
          autocomplete="current-password"
          show-password-on="click"
          placeholder="输入密码"
        />
      </label>

      <n-button
        type="primary"
        size="large"
        block
        attr-type="submit"
        class="submit-btn"
        :loading="busy"
        :disabled="!username.trim() || !password"
      >
        登录
      </n-button>
    </form>

    <div v-if="session.canResetPassword" class="links">
      <RouterLink to="/reset-password" class="auth-link">
        忘记密码
      </RouterLink>
    </div>
  </AuthCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, message, useAction } from '@/utils/api'
import { useUserStore } from '@/stores/userStore'
import AuthCard from './AuthCard.vue'

const session = useUserStore()
const route = useRoute()
const router = useRouter()
const username = ref('')
const password = ref('')
const { busy, run } = useAction()

const contestModeLoginHint = computed(() => {
  const mode = session.config.contestMeta?.accessMode
  if (mode === 'private') return '仅限白名单账号或管理员登录。'
  if (mode === 'password') return '登录后需使用报名口令参赛。'
  return '请使用参赛账号登录。'
})

function submit() {
  if (!username.value.trim() || !password.value) return
  run(async () => {
    const user = await api<{ id: number; resetRequired?: boolean }>('/auth/login', {
      username: username.value.trim(),
      password: password.value,
    }).catch((error) => {
      if (error.status === 503) void session.syncConfig()
      throw error
    })
    await session.refresh()
    if (!session.isLogin) return
    if (user.resetRequired) {
      message.warning('请修改初始密码')
      await router.replace('/user/' + user.id + '/setting')
      return
    }
    if (session.scopedContestId > 0) {
      await router.replace('/contest/' + session.scopedContestId)
      return
    }
    const target = String(route.query.redirect || '/')
    await router.replace(
      /^\/(?![/\\])/.test(target) && !['/login', '/register'].includes(target) ? target : '/',
    )
  })
}
</script>

<style scoped lang="less">
.contest-alert {
  border-radius: 10px;
}

.links {
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: 2px;
}
</style>
