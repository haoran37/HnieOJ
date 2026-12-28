<template>
  <header class="navi-bar">
    <div class="content-limit-container">
      <RouterLink class="logo-container" :to="logoTarget">
        <img :src="userStore.config.logoUrl || logo" alt="" width="34" height="34" />
        <span>{{ userStore.siteName }}</span>
      </RouterLink>

      <nav v-if="menuOptions.length" class="menu-wrapper" aria-label="主导航">
        <n-menu mode="horizontal" :options="menuOptions" :value="activeKey" />
      </nav>

      <div class="user-action-area">
        <n-tooltip trigger="hover">
          <template #trigger>
            <n-button
              quaternary
              circle
              size="small"
              class="theme-toggle-btn"
              :aria-label="appStore.darkMode ? '切换浅色模式' : '切换深色模式'"
              @click="appStore.toggleDarkMode"
            >
              <template #icon>
                <n-icon :size="18">
                  <SunnyOutline v-if="appStore.darkMode" />
                  <MoonOutline v-else />
                </n-icon>
              </template>
            </n-button>
          </template>
          {{ appStore.darkMode ? '切换浅色模式' : '切换深色模式' }}
        </n-tooltip>

        <n-space v-if="!userStore.isLogin" :size="10" align="center" class="desktop-auth">
          <n-button
            v-if="!userStore.isContestLocked || userStore.getContestPhase() !== 'ended'"
            quaternary
            @click="router.push('/login')"
          >
            登录
          </n-button>
          <n-button
            v-if="userStore.canRegister"
            secondary
            type="primary"
            @click="router.push('/register')"
          >
            注册
          </n-button>
        </n-space>

        <n-dropdown v-else :options="userOptions" trigger="hover" @select="handleUserSelect">
          <button class="user-info-trigger" type="button" aria-label="打开用户菜单">
            <n-badge
              :dot="notificationStore.unreadCount > 0 && !userStore.isNavRestricted"
              :offset="[-2, 2]"
            >
              <n-avatar v-if="userStore.userInfo?.avatar" round size="small" :src="userStore.userInfo.avatar" />
              <n-avatar v-else round size="small">
                {{ (userStore.userInfo?.name || userStore.userInfo?.username || 'U').slice(0, 1).toUpperCase() }}
              </n-avatar>
            </n-badge>
            <span class="username">{{ userStore.userInfo?.name || userStore.userInfo?.username }}</span>
            <n-icon class="arrow-icon" :size="14"><ChevronDownIcon /></n-icon>
          </button>
        </n-dropdown>

        <n-button
          quaternary
          circle
          size="small"
          class="mobile-menu-btn"
          aria-label="打开导航菜单"
          @click="mobileMenuOpen = true"
        >
          <template #icon><n-icon :size="20"><MenuOutline /></n-icon></template>
        </n-button>
      </div>
    </div>

    <n-drawer v-model:show="mobileMenuOpen" placement="right" :width="260">
      <n-drawer-content :title="userStore.siteName" closable>
        <n-menu
          :options="menuOptions"
          :value="activeKey"
          @update:value="mobileMenuOpen = false"
        />
        <n-divider />
        <n-space v-if="!userStore.isLogin" vertical>
          <n-button
            v-if="!userStore.isContestLocked || userStore.getContestPhase() !== 'ended'"
            block
            secondary
            @click="navigateMobile('/login')"
          >
            登录
          </n-button>
          <n-button
            v-if="userStore.canRegister"
            block
            type="primary"
            @click="navigateMobile('/register')"
          >
            注册
          </n-button>
        </n-space>
      </n-drawer-content>
    </n-drawer>
  </header>
</template>

<script lang="ts" setup>
import logo from '@/assets/hie.svg'
import { computed, h, ref } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { useAppStore } from '@/stores/app'
import { useNotificationStore } from '@/stores/notificationStore'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { NBadge, type DropdownOption, type MenuOption } from 'naive-ui'
import { ojRouters } from '@/router/routers'
import {
  ChevronDown as ChevronDownIcon,
  MenuOutline,
  MoonOutline,
  SunnyOutline,
} from '@vicons/ionicons5'

