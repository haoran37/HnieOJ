<template>
  <div class="contest-mode-container">
    <div class="top-bar">
      <header class="header">
        <img src="@/assets/hie.svg" alt="HIE Logo" class="logo" />
        <div class="divider"></div>
        <div class="brand-info">
          <div class="brand-top">
            <h2 class="brand-name oj-mono">HnieOJ</h2>
            <span class="brand-tag">CONTEST NODE</span>
          </div>
          <div class="brand-bottom">
            <span class="brand-desc">Online Judge System</span>
          </div>
        </div>
      </header>

      <div class="server-status oj-mono">
        <div class="status-group">
          <div class="status-item">
            <span class="status-dot"></span>
            <span>Server Online: {{ hostname }}</span>
          </div>

          <div class="latency-item">
            LATENCY: <span class="latency-value oj-tabular">{{ latency }}</span>
          </div>

          <div class="status-divider"></div>

          <div class="time-item oj-tabular">
            <span>System Time:</span>
            <span>{{ systemTime }}</span>
          </div>
        </div>
      </div>
    </div>

    <main class="main-content">
      <n-spin :show="loading">
        <div class="title-section">
          <div v-if="contestInfo && ended" class="live-badge is-ended">
            <span class="live-dot"></span>
            比赛已结束
          </div>
          <div v-else-if="contestInfo && started" class="live-badge">
            <span class="live-dot"></span>
            比赛进行中
          </div>
          <h1 class="main-title">{{ contestInfo?.title || '比赛模式' }}</h1>
          <p v-if="contestInfo?.source" class="subtitle">
            {{ contestInfo.source }}
          </p>
        </div>

        <div v-if="contestInfo && !ended" class="timer-section">
          <div class="timer-display oj-mono">
            <div class="timer-block">
              <span class="timer-value oj-tabular">{{ timeRemaining.hours }}</span>
              <span class="timer-label">Hours</span>
            </div>
            <span class="timer-separator">:</span>
            <div class="timer-block">
              <span class="timer-value oj-tabular">{{ timeRemaining.minutes }}</span>
              <span class="timer-label">Minutes</span>
            </div>
            <span class="timer-separator">:</span>
            <div class="timer-block">
              <span class="timer-value accent oj-tabular">{{ timeRemaining.seconds }}</span>
              <span class="timer-label accent">Seconds</span>
            </div>
          </div>

          <p class="timer-footer">{{ started ? '距离比赛结束仅剩' : '距离比赛开始仅剩' }}</p>
        </div>

        <div v-else-if="contestInfo && ended" class="ended-section">
          <p class="ended-desc">
            本场比赛已于 <span class="oj-mono oj-tabular">{{ endedAtText }}</span> 结束，已停止参赛与提交。
          </p>
        </div>

        <div class="action-section">
          <template v-if="contestInfo && ended">
            <router-link
              v-if="!contestInfo.rankPrivate"
              :to="scoreboardPath"
              class="login-btn"
            >
              <span class="btn-bg"></span>
              <span class="btn-content">
                <span class="btn-text">查看榜单</span>
                <n-icon size="16"><ArrowForward /></n-icon>
              </span>
            </router-link>
            <p v-else class="login-hint">本场比赛榜单暂未公开</p>
          </template>

          <template v-else-if="contestInfo && started">
            <div class="action-buttons-row">
              <router-link :to="entry" class="login-btn">
                <span class="btn-bg"></span>
                <span class="btn-content">
                  <span class="btn-text">{{ userStore.isLogin ? '进入比赛' : '登录比赛系统' }}</span>
                  <n-icon size="16"><ArrowForward /></n-icon>
                </span>
              </router-link>
              <router-link
                v-if="!contestInfo.rankPrivate"
                :to="scoreboardPath"
                class="login-btn is-secondary"
              >
                <span class="btn-bg"></span>
                <span class="btn-content">
                  <span class="btn-text">查看榜单</span>
                  <n-icon size="16"><TrophyOutline /></n-icon>
                </span>
              </router-link>
            </div>
            <p v-if="!userStore.isLogin" class="login-hint">{{ accessHint }}</p>
          </template>

          <template v-else-if="contestInfo">
            <div v-if="userStore.isLogin && !userStore.isAdmin" class="waiting-card">
              <span class="waiting-title">已登录账号：{{ userStore.userInfo.username }}</span>
              <span class="waiting-desc">比赛尚未开始，开赛后将自动进入比赛页面</span>
              <n-button size="tiny" quaternary @click="handleLogout">退出登录</n-button>
            </div>
            <router-link v-else :to="entry" class="login-btn">
              <span class="btn-bg"></span>
              <span class="btn-content">
                <span class="btn-text">{{ userStore.isAdmin ? '进入比赛（管理员预览）' : '登录比赛系统' }}</span>
                <n-icon size="16"><ArrowForward /></n-icon>
              </span>
            </router-link>
            <p v-if="!userStore.isLogin" class="login-hint">{{ accessHint }}</p>
          </template>
        </div>
      </n-spin>
    </main>

    <div class="bg-watermark" aria-hidden="true">
      <span class="watermark-text oj-mono">HNIEOJ</span>
    </div>

    <footer class="footer-bar">
      <div class="footer-inner">
        <div class="footer-divider"></div>
        <div class="footer-org">主办单位：计算机科学与技术学院</div>
        <div class="footer-text oj-mono">MANAGED BY ACM LAB ALGORITHM TEAM</div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowForward, TrophyOutline } from '@vicons/ionicons5'
