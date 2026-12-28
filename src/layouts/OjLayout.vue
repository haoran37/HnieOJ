<template>
  <n-layout class="oj-layout">
    <n-layout-header class="header-container">
      <TopNavi />
    </n-layout-header>

    <n-layout-content class="content-limit-container">
      <div class="router-view-wrapper">
        <RouterView />
      </div>
    </n-layout-content>

    <n-layout-footer class="footer-container">
      <PageFooter />
    </n-layout-footer>
  </n-layout>
</template>

<style scoped lang="less">
.oj-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--oj-bg-page);
}

.header-container {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: var(--header-height);
  z-index: 1000;
  padding: 0;
  background: transparent;
}

.content-limit-container {
  flex: 1;
  background: var(--oj-bg-page);
  margin-top: var(--header-height);
  min-height: calc(100vh - var(--header-height) - 84px);
}

.router-view-wrapper {
  width: min(94%, var(--oj-content-max-width));
  max-width: var(--oj-content-max-width);
  margin: 0 auto;
  padding: 24px 0 36px;
  box-sizing: border-box;
}

.footer-container {
  background: transparent;
}

@media (max-width: 768px) {
  .router-view-wrapper {
    width: 100%;
    padding: 16px 14px 28px;
  }
}
</style>