const userStore = useUserStore()
const appStore = useAppStore()
const notificationStore = useNotificationStore()
const route = useRoute()
const router = useRouter()
const mobileMenuOpen = ref(false)

const logoTarget = computed(() => {
  if (!userStore.isNavRestricted) return '/'
  if (userStore.isAccountContestLocked && !userStore.isContestLocked) {
    return `/contest/${userStore.scopedContestId}`
  }
  const cid = userStore.config.contestId
  if (userStore.isLogin && userStore.getContestPhase() === 'running' && cid) {
    return `/contest/${cid}`
  }
  return '/contest-mode'
})

const activeKey = computed(() => {
  if (userStore.isNavRestricted) {
    if (route.name === 'StatusList' || route.name === 'StatusDetail' || route.name === 'StatusInfo' || route.name === 'StatusCode') {
      return 'ContestModeStatus'
    }
    if (route.name === 'ContestScoreboard') return 'ContestModeScoreboard'
    return 'ContestModeHome'
  }
  return (route.meta?.activeMenu as string) || (route.name as string)
})

const menuOptions = computed<MenuOption[]>(() => {
  if (userStore.isContestLocked) {
    const cid = userStore.config.contestId
    const phase = userStore.getContestPhase()
    if (!userStore.isLogin || !cid || phase !== 'running') {
      return []
    }
    return [
      {
        key: 'ContestModeHome',
        label: () => h(RouterLink, { to: `/contest/${cid}` }, { default: () => '当前比赛' }),
      },
      {
        key: 'ContestModeStatus',
        label: () =>
          h(RouterLink, { to: `/status?activity=${cid}` }, { default: () => '提交状态' }),
      },
    ]
  }
  if (userStore.isAccountContestLocked) {
    const cid = userStore.scopedContestId
    const phase = userStore.getScopedContestPhase()
    const items: MenuOption[] = [
      {
        key: 'ContestModeHome',
        label: () => h(RouterLink, { to: `/contest/${cid}` }, { default: () => '当前比赛' }),
      },
    ]
    if (phase === 'running') {
      items.push({
        key: 'ContestModeStatus',
        label: () =>
          h(RouterLink, { to: `/status?activity=${cid}` }, { default: () => '提交状态' }),
      })
    }
    return items
  }
  const menuRoutes = ojRouters.children ?? []

  return menuRoutes
    .filter((item) => {
      if (item.meta?.hideInMenu || !item.meta?.title) return false
      if (item.name === 'DiscussList' && userStore.config.discussEnabled === false) return false
      return true
    })
    .map((item) => {
      const fullPath = item.path === '' ? '/' : `/${item.path}`
      return {
        key: item.name as string,
        label: () =>
          h(RouterLink, { to: fullPath }, { default: () => String(item.meta?.title ?? item.name) }),
      }
    })
})

const userOptions = computed<DropdownOption[]>(() => {
  if (userStore.isNavRestricted) {
    const locked: DropdownOption[] = []
    if (userStore.userInfo?.resetRequired) {
      locked.push({ label: '修改初始密码', key: 'setting' })
    }
    locked.push({ label: '退出登录', key: 'logout' })
    return locked
  }
  const base: DropdownOption[] = [
    { label: '个人中心', key: 'profile' },
    {
      label: () =>
        h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } }, [
          '消息通知',
          notificationStore.unreadCount > 0 ? h(NBadge, { dot: true }) : null,
        ]),
      key: 'message',
    },
    { type: 'divider', key: 'divider' },
    { label: '退出登录', key: 'logout' },
  ]

  if (userStore.isStaff) {
    base.splice(2, 0, { label: '后台管理', key: 'admin' })
  }

  return base
})

function navigateMobile(path: string) {
  mobileMenuOpen.value = false
  router.push(path)
}

