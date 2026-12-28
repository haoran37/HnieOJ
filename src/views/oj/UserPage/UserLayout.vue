<template>
  <div class="user-layout-container">
    <div v-if="error && !loading && !profile" class="flat-card user-error-card">
      <n-result status="404" title="用户不存在或无法访问" :description="error">
        <template #footer>
          <n-space justify="center">
            <n-button secondary @click="goBack">返回上一页</n-button>
            <n-button type="primary" @click="router.push('/')">返回首页</n-button>
          </n-space>
        </template>
      </n-result>
    </div>

    <n-grid v-else :x-gap="18" :y-gap="18" cols="1 m:4" responsive="screen" item-responsive>
      <n-grid-item span="1 m:3">
        <div class="flat-card menu-wrapper">
          <n-tabs
            :key="`${isOwner ? 'own' : 'other'}-${userStore.config.discussEnabled !== false ? 'd1' : 'd0'}`"
            type="line"
            animated
            :value="currentTab"
            pane-style="display:none"
            @update:value="handleTabChange"
          >
            <n-tab name="home">主页</n-tab>
            <n-tab name="homework">作业</n-tab>
            <n-tab name="contest">比赛</n-tab>
            <n-tab name="training">题单</n-tab>
            <n-tab v-if="userStore.config.discussEnabled !== false" name="discuss">讨论</n-tab>
            <n-tab v-if="isOwner" name="message">
              <n-badge :dot="notificationStore.unreadCount > 0" :offset="[6, 2]">消息</n-badge>
            </n-tab>
            <n-tab v-if="isOwner" name="setting">设置</n-tab>
          </n-tabs>
        </div>

        <div class="main-view-wrapper">
          <router-view v-slot="{ Component }">
            <transition name="fade" mode="out-in">
              <component :is="Component" />
            </transition>
          </router-view>
        </div>
      </n-grid-item>

      <n-grid-item span="1 m:1">
        <UserSideBar />
      </n-grid-item>
    </n-grid>
  </div>
</template>

<script setup lang="ts">
import { computed, provide, ref, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useData } from '@/utils/api'
import { useUserStore } from '@/stores/userStore'
import { useNotificationStore } from '@/stores/notificationStore'
import type { Profile } from '@/utils/dto'
import UserSideBar from './components/UserSideBar.vue'
import { USER_PROFILE_KEY } from './profileContext'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const notificationStore = useNotificationStore()

const uid = computed(() => (typeof route.params.uid === 'string' ? route.params.uid : ''))
const {
  data: profile,
  loading,
  error,
  reload,
} = useData<Profile>(() => (uid.value ? '/users/' + uid.value : ''))
const isOwner = computed(() =>
  Boolean(userStore.isLogin && uid.value && uid.value === userStore.userInfo.id),
)

provide(USER_PROFILE_KEY, {
  profile,
  loading,
  error,
  reload,
  isOwner,
})

const currentTab = ref<'home' | string>('home')

const updateTab = () => {
  const name = route.name as string | undefined
  if (!name) {
    currentTab.value = 'home'
    return
  }
  if (name === 'UserHome') {
    currentTab.value = 'home'
  } else if (name.startsWith('User')) {
    currentTab.value = name.replace('User', '').toLowerCase()
  }
}

const handleTabChange = (val: string) => {
  currentTab.value = val
  const name =
    val === 'home' ? 'UserHome' : `User${val.charAt(0).toUpperCase()}${val.slice(1)}`

  router.push({ name })
}

const goBack = () => {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.push('/')
  }
}

watch(() => route.name, updateTab)
onMounted(updateTab)
</script>

<style scoped lang="less">
.user-layout-container {
  width: 100%;
  margin: 0 auto;
}

.user-error-card {
  padding: 56px 24px;
}

.menu-wrapper {
  padding: 4px 20px 0;
  margin-bottom: 16px;
}

.main-view-wrapper {
  min-height: 460px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.16s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