import { NButton, NSpin, NIcon } from 'naive-ui'
import { useContestMode } from '@/composables/admin/useContestMode'
import { useUserStore } from '@/stores/userStore'

const { contestInfo, loading, started, ended, timeRemaining, systemTime, latency, hostname } =
  useContestMode()
const userStore = useUserStore()
const router = useRouter()

const scoreboardPath = computed(() =>
  contestInfo.value ? `/contest/${contestInfo.value.id}/scoreboard` : '/contest-mode',
)

const endedAtText = computed(() => {
  if (!contestInfo.value?.end) return '--'
  return new Date(contestInfo.value.end * 1000).toLocaleString('zh-CN', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
})

const accessHint = computed(() => {
  const mode = contestInfo.value?.accessMode
  if (mode === 'private') return '私有比赛仅限白名单账号登录'
  if (mode === 'password') return '登录后需输入报名口令参赛'
  return '请使用参赛账号登录'
})

const entry = computed(() => {
  const target = '/contest/' + contestInfo.value?.id
  return userStore.isLogin ? target : { name: 'Login', query: { redirect: target } }
})

watch(
  [() => contestInfo.value, () => started.value, () => ended.value, () => userStore.isLogin],
  ([info, isStarted, isEnded, isLogin]) => {
    if (info && isStarted && !isEnded && isLogin && !userStore.isAdmin) {
      void router.replace({ name: 'ContestDetail', params: { contestId: String(info.id) } })
    }
  },
)

async function handleLogout() {
  await userStore.logout()
}
</script>

<style lang="less" scoped>
.contest-mode-container {
  --cm-primary: var(--oj-color-primary);
  --cm-accent: var(--oj-color-primary-hover);

  min-height: 100vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  overflow-x: hidden;
  user-select: none;
  background-color: var(--oj-bg-page);
  color: var(--oj-text-primary);
  font-family: var(--oj-font-sans);
  padding: 28px 36px;
  gap: 24px;

  @media (max-width: 720px) {
    padding: 20px 18px;
  }
}

.top-bar {
  position: relative;
  z-index: 20;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 16px;
}

.header {
  display: flex;
  align-items: center;
  gap: 14px;

  .logo {
    height: 44px;
    width: auto;
    object-fit: contain;
  }

  .divider {
    height: 36px;
    width: 1px;
    background-color: var(--oj-border-strong);
  }

  .brand-info {
    display: flex;
    flex-direction: column;
    gap: 4px;

    .brand-top {
      display: flex;
      align-items: center;
      gap: 8px;

      .brand-name {
        font-size: 20px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--oj-text-primary);
        line-height: 1;
        margin: 0;
      }

      .brand-tag {
        padding: 2px 6px;
        font-size: 10px;
        font-weight: 700;
        background-color: var(--oj-bg-muted);
        color: var(--oj-text-secondary);
        border-radius: var(--oj-radius-sm);
        border: 1px solid var(--oj-border-color);
        letter-spacing: 0.05em;
      }
    }

    .brand-desc {
      font-size: 11px;
      color: var(--oj-text-tertiary);
      text-transform: uppercase;
      letter-spacing: 0.1em;
      font-weight: 500;
    }
  }
}

.server-status {
  text-align: right;
  font-size: 12px;

  @media (max-width: 720px) {
    text-align: left;
  }

  .status-group {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;

    @media (max-width: 720px) {
      align-items: flex-start;
    }

    .status-item {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--oj-text-secondary);

      .status-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background-color: var(--oj-color-success);
        animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
      }
    }

    .latency-item {
      color: var(--oj-text-secondary);
      letter-spacing: 0.025em;

      .latency-value {
        color: var(--oj-color-success);
        font-weight: 700;
        margin-left: 4px;
      }
    }

    .status-divider {
      width: 128px;
      height: 1px;
      background-color: var(--oj-border-color);
      margin: 2px 0;
    }

    .time-item {
      color: var(--oj-text-secondary);
      letter-spacing: 0.04em;
      display: flex;
      align-items: center;
      gap: 6px;
    }
  }
}

.main-content {
  position: relative;
  z-index: 10;
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  padding: 20px 0;
}