async function handleUserSelect(key: string | number) {
  switch (key) {
    case 'profile':
      router.push(`/user/${userStore.userInfo?.id || 0}`)
      break
    case 'setting':
      router.push(`/user/${userStore.userInfo?.id || 0}/setting`)
      break
    case 'message':
      router.push(`/user/${userStore.userInfo?.id || 0}/message`)
      break
    case 'admin':
      router.push('/admin')
      break
    case 'logout':
      if (!(await userStore.logout())) return
      router.push(userStore.config.contestId ? '/contest-mode' : '/login')
      break
    default:
      break
  }
}
</script>

<style scoped lang="less">
@side-padding: 5%;
@logo-menu-gap: 44px;
@item-gap: 34px;
@font-size: 15px;
@line-thickness: 3px;

.navi-bar {
  background-color: rgba(247, 247, 245, 0.94);
  height: var(--header-height);
  width: 100%;
  position: relative;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--oj-border-color);
  display: flex;
  align-items: center;
  justify-content: center;
}

.content-limit-container {
  display: flex;
  align-items: center;
  width: 100%;
  height: 100%;
  padding: 0 @side-padding;
  box-sizing: border-box;
}

.logo-container {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  cursor: pointer;
  color: var(--oj-text-primary);
  text-decoration: none;

  span {
    padding: 0 10px;
    font-size: 18px;
    font-weight: 700;
    white-space: nowrap;
  }

  img {
    width: 34px;
    height: 34px;
    object-fit: contain;
  }
}

.menu-wrapper {
  margin-left: @logo-menu-gap;
  flex: 1;
  height: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
}

:deep(.n-menu.n-menu--horizontal) {
  height: 100%;
  align-items: center;

  .n-menu-item-content-bottom-line {
    display: none;
  }

  .n-menu-item {
    margin-right: @item-gap;
    height: 100%;
    display: flex;
    align-items: center;
  }

  .n-menu-item-content {
    padding: 0 !important;
    font-size: @font-size;
    font-weight: 600;
    color: var(--oj-text-secondary);
    height: 100%;
    display: flex;
    align-items: center;
    position: relative;
    transition: color 0.18s ease;

    &:hover {
      color: var(--oj-text-primary);
    }

    &.n-menu-item-content--selected {
      color: var(--oj-color-primary);

      &::after {
        content: '';
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: @line-thickness;
        background-color: var(--oj-color-primary);
        border-radius: 2px 2px 0 0;
      }
    }

    a {
      color: inherit;
      text-decoration: none;
    }
  }
}

.user-action-area {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
  flex-shrink: 0;
}

.theme-toggle-btn {
  color: var(--oj-text-secondary);

  &:hover {
    color: var(--oj-text-primary);
  }
}

.user-info-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 0;
  background: transparent;
  padding: 5px 10px;
  border-radius: var(--oj-radius-sm);
  color: var(--oj-text-primary);
  font: inherit;
  transition: background-color 0.18s ease;
  cursor: pointer;

  &:hover {
    background-color: var(--oj-bg-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--oj-color-primary);
    outline-offset: 2px;
  }

  .username {
    font-size: 14px;
    font-weight: 600;
    color: var(--oj-text-primary);
    max-width: 140px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .arrow-icon {
    color: var(--oj-text-tertiary);
  }
}

.mobile-menu-btn {
  display: none;
}

@media (max-width: 1120px) {
  .menu-wrapper {
    margin-left: 24px;
  }

  :deep(.n-menu.n-menu--horizontal .n-menu-item) {
    margin-right: 20px;
  }

  .user-info-trigger .username {
    display: none;
  }
}

@media (max-width: 840px) {
  .content-limit-container {
    padding: 0 16px;
  }

  .menu-wrapper,
  .desktop-auth {
    display: none;
  }

  .mobile-menu-btn {
    display: inline-flex;
  }
}

html[data-theme='dark'] {
  .navi-bar {
    background-color: rgba(14, 17, 23, 0.92);
  }
}
</style>
