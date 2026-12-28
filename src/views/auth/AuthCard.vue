<template>
  <div class="auth-page">
    <header class="auth-header">
      <div class="auth-header-inner">
        <RouterLink
          :to="homeTarget"
          class="brand"
          :aria-label="session.config.contestId ? '返回比赛入口' : '返回首页'"
        >
          <img :src="session.config.logoUrl || logo" alt="" width="26" height="26" class="brand-logo" />
          <span class="brand-name">{{ session.siteName }}</span>
          <span class="brand-badge">账号中心</span>
        </RouterLink>

        <div class="header-actions">
          <button
            type="button"
            class="icon-pill"
            :aria-label="appStore.darkMode ? '切换浅色模式' : '切换深色模式'"
            :title="appStore.darkMode ? '切换浅色模式' : '切换深色模式'"
            @click="appStore.toggleDarkMode"
          >
            <n-icon :size="17">
              <SunnyOutline v-if="appStore.darkMode" />
              <MoonOutline v-else />
            </n-icon>
          </button>
          <RouterLink class="nav-pill" :to="backTarget">
            <n-icon :size="15"><ArrowBackOutline /></n-icon>
            <span>{{ backLabel }}</span>
          </RouterLink>
        </div>
      </div>
    </header>

    <main class="auth-main">
      <div class="auth-shell" :class="{ 'is-wide': wide }">
        <section class="auth-card">
          <div class="auth-heading">
            <h1 class="auth-title">{{ title }}</h1>
            <p v-if="subtitle" class="auth-subtitle">{{ subtitle }}</p>
          </div>

          <nav v-if="showModeTabs" class="auth-mode-tabs" aria-label="登录或注册">
            <RouterLink
              to="/login"
              class="mode-tab"
              :class="{ 'is-active': mode === 'login' }"
            >
              账号登录
            </RouterLink>
            <RouterLink
              to="/register"
              class="mode-tab"
              :class="{ 'is-active': mode === 'register' }"
            >
              新用户注册
            </RouterLink>
          </nav>

          <n-alert
            v-if="session.config.maintenanceMode"
            type="warning"
            :bordered="false"
            class="auth-alert"
          >
            系统维护中，仅管理员可登录
          </n-alert>

          <slot />
        </section>

        <footer class="auth-footer">
          <span>{{ session.siteName }} · 在线评测系统</span>
          <span v-if="session.config.icpCode" class="footer-sep" aria-hidden="true" />
          <span v-if="session.config.icpCode">{{ session.config.icpCode }}</span>
        </footer>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ArrowBackOutline, MoonOutline, SunnyOutline } from '@vicons/ionicons5'
import logo from '@/assets/hie.svg'
import { useAppStore } from '@/stores/app'
import { useUserStore } from '@/stores/userStore'

const props = defineProps<{
  title: string
  subtitle?: string
  login?: boolean
  wide?: boolean
  mode?: 'login' | 'register' | 'reset'
}>()

const session = useUserStore()
const appStore = useAppStore()

const homeTarget = computed(() => (session.config.contestId ? '/contest-mode' : '/'))
const backTarget = computed(() => (props.login ? homeTarget.value : '/login'))
const backLabel = computed(() =>
  props.login ? (session.config.contestId ? '返回比赛入口' : '返回首页') : '返回登录',
)
const showModeTabs = computed(
  () => session.canRegister && (props.mode === 'login' || props.mode === 'register'),
)
</script>

<style scoped lang="less">
.auth-page {
  --auth-font-body: 'Noto Sans SC', 'Source Han Sans CN', ui-sans-serif, -apple-system, system-ui,
    'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Segoe UI', Roboto, sans-serif;
  --auth-font-serif: 'Noto Serif SC', 'Noto Serif CJK SC', 'Songti SC', STSong, SimSun, Georgia,
    serif;

  --auth-canvas: var(--oj-bg-page);
  --auth-surface: #ffffff;
  --auth-border: #ddddd9;
  --auth-border-hover: #b8b8b3;
  --auth-ink: #1a1a1a;
  --auth-ink-hover: #333333;
  --auth-ink-pressed: #000000;
  --auth-ink-fg: #ffffff;
  --auth-fg: rgba(0, 0, 0, 0.88);
  --auth-fg-muted: rgba(0, 0, 0, 0.64);
  --auth-fg-tertiary: rgba(0, 0, 0, 0.48);
  --auth-accent: #0094fc;
  --auth-accent-hover: #3daeff;
  --auth-pill-hover: rgba(0, 0, 0, 0.06);
  --auth-input-bg: #ffffff;
  --auth-focus-ring: rgba(26, 26, 26, 0.08);
  --auth-shadow: 0 20px 32px rgb(0 0 0 / 6%);

  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--auth-canvas);
  color: var(--auth-fg);
  font-family: var(--auth-font-body);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.auth-header {
  position: sticky;
  top: 0;
  z-index: 20;
  height: 59px;
  flex-shrink: 0;
  background-color: var(--auth-canvas);
  border-bottom: 1px solid var(--auth-border);
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.auth-header-inner {
  max-width: 1440px;
  height: 100%;
  margin: 0 auto;
  padding: 0 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  text-decoration: none;
  color: var(--auth-ink);
  transition: opacity 0.15s ease;

  &:hover {
    opacity: 0.82;
  }
}

.brand-logo {
  width: 26px;
  height: 26px;
  object-fit: contain;
  flex-shrink: 0;
}

.brand-name {
  font-size: 15.5px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--auth-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 4px;
  background-color: var(--auth-ink);
  color: var(--auth-ink-fg);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
}

.header-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.icon-pill,
.nav-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  border-radius: 8px;
  border: 0;
  background: transparent;
  color: var(--auth-ink);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 400;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 160ms ease, transform 120ms ease, color 160ms ease;

  &:hover {
    background-color: var(--auth-pill-hover);
  }

  &:active {
    transform: scale(0.95);
  }

  &:focus-visible {
    outline: 2px solid var(--auth-ink);
    outline-offset: 2px;
  }
}

