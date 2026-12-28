<template>
  <div class="error-page">
    <div class="error-card">
      <div class="error-brand">
        <img
          :src="userStore.config.logoUrl || logo"
          :alt="userStore.siteName"
          class="brand-logo"
          width="26"
          height="26"
        />
        <span class="brand-name">{{ userStore.siteName }}</span>
      </div>
      <n-result status="404" title="404 页面不存在" description="你访问的页面可能已移动或不存在">
        <template #footer>
          <n-space justify="center">
            <n-button secondary @click="goBack">返回上一页</n-button>
            <n-button type="primary" @click="router.push('/')">返回首页</n-button>
          </n-space>
        </template>
      </n-result>
    </div>
  </div>
</template>

<script setup lang="ts">
import logo from '@/assets/hie.svg'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/userStore'

defineOptions({ name: 'ErrorNotFoundPage' })

const router = useRouter()
const userStore = useUserStore()

const goBack = () => {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.push('/')
  }
}
</script>

<style scoped lang="less">
.error-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28px 16px;
  background: radial-gradient(
      circle at 20% 18%,
      var(--oj-color-primary-soft) 0%,
      transparent 48%
    ),
    radial-gradient(circle at 82% 84%, rgba(16, 185, 129, 0.08) 0%, transparent 45%),
    var(--oj-bg-page);
}

.error-card {
  width: 100%;
  max-width: 440px;
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-lg);
  box-shadow: var(--oj-shadow-md);
  padding: 28px 32px 34px;
}

.error-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 18px;

  .brand-logo {
    width: 26px;
    height: 26px;
  }

  .brand-name {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--oj-text-secondary);
  }
}
</style>
