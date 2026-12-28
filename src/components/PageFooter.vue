<template>
  <footer class="page-footer">
    <div class="content-limit-container">
      <div class="powered-info">{{ SITE_CONFIG.footer.poweredBy }}</div>

      <div class="copyright-info">
        <span>{{ SITE_CONFIG.footer.copyright }}</span>
        <span v-if="userStore.config.icpCode" class="divider">·</span>
        <a
          v-if="userStore.config.icpCode"
          :href="SITE_CONFIG.footer.icpLink"
          target="_blank"
          rel="noopener noreferrer"
          class="icp-link"
        >
          {{ userStore.config.icpCode }}
        </a>
      </div>
    </div>
  </footer>
</template>

<script lang="ts" setup>
import { SITE_CONFIG } from '@/configs'
import { useUserStore } from '@/stores/userStore'
const userStore = useUserStore()
</script>

<style scoped lang="less">
.page-footer {
  width: 100%;
  padding: 20px 0;
  background-color: var(--oj-bg-page);
  border-top: 1px solid var(--oj-border-color);
}

.content-limit-container {
  width: min(94%, var(--oj-content-max-width));
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  font-size: 12px;
  line-height: 1.7;
  gap: 4px;
}

.powered-info {
  color: var(--oj-text-tertiary);
}

.copyright-info {
  color: var(--oj-text-secondary);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;

  .divider {
    margin: 0 8px;
    color: var(--oj-border-strong);
  }
}

.icp-link {
  color: var(--oj-text-secondary);
  text-decoration: none;
  transition: color 0.18s ease;

  &:hover {
    color: var(--oj-color-primary);
  }
}
</style>
