<template>
  <n-layout has-sider class="admin-layout">
    <n-layout-sider
      bordered
      collapse-mode="width"
      :collapsed-width="64"
      :width="228"
      :collapsed="sidebarCollapsed"
      content-style="display: flex; flex-direction: column; overflow: hidden"
      :show-trigger="!compact"
      class="admin-sider"
      @collapse="appStore.collapsed = true"
      @expand="appStore.collapsed = false"
    >
      <RouterLink :to="homeRoute" class="logo-wrapper" :class="{ collapsed: sidebarCollapsed }">
        <img :src="userStore.config.logoUrl || logo" alt="" class="logo-img" width="30" height="30" />
        <span class="logo-text">{{ userStore.siteName }} Admin</span>
      </RouterLink>

      <div class="menu-scroll">
        <n-menu
          v-model:expanded-keys="expandedKeys"
          :collapsed="sidebarCollapsed"
          :collapsed-width="64"
          :collapsed-icon-size="20"
          :options="menuOptions"
          :value="activeKey"
          :indent="22"
          class="admin-menu"
        />
      </div>
    </n-layout-sider>

    <n-layout class="main-layout" :native-scrollbar="false">
      <div class="flex-container">
        <n-layout-header bordered class="admin-header">
          <div class="header-left">
            <span v-if="compact">{{ breadcrumbs.at(-1)?.title || '管理后台' }}</span>
            <n-breadcrumb v-else>
              <n-breadcrumb-item @click="router.push(homeRoute)">管理后台</n-breadcrumb-item>
              <n-breadcrumb-item
                v-for="item in breadcrumbs"
                :key="item.key"
                :clickable="Boolean(item.to)"
                @click="item.to ? router.push(item.to) : undefined"
              >
                {{ item.title }}
              </n-breadcrumb-item>
            </n-breadcrumb>
          </div>

          <div class="header-right">
            <n-tooltip trigger="hover">
              <template #trigger>
                <n-button circle quaternary size="small" aria-label="返回主站" @click="router.push('/')">
                  <template #icon><n-icon><HomeOutline /></n-icon></template>
                </n-button>
              </template>
              返回主站
            </n-tooltip>

            <n-tooltip trigger="hover">
              <template #trigger>
                <n-button
                  circle
                  quaternary
                  size="small"
                  :aria-label="isFullScreen ? '退出全屏' : '进入全屏'"
                  @click="toggleFullScreen"
                >
                  <template #icon>
                    <n-icon>
                      <ExpandOutline v-if="!isFullScreen" />
                      <ContractOutline v-else />
                    </n-icon>
                  </template>
                </n-button>
              </template>
              {{ isFullScreen ? '退出全屏' : '全屏模式' }}
            </n-tooltip>

            <n-tooltip trigger="hover">
              <template #trigger>
                <n-button
                  circle
                  quaternary
                  size="small"
                  :aria-label="appStore.darkMode ? '切换浅色模式' : '切换深色模式'"
                  @click="appStore.toggleDarkMode"
                >
                  <template #icon>
                    <n-icon>
                      <Sunny v-if="appStore.darkMode" />
                      <Moon v-else />
                    </n-icon>
                  </template>
                </n-button>
              </template>
              {{ appStore.darkMode ? '切换浅色模式' : '切换深色模式' }}
            </n-tooltip>

            <n-divider vertical class="header-divider" />

            <n-dropdown :options="userOptions" @select="handleUserSelect">
              <button class="user-trigger" type="button" aria-label="打开用户菜单">
                <n-badge :dot="notificationStore.unreadCount > 0" :offset="[-2, 2]">
                  <n-avatar v-if="userStore.userInfo?.avatar" round :size="26" :src="userStore.userInfo.avatar" />
                  <n-avatar v-else round :size="26">
                    {{ avatarInitial }}
                  </n-avatar>
                </n-badge>
                <span class="username">{{ displayName }}</span>
                <n-tag
                  size="small"
                  :bordered="false"
                  :type="getRoleTagType(userStore.userInfo.role)"
                  class="role-badge"
                >
                  {{ getRoleLabel(userStore.userInfo.role) }}
                </n-tag>
              </button>
            </n-dropdown>
          </div>
        </n-layout-header>

        <n-layout-content :content-style="compact ? 'padding: 12px' : 'padding: 20px 24px'" class="admin-content">
          <router-view v-slot="{ Component }">
            <transition name="fade-slide" mode="out-in">
              <component :is="Component" />
            </transition>
          </router-view>
        </n-layout-content>
      </div>
    </n-layout>
  </n-layout>
