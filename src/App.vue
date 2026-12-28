<template>
  <n-config-provider
    :theme="appStore.naiveTheme"
    :theme-overrides="themeOverrides"
    :locale="zhCN"
    :date-locale="dateZhCN"
  >
    <n-loading-bar-provider>
      <n-message-provider>
        <n-dialog-provider>
          <n-notification-provider>
            <n-alert
              v-if="userStore.config.maintenanceMode && !authPage"
              type="warning"
              :bordered="false"
              class="maintenance-banner"
            >
              系统维护中，仅管理员可登录。游客可继续浏览公开内容。
            </n-alert>
            <router-view />
            <RequiredAnnouncement />
            <SessionGuard />
          </n-notification-provider>
        </n-dialog-provider>
      </n-message-provider>
    </n-loading-bar-provider>
  </n-config-provider>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { zhCN, dateZhCN } from 'naive-ui'
import { useAppStore } from '@/stores/app'
import { useUserStore } from '@/stores/userStore'
import { useNotificationStore } from '@/stores/notificationStore'
import { getThemeOverrides } from '@/styles/theme'
import SessionGuard from '@/components/SessionGuard.vue'
import RequiredAnnouncement from '@/components/RequiredAnnouncement.vue'

const appStore = useAppStore()
const userStore = useUserStore()
const notificationStore = useNotificationStore()
const route = useRoute()

const authPage = computed(() => ['Login', 'Register', 'ResetPassword'].includes(String(route.name)))
let pollTimer: number
let checking = false

async function checkMaintenance() {
  if (checking || (!userStore.isLogin && !authPage.value && !userStore.config.maintenanceMode)) return
  checking = true
  try {
    await userStore.syncConfig()
  } finally {
    checking = false
  }
}

watch(
  () => userStore.config.maintenanceMode && userStore.isLogin && !userStore.isAdmin,
  (revoked) => {
    if (revoked) {
      window.dispatchEvent(new CustomEvent('session-ended', {
        detail: { code: 'SESSION_KICKED', message: '系统维护中，当前账号已退出登录' },
      }))
    }
  },
  { immediate: true },
)

const themeOverrides = computed(() => getThemeOverrides(appStore.darkMode))

const notificationEnabled = computed(
  () => userStore.isLogin && !userStore.isNavRestricted && !userStore.userInfo.resetRequired,
)

watch(
  notificationEnabled,
  (enabled) => {
    if (enabled) notificationStore.connect()
    else notificationStore.disconnect()
  },
  { immediate: true },
)

watchEffect(() => {
  document.title = route.meta.title
    ? `${String(route.meta.title)} - ${userStore.siteName}`
    : userStore.siteName
})

const handleResize = () => {
  appStore.setWidth(window.innerWidth)
}

onMounted(() => {
  handleResize()
  pollTimer = window.setInterval(checkMaintenance, 15000)
  window.addEventListener('focus', checkMaintenance)
  window.addEventListener('resize', handleResize, { passive: true })
})

onUnmounted(() => {
  window.clearInterval(pollTimer)
  window.removeEventListener('focus', checkMaintenance)
  notificationStore.disconnect()
  window.removeEventListener('resize', handleResize)
})
</script>

<style scoped>
.maintenance-banner {
  border-radius: 0;
}
</style>