.icon-pill {
  width: 32px;
  padding: 0;
}

.nav-pill {
  padding: 0 10px;
}

.auth-main {
  flex: 1;
  display: grid;
  place-items: center;
  padding: 44px 24px 56px;
}

.auth-shell {
  width: min(100%, 430px);
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;

  &.is-wide {
    width: min(100%, 500px);
  }
}

.auth-card {
  width: 100%;
  padding: 40px;
  background-color: var(--auth-surface);
  border: 1px solid var(--auth-border);
  border-radius: 16px;
  box-shadow: var(--auth-shadow);
  display: flex;
  flex-direction: column;
  gap: 22px;
  text-align: left;
  overflow-wrap: anywhere;
  transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.auth-heading {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.auth-title {
  margin: 0;
  font-family: var(--auth-font-serif);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.28;
  letter-spacing: -0.02em;
  color: var(--auth-ink);
}

.auth-subtitle {
  margin: 0;
  font-family: var(--auth-font-body);
  font-size: 14px;
  font-weight: 400;
  line-height: 1.5;
  color: var(--auth-fg-muted);
}

.auth-mode-tabs {
  display: flex;
  align-items: center;
  gap: 22px;
  border-bottom: 1px solid var(--auth-border);
}

.mode-tab {
  position: relative;
  padding: 0 2px 12px;
  font-size: 13.5px;
  font-weight: 400;
  line-height: 1.4;
  color: var(--auth-fg-muted);
  text-decoration: none;
  white-space: nowrap;
  transition: color 150ms ease;

  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
    height: 2px;
    background-color: var(--auth-ink);
    opacity: 0;
    transition: opacity 160ms ease;
  }

  &:hover {
    color: var(--auth-ink);
  }

  &.is-active {
    font-weight: 600;
    color: var(--auth-ink);

    &::after {
      opacity: 1;
    }
  }
}

.auth-alert {
  border-radius: 10px;
}

.auth-footer {
  margin-top: 22px;
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--auth-fg-tertiary);
  text-align: center;
}

.footer-sep {
  width: 1px;
  height: 11px;
  background-color: var(--auth-border);
}