.title-section {
  text-align: center;
  margin-bottom: 44px;

  .live-badge {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 12px;
    margin-bottom: 16px;
    border-radius: var(--oj-radius-sm);
    font-size: 13px;
    font-weight: 600;
    color: var(--oj-color-warning);
    background: var(--oj-color-warning-soft);
    border: 1px solid rgba(240, 160, 32, 0.35);

    .live-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--oj-color-warning);
      animation: pulse 1.6s ease-in-out infinite;
    }

    &.is-ended {
      color: var(--oj-text-secondary);
      background: var(--oj-bg-muted);
      border-color: var(--oj-border-strong);

      .live-dot {
        background: var(--oj-text-tertiary);
        animation: none;
      }
    }
  }

  .main-title {
    font-weight: 700;
    font-size: clamp(28px, 4.4vw, 52px);
    color: var(--oj-text-primary);
    letter-spacing: -0.015em;
    line-height: 1.2;
    margin: 0 0 14px;
  }

  .subtitle {
    font-size: 14px;
    color: var(--oj-text-secondary);
    letter-spacing: 0.14em;
    font-weight: 500;
    border-bottom: 1px solid var(--oj-border-color);
    padding: 0 36px 14px;
    display: inline-block;
    margin: 0;
  }
}

.timer-section {
  text-align: center;
  margin-bottom: 44px;

  .timer-display {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: clamp(12px, 2.5vw, 32px);
    color: var(--oj-text-primary);
  }

  .timer-block {
    display: flex;
    flex-direction: column;
    align-items: center;

    .timer-value {
      font-size: clamp(44px, 7vw, 88px);
      font-weight: 400;
      line-height: 1;

      &.accent {
        color: var(--cm-primary);
        font-weight: 600;
      }
    }

    .timer-label {
      font-size: 12px;
      color: var(--oj-text-tertiary);
      margin-top: 8px;
      text-transform: uppercase;
      letter-spacing: 0.1em;

      &.accent {
        color: var(--cm-primary);
        font-weight: 700;
      }
    }
  }

  .timer-separator {
    font-size: clamp(32px, 5vw, 60px);
    color: var(--oj-border-strong);
    margin-bottom: 24px;
    font-weight: 300;
  }

  .timer-footer {
    margin: 24px 0 0;
    font-size: 14px;
    color: var(--oj-text-secondary);
  }
}

.ended-section {
  text-align: center;
  margin-bottom: 36px;

  .ended-desc {
    margin: 0;
    font-size: 14.5px;
    color: var(--oj-text-secondary);
    line-height: 1.6;
  }
}

.action-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;

  .action-buttons-row {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 14px;
  }

  .waiting-card {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 14px 24px;
    border-radius: var(--oj-radius-sm);
    background: var(--oj-bg-card);
    border: 1px solid var(--oj-border-color);

    .waiting-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--oj-text-primary);
    }

    .waiting-desc {
      font-size: 12.5px;
      color: var(--oj-text-secondary);
    }
  }

  .login-btn {
    &.is-secondary {
      color: var(--oj-text-primary);
      border-color: var(--oj-border-strong);

      .btn-bg {
        background-color: var(--oj-bg-muted);
      }

      &:hover {
        color: var(--oj-text-primary);
        border-color: var(--cm-primary);
      }
    }
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 12px 36px;
    overflow: hidden;
    font-weight: 600;
    color: var(--cm-primary);
    text-decoration: none;
    transition: color 0.25s ease, border-color 0.25s ease;
    border: 1.5px solid var(--cm-primary);
    border-radius: var(--oj-radius-sm);
    background: var(--oj-bg-card);
    box-shadow: var(--oj-shadow-xs);

    &:hover {
      color: var(--oj-text-inverse);

      .btn-bg {
        opacity: 1;
      }

      .btn-content svg {
        transform: translateX(4px);
      }
    }

    &:focus-visible {
      outline: 2px solid var(--cm-accent);
      outline-offset: 2px;
    }

    .btn-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      background-color: var(--cm-primary);
      opacity: 0;
      transition: opacity 0.25s ease;
    }

    .btn-content {
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;

      .btn-text {
        letter-spacing: 0.08em;
        font-size: 14px;
        font-weight: 700;
      }

      svg {
        transition: transform 0.25s ease;
      }
    }
  }

  .login-hint {
    font-size: 12.5px;
    color: var(--oj-text-tertiary);
    margin: 0;
  }
}

.bg-watermark {
  position: fixed;
  bottom: -12px;
  left: 16px;
  z-index: 0;
  pointer-events: none;
  user-select: none;

  .watermark-text {
    font-weight: 900;
    font-size: clamp(96px, 14vw, 180px);
    color: var(--oj-border-strong);
    opacity: 0.22;
    line-height: 1;
    letter-spacing: -0.05em;
    white-space: nowrap;
  }
}

.footer-bar {
  position: relative;
  z-index: 20;
  display: flex;
  justify-content: flex-end;

  .footer-inner {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
  }

  .footer-divider {
    width: 180px;
    height: 1px;
    background-color: var(--oj-border-strong);
    margin-bottom: 4px;
  }

  .footer-org {
    color: var(--oj-text-primary);
    font-weight: 600;
    letter-spacing: 0.04em;
    font-size: 13.5px;
  }

  .footer-text {
    font-size: 11px;
    color: var(--oj-text-tertiary);
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}
</style>
