<template>
  <div class="page-container page-shell">
    <div class="main-layout">
      <div class="layout-left">
        <AnnouncementCard />
        <RankListTable />
        <RecentDiscussions v-if="userStore.config.discussEnabled !== false" />
      </div>
      <div class="layout-right">
        <RecentContests />
        <UserSidePanel />
        <TopRatingList />
        <TopContributorList />
        <UserSearchBox />
        <FriendLinks />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import AnnouncementCard from './components/AnnouncementCard.vue'
import RankListTable from './components/RankListTable.vue'
import RecentDiscussions from './components/RecentDiscussions.vue'
import RecentContests from './components/RecentContests.vue'
import UserSidePanel from './components/UserSidePanel.vue'
import TopRatingList from './components/TopRatingList.vue'
import UserSearchBox from './components/UserSearchBox.vue'
import FriendLinks from './components/FriendLinks.vue'
import TopContributorList from './components/TopContributorList.vue'
import { useUserStore } from '@/stores/userStore'

defineOptions({ name: 'OjHomePage' })
const userStore = useUserStore()
</script>

<style scoped lang="less">
.page-container {
  width: 100%;
  margin: 0 auto;
}

.main-layout {
  display: grid;
  grid-template-columns: minmax(0, 65fr) minmax(0, 35fr);
  gap: 16px;
  align-items: start;
}

.layout-left,
.layout-right {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

@media (max-width: 1120px) {
  .main-layout {
    grid-template-columns: minmax(0, 62fr) minmax(320px, 38fr);
    gap: 14px;
  }
}

@media (max-width: 900px) {
  .main-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
}
</style>
