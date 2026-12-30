<template>
  <BoardCard title="用户">
    <template #icon>
      <n-icon :size="20"><UserIcon /></n-icon>
    </template>

    <div class="user-panel-content">
      <div class="left-info">
        <div class="stat-line">
          <n-icon :size="22" class="stat-icon blue-icon"><BarChartIcon /></n-icon>
          <span class="stat-label">评分:</span>
          <span class="stat-value oj-tabular"><span v-if="user.legacyRating">{{ userInfo.rating }}</span><RatingValue v-else :value="userInfo.rating" /></span>
        </div>
        <div class="stat-line">
          <n-icon :size="22" class="stat-icon red-icon"><RibbonIcon /></n-icon>
          <span class="stat-label">贡献:</span>
          <span class="stat-value oj-tabular">{{ userInfo.contribution }}</span>
        </div>

        <ul class="nav-list">
          <li v-for="item in menuItems" :key="item.key">
            <span class="dot">•</span>
            <n-button
              text
              type="primary"
              class="nav-link"
              @click="handleMenuClick(item.key)"
            >
              {{ item.label }}
            </n-button>
          </li>
        </ul>
      </div>

      <div class="right-avatar">
        <n-avatar
          :size="116"
          class="user-avatar"
          :src="user.userInfo.avatar"
        >
          {{ userInfo.displayName.slice(0, 1) }}
        </n-avatar>
        <div class="display-username" :title="userInfo.displayName">{{ userInfo.displayName }}</div>
      </div>
    </div>
  </BoardCard>
</template>

<script setup lang="ts">
import RatingValue from '@/components/RatingValue.vue'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/userStore'
import {
  PersonOutline as UserIcon,
  BarChart as BarChartIcon,
  Ribbon as RibbonIcon,
} from '@vicons/ionicons5'
import BoardCard from '@/components/BoardCard.vue'

const user = useUserStore()
const router = useRouter()

const userInfo = computed(() => ({
  displayName: user.userInfo.name || user.userInfo.username || '未登录',
  contribution: user.contribution,
  rating: user.rating,
}))

const menuItems = computed(() => {
  const base = '/user/' + user.userInfo.id
  return user.isLogin
    ? [
        { label: '设置', key: base + '/setting' },
        { label: '题单', key: base + '/training' },
        { label: '已提交', key: '/status?user=' + encodeURIComponent(user.userInfo.username) },
        { label: '作业', key: base + '/homework' },
        { label: '消息', key: base + '/message' },
        { label: '比赛', key: base + '/contest' },
      ]
    : [
        { label: '登录', key: '/login' },
        ...(!user.canRegister ? [] : [{ label: '注册', key: '/register' }]),
      ]
})

const handleMenuClick = (path: string) => router.push(path)
</script>

<style scoped lang="less">
.user-panel-content {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 6px 4px;
  gap: 12px;

  .left-info {
    flex: 1;
    min-width: 0;

    .stat-line {
      display: flex;
      align-items: center;
      margin-bottom: 8px;
      font-size: 16px;
      color: var(--oj-text-primary);

      .stat-icon {
        margin-right: 8px;
        flex-shrink: 0;

        &.red-icon {
          color: #b81d38;
        }

        &.blue-icon {
          color: #162d9e;
        }
      }

      .stat-label {
        font-weight: 700;
        font-size: 16px;
        margin-right: 4px;
      }

      .stat-value {
        font-weight: 700;
        font-size: 16px;
      }
    }

    .nav-list {
      list-style: none;
      padding: 0;
      margin: 12px 0 0 4px;

      li {
        display: flex;
        align-items: center;
        margin-bottom: 4px;

        .dot {
          margin-right: 8px;
          color: var(--oj-text-secondary);
          font-weight: 700;
        }

        .nav-link {
          font-size: 15px;
          font-weight: 600;
        }
      }
    }
  }

  .right-avatar {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;

    .user-avatar {
      background-color: var(--oj-color-primary);
      color: #ffffff;
      font-size: 42px;
      font-weight: 600;
      border-radius: var(--oj-radius-sm);
    }

    .display-username {
      font-size: 22px;
      font-weight: 700;
      color: var(--oj-text-primary);
      max-width: 132px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: center;
    }
  }
}

html[data-theme='dark'] {
  .user-panel-content .left-info .stat-line .stat-icon {
    &.blue-icon {
      color: #6b93ff;
    }

    &.red-icon {
      color: #f87171;
    }
  }
}
</style>