/* Scoped StepFun × MiniMax Naive UI Control Overrides */
.auth-card {
  :deep(.auth-fields) {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }

  :deep(.auth-field) {
    display: block;
    min-width: 0;
  }

  :deep(.auth-label) {
    display: block;
    margin-bottom: 6px;
    font-size: 13px;
    font-weight: 600;
    line-height: 1.5;
    color: var(--auth-fg);
  }

  :deep(.n-form-item-label__text) {
    font-size: 13px;
    font-weight: 600;
    color: var(--auth-fg);
  }

  :deep(.n-input) {
    --n-height: 44px;
    --n-font-size: 14px;
    --n-border-radius: 10px;
    --n-padding-left: 14px;
    --n-padding-right: 14px;
    --n-color: var(--auth-input-bg);
    --n-color-focus: var(--auth-input-bg);
    --n-border: 1px solid var(--auth-border);
    --n-border-hover: 1px solid var(--auth-border-hover);
    --n-border-focus: 1px solid var(--auth-ink);
    --n-box-shadow-focus: 0 0 0 3px var(--auth-focus-ring);
    --n-text-color: var(--auth-fg);
    --n-placeholder-color: var(--auth-fg-tertiary);
    --n-caret-color: var(--auth-ink);
    --n-icon-color: var(--auth-fg-muted);
    --n-icon-color-hover: var(--auth-fg);
    transition: border-color 150ms ease, box-shadow 150ms ease;
  }

  :deep(.n-select .n-base-selection) {
    --n-height: 44px;
    --n-font-size: 14px;
    --n-border-radius: 10px;
    --n-color: var(--auth-input-bg);
    --n-color-active: var(--auth-input-bg);
    --n-border: 1px solid var(--auth-border);
    --n-border-hover: 1px solid var(--auth-border-hover);
    --n-border-active: 1px solid var(--auth-ink);
    --n-border-focus: 1px solid var(--auth-ink);
    --n-box-shadow-active: 0 0 0 3px var(--auth-focus-ring);
    --n-box-shadow-focus: 0 0 0 3px var(--auth-focus-ring);
    --n-text-color: var(--auth-fg);
    --n-placeholder-color: var(--auth-fg-tertiary);
    --n-caret-color: var(--auth-ink);
  }

  :deep(.submit-btn.n-button) {
    margin-top: 4px;
    height: 46px;
    border-radius: 10px;
    font-size: 15px;
    font-weight: 500;
    background-color: var(--auth-ink) !important;
    border-color: var(--auth-ink) !important;
    color: var(--auth-ink-fg) !important;
    box-shadow: none !important;
    transition: background-color 150ms ease, opacity 150ms ease, transform 120ms ease;

    .n-button__border,
    .n-button__state-border {
      border-color: var(--auth-ink) !important;
    }

    .n-button__content {
      color: var(--auth-ink-fg) !important;
    }

    &:hover:not(:disabled):not(.n-button--disabled) {
      background-color: var(--auth-ink-hover) !important;
      border-color: var(--auth-ink-hover) !important;

      .n-button__border,
      .n-button__state-border {
        border-color: var(--auth-ink-hover) !important;
      }
    }

    &:active:not(:disabled):not(.n-button--disabled) {
      background-color: var(--auth-ink-pressed) !important;
      transform: scale(0.99);
    }

    &:disabled,
    &.n-button--disabled {
      opacity: 0.45 !important;
      background-color: var(--auth-ink) !important;
      border-color: var(--auth-ink) !important;
      cursor: not-allowed !important;
    }
  }

  :deep(.auth-inline-action.n-button) {
    height: 44px;
    padding: 0 14px;
    border-radius: 10px;
    font-size: 13.5px;
    font-weight: 500;
    background-color: var(--auth-input-bg) !important;
    color: var(--auth-accent) !important;
    white-space: nowrap;

    .n-button__border,
    .n-button__state-border {
      border-color: var(--auth-border) !important;
    }

    &:hover:not(:disabled):not(.n-button--disabled) {
      background-color: var(--auth-pill-hover) !important;
      color: var(--auth-accent-hover) !important;

      .n-button__border,
      .n-button__state-border {
        border-color: var(--auth-border-hover) !important;
      }
    }

    &:disabled,
    &.n-button--disabled {
      color: var(--auth-fg-tertiary) !important;
      opacity: 1 !important;
    }
  }

  :deep(.auth-link) {
    font-size: 13px;
    font-weight: 500;
    color: var(--auth-fg-muted);
    text-decoration: none;
    transition: color 150ms ease;

    &:hover {
      color: var(--auth-ink);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  }

  :deep(.auth-link-primary) {
    color: var(--auth-accent);

    &:hover {
      color: var(--auth-accent-hover);
    }
  }

  :deep(.auth-tabs.n-tabs) {
    .n-tabs-nav--line-type .n-tabs-nav-scroll-content {
      border-bottom-color: var(--auth-border) !important;
    }

    .n-tabs-bar {
      background-color: var(--auth-ink) !important;
      height: 2px !important;
    }

    .n-tabs-tab {
      font-size: 13.5px;
      font-weight: 400;
      color: var(--auth-fg-muted) !important;

      &:hover {
        color: var(--auth-ink) !important;
      }

      &.n-tabs-tab--active {
        font-weight: 600;
        color: var(--auth-ink) !important;
      }
    }
  }
}

@media (max-width: 1000px) {
  .auth-header-inner {
    padding: 0 24px;
  }
}

@media (max-width: 560px) {
  .auth-header-inner {
    padding: 0 14px;
  }

  .brand-badge {
    display: none;
  }

  .auth-main {
    padding: 24px 14px 36px;
  }

  .auth-card {
    padding: 28px 20px;
    gap: 18px;
    border-radius: 14px;
  }

  .auth-title {
    font-size: 24px;
  }

  .auth-mode-tabs {
    gap: 18px;
  }

  .mode-tab {
    font-size: 13px;
  }
}

html[data-theme='dark'] {
  .auth-page {
    --auth-canvas: #0d0f13;
    --auth-surface: #151820;
    --auth-border: rgba(255, 255, 255, 0.1);
    --auth-border-hover: rgba(255, 255, 255, 0.22);
    --auth-ink: #f5f5f2;
    --auth-ink-hover: #ffffff;
    --auth-ink-pressed: #e6e6e2;
    --auth-ink-fg: #141414;
    --auth-fg: rgba(255, 255, 255, 0.92);
    --auth-fg-muted: rgba(255, 255, 255, 0.62);
    --auth-fg-tertiary: rgba(255, 255, 255, 0.42);
    --auth-accent: #58b4ff;
    --auth-accent-hover: #7ec6ff;
    --auth-pill-hover: rgba(255, 255, 255, 0.08);
    --auth-input-bg: #10131a;
    --auth-focus-ring: rgba(255, 255, 255, 0.1);
    --auth-shadow: 0 20px 40px rgba(0, 0, 0, 0.45);
  }

  .brand-logo {
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.94);
    padding: 1.5px;
  }
}
</style>