</template>

<script setup lang="ts">
import logo from '@/assets/hie.svg'
import { computed, h, isRef, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import type { RouteLocationRaw, RouteRecordRaw } from 'vue-router'
import { NBadge, NIcon } from 'naive-ui'
import type { MenuOption, DropdownOption } from 'naive-ui'
import { useUserStore, UserRole } from '@/stores/userStore'
import { useAppStore } from '@/stores/app'
import { useNotificationStore } from '@/stores/notificationStore'
import { adminRouters } from '@/router/routers'
import { canAccessAdmin } from '@/router/adminAccess'
import { getRoleLabel, getRoleTagType } from '@/utils/adminUi'
import {
  LogOutOutline,
  PersonOutline,
  NotificationsOutline,
  HomeOutline,
  ExpandOutline,
  ContractOutline,
  Moon,
  Sunny,
} from '@vicons/ionicons5'

type MenuRoute = RouteRecordRaw & {
  children?: MenuRoute[]
  meta?: RouteRecordRaw['meta'] & { title?: string; icon?: unknown; hideInMenu?: boolean }
}

interface CrumbItem {
  key: string
  title: string
  to?: RouteLocationRaw
}

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const appStore = useAppStore()
const narrowScreen = window.matchMedia('(max-width: 760px)')
const compact = ref(narrowScreen.matches)
const sidebarCollapsed = computed(() => compact.value || appStore.collapsed)
const syncWidth = () => { compact.value = narrowScreen.matches }
const notificationStore = useNotificationStore()

const isFullScreen = ref(false)
const expandedKeys = ref<string[]>([])

const homeRoute = computed<RouteLocationRaw>(() =>
  userStore.userInfo.role === UserRole.TA ? { name: 'AdminProblemRejudge' } : '/admin',
)

const displayName = computed(
  () => userStore.userInfo?.name || userStore.userInfo?.username || 'Admin',
)

const avatarInitial = computed(() => displayName.value.slice(0, 1).toUpperCase())

const syncFullscreenState = () => {
  isFullScreen.value = Boolean(document.fullscreenElement)
}

onMounted(() => {
  narrowScreen.addEventListener('change', syncWidth)
  syncFullscreenState()
  document.addEventListener('fullscreenchange', syncFullscreenState)
})

onUnmounted(() => {
  narrowScreen.removeEventListener('change', syncWidth)
  document.removeEventListener('fullscreenchange', syncFullscreenState)
})

const toggleFullScreen = async () => {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen()
      return
    }
    await document.exitFullscreen()
  } catch (error) {
    console.error('Toggle fullscreen failed:', error)
  }
}

const renderIcon = (icon: unknown) => {
  const component = isRef(icon) ? icon.value : icon
  return () => h(NIcon, null, { default: () => h(component as object) })
}

const buildMenu = (routes: MenuRoute[]): MenuOption[] => {
  return routes
    .filter((item) => !item.meta?.hideInMenu)
    .map((item) => {
      const option: MenuOption = {
        label: item.children
          ? String(item.meta?.title ?? item.name)
          : () =>
              h(
                RouterLink,
                { to: { name: item.name as string } },
                {
                  default: () => String(item.meta?.title ?? item.name),
                },
              ),
        key: String(item.name),
        icon: item.meta?.icon ? renderIcon(item.meta.icon) : undefined,
      }

      if (item.children?.length) {
        option.children = buildMenu(item.children)
        if (!option.children.length) return null
      } else if (!canAccessAdmin(String(item.name), userStore.userInfo.role)) {
        return null
      }

      return option
    })
    .filter((option): option is MenuOption => option !== null)
}

const menuOptions = computed<MenuOption[]>(() => {
  return buildMenu((adminRouters.children ?? []) as MenuRoute[])
})

const activeKey = computed(() => (route.meta?.activeMenu as string) || (route.name as string))

watch(
  () => route.matched,
  (matched) => {
    const parents = matched
      .filter((item) => item.name && item.path !== '/admin' && item.name !== activeKey.value && item.name !== route.name)
      .map((item) => String(item.name))
    if (!parents.length) return
    const next = new Set(expandedKeys.value)
    let changed = false
    for (const key of parents) {
      if (!next.has(key)) {
        next.add(key)
        changed = true
      }
    }
    if (changed) expandedKeys.value = Array.from(next)
  },
  { immediate: true },
)

const breadcrumbs = computed<CrumbItem[]>(() => {
  const list: CrumbItem[] = []
  const matched = route.matched.filter((item) => item.meta?.title && item.path !== '/admin')
  const hideInMenu = Boolean(route.meta?.hideInMenu)
  const parentListName = route.meta?.activeMenu ? String(route.meta.activeMenu) : ''

  for (let i = 0; i < matched.length; i++) {
    const item = matched[i]!
    const isLast = i === matched.length - 1
    if (isLast && hideInMenu && parentListName && parentListName !== String(item.name)) {
      const resolved = router.resolve({ name: parentListName })
      if (resolved.meta?.title) {
        list.push({
          key: `parent-${parentListName}`,
          title: String(resolved.meta.title),
          to: { name: parentListName },
        })
      }
    }
    list.push({
      key: item.path,
      title: String(item.meta?.title || item.name),
    })
  }

  return list
})

const userOptions = computed<DropdownOption[]>(() => {
  const opts: DropdownOption[] = []
  if (userStore.userInfo.id) {
    opts.push({ label: '个人中心', key: 'profile', icon: renderIcon(PersonOutline) })
    opts.push({
      label: () =>
        h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } }, [
          '消息通知',
          notificationStore.unreadCount > 0 ? h(NBadge, { dot: true }) : null,
        ]),
      key: 'message',
      icon: renderIcon(NotificationsOutline),
    })
  }
  opts.push({ label: '退出登录', key: 'logout', icon: renderIcon(LogOutOutline) })
  return opts
})

const handleUserSelect = async (key: string | number) => {
  if (key === 'profile' && userStore.userInfo.id) {
    router.push(`/user/${userStore.userInfo.id}`)
    return
  }
  if (key === 'message' && userStore.userInfo.id) {
    router.push(`/user/${userStore.userInfo.id}/message`)
    return
  }
  if (key === 'logout') {
    if (!(await userStore.logout())) return
    router.push('/login')
  }
}
</script>

<style scoped lang="less">
.admin-layout {
  height: 100vh;
}

.admin-sider {
  background-color: var(--oj-bg-card);
}

.menu-scroll {
  flex: 1;
  min-height: 0;
  overflow: hidden auto;
  overscroll-behavior: contain;
}

.admin-menu {
  padding-top: 6px;
}

.flex-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.logo-wrapper {
  flex: 0 0 60px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding: 0 17px;
  overflow: hidden;
  text-decoration: none;
  background-color: var(--oj-bg-card);
  border-bottom: 1px solid var(--oj-border-color);
  box-sizing: border-box;
  transition: padding 0.2s ease;

  .logo-img {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
  }

  .logo-text {
    margin-left: 10px;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--oj-text-primary);
    white-space: nowrap;
    opacity: 1;
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: opacity 0.2s ease, max-width 0.2s ease, margin 0.2s ease;
  }

  &.collapsed {
    justify-content: center;
    padding: 0;

    .logo-text {
      opacity: 0;
      max-width: 0;
      margin-left: 0;
    }
  }
}

.admin-header {
  box-sizing: border-box;
  height: 60px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  z-index: 10;
  backdrop-filter: blur(12px);
  background: var(--oj-bg-header);
  border-bottom: 1px solid var(--oj-border-color);

  .header-left {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .header-divider {
    margin: 0 6px;
    height: 16px;
  }

  .user-trigger {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: var(--oj-radius-sm);
    border: 1px solid transparent;
    background: transparent;
    color: var(--oj-text-primary);
    font: inherit;
    font-size: 13.5px;
    font-weight: 500;
    transition: background-color 0.18s ease, border-color 0.18s ease;

    &:hover {
      background-color: var(--oj-bg-hover);
      border-color: var(--oj-border-color);
    }

    &:focus-visible {
      outline: 2px solid var(--oj-color-primary);
      outline-offset: 2px;
    }
  }

  .username {
    max-width: 140px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .role-badge {
    height: 20px;
    line-height: 20px;
    padding: 0 6px;
    font-size: 11.5px;
  }
}

@media (max-width: 760px) {
  .admin-header {
    padding: 0 12px;
    .username, .role-badge, .header-divider { display: none; }
    .header-right { gap: 0; }
  }
}

.admin-content {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  background-color: var(--oj-bg-page);
}

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: opacity 0.2s ease, transform 0.2s var(--oj-ease);
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(4px);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
