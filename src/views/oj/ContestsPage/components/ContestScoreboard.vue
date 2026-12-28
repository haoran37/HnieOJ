<template>
  <div class="contest-scoreboard">
    <div v-if="boardVisible" class="toolbar">
      <div class="left">
        <n-input
          v-model:value="searchKeyword"
          placeholder="搜索用户..."
          size="small"
          clearable
          style="width: 240px"
          @keydown.enter="handleSearch"
        >
          <template #prefix><n-icon><SearchIcon /></n-icon></template>
        </n-input>
        <n-tag v-if="isFrozen" size="small" type="warning" :bordered="false">
          封榜中（赛前 {{ freezeMinutes }} 分钟）
        </n-tag>
      </div>
      <div v-if="boardVisible && !isReadOnlyGuest" class="right download-group">
        <n-button
          size="small"
          secondary
          type="primary"
          :loading="exporting === 'xlsx'"
          :disabled="Boolean(exporting)"
          @click="handleExport('xlsx')"
        >
          <template #icon><n-icon><DownloadIcon /></n-icon></template>
          Excel
        </n-button>
        <n-button
          size="small"
          secondary
          type="primary"
          :loading="exporting === 'csv'"
          :disabled="Boolean(exporting)"
          @click="handleExport('csv')"
        >
          <template #icon><n-icon><DownloadIcon /></n-icon></template>
          CSV
        </n-button>
      </div>
    </div>

    <div class="scoreboard-wrapper">
      <n-spin :show="loading">
        <n-empty
          v-if="!loading && !boardVisible"
          description="当前没有可查看的榜单"
          class="empty-box"
        />
        <table v-else-if="boardVisible" class="scoreboard-table main-table">
          <thead>
            <tr>
              <th class="col-rank">Rank</th>
              <th class="col-user">Author</th>
              <th class="col-solved">Solved</th>
              <th class="col-penalty">{{ oi ? 'Score' : 'Penalty' }}</th>
              <th v-for="(pid, idx) in problemIds" :key="pid" class="col-header-problem">
                <span v-if="isReadOnlyGuest" class="problem-label-plain">
                  {{ labels[pid] || getProblemIndex(idx) }}
                </span>
                <a
                  v-else
                  :href="problemHref(pid)"
                  @click="handleProblemClick($event, pid)"
                >
                  {{ labels[pid] || getProblemIndex(idx) }}
                </a>
                <div class="ratio-sub">{{ counts[pid] }}</div>
              </th>
            </tr>
          </thead>
          <tbody v-if="displayList.length > 0">
            <tr
              v-for="user in displayList"
              :key="user.userId"
              :class="{ 'row-me': isMe(user.userId) }"
            >
              <td class="col-rank">{{ user.rank }}</td>
              <td class="col-user">
                <div class="user-cell">
                  <span class="name" :title="user.name">{{ user.name }}</span>
                  <span
                    v-if="user.members?.length"
                    class="sub"
                    :title="user.members.join('、')"
                  >
                    {{ user.members.join('、') }}
                  </span>
                  <span v-else-if="user.username" class="sub">{{ user.username }}</span>
                </div>
              </td>
              <td class="col-solved">{{ user.solved }}</td>
              <td class="col-penalty">
                {{ oi ? user.totalScore : formatPenalty(user.penalty) }}
              </td>

              <td
                v-for="(pid, idx) in problemIds"
                :key="pid"
                class="col-problem"
                :class="getCellClass(user.problems[idx])"
              >
                <div v-if="user.problems[idx]" class="cell-content">
                  <span v-if="oi && user.problems[idx].status !== 'NONE'" class="time">
                    {{ user.problems[idx].score }}
                  </span>
                  <span v-else-if="user.problems[idx].status === 'AC'" class="time">
                    {{ formatTime(user.problems[idx].time) }}
                  </span>
                  <span v-if="!oi && user.problems[idx].tryCount > 0" class="tries">
                    (-{{ user.problems[idx].tryCount }})
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="boardVisible && displayList.length === 0 && !loading" class="empty-box">
          <n-empty :description="searchKeyword.trim() ? '暂无匹配选手' : '暂无提交记录'" />
        </div>
      </n-spin>
    </div>

    <div v-if="boardVisible" class="pagination-bar">
      <n-pagination
        v-model:page="page"
        v-model:page-size="pageSize"
        :item-count="Math.max(total, 0)"
        :page-count="Math.max(1, Math.ceil(total / pageSize))"
        :page-sizes="[20, 50, 100, 150, 200]"
        show-size-picker
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      >
        <template #prefix>
          <span class="pagination-prefix">共 {{ total }} 名</span>
        </template>
      </n-pagination>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  SearchOutline as SearchIcon,
  CloudDownloadOutline as DownloadIcon,
} from '@vicons/ionicons5'
import { useContestScoreboard, type ScoreboardProblem } from '@/composables/oj/useContestScoreboard'
import { useContestProblems } from '@/composables/oj/useContestProblems'
import { useUserStore } from '@/stores/userStore'
import { downloadBlob, message } from '@/utils/api'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const searchKeyword = ref('')
const page = ref(1)
const pageSize = ref(50)

const {
  loading,
  rankData,
  oi,
  counts,
  boardVisible,
  myRankKey,
  labels,
  problemIds,
  freezeMinutes,
  contestEnd,
  fetchScoreboard,
} = useContestScoreboard()
const { getProblemIndex } = useContestProblems()

const contestId = computed(() => String(route.params.contestId || ''))
const isReadOnlyGuest = computed(
  () => !userStore.isLogin || (userStore.isContestLocked && userStore.getContestPhase() === 'ended'),
)

const exporting = ref<'' | 'xlsx' | 'csv'>('')

const exportURL = (format: string) =>
  '/api/activities/' + encodeURIComponent(contestId.value) + '/scoreboard/' + format

async function handleExport(format: 'xlsx' | 'csv') {
  if (exporting.value) return
  exporting.value = format
  try {
    const res = await fetch(exportURL(format), { headers: { 'X-OJ-Request': '1' } })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: '导出失败' }))
      throw Error(err.error || '导出失败')
    }
    const disposition = res.headers.get('Content-Disposition') || ''
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
    const plainMatch = disposition.match(/filename="([^"]+)"/i)
    const filename = utf8Match
      ? decodeURIComponent(utf8Match[1])
      : plainMatch
        ? plainMatch[1]
        : `contest-${contestId.value}-scoreboard.${format}`
    downloadBlob(filename, await res.blob())
  } catch (err) {
    message.error((err as Error).message || '导出失败')
  } finally {
    exporting.value = ''
  }
}

const problemHref = (pid: string) =>
  `/problem/${encodeURIComponent(pid)}?activity=${encodeURIComponent(contestId.value)}`

const handleProblemClick = (e: MouseEvent, pid: string) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  router.push({ path: '/problem/' + pid, query: { activity: contestId.value } })
}

const isFrozen = computed(() => {
  if (!freezeMinutes.value || !contestEnd.value) return false
  const nowMs = Date.now()
  const endMs = contestEnd.value * 1000
  return nowMs >= endMs - freezeMinutes.value * 60 * 1000 && nowMs < endMs
})

const isMe = (userId: string) => {
  if (myRankKey.value) return myRankKey.value === userId
  return Boolean(userStore.userInfo?.id) && 'U' + userStore.userInfo.id === userId
}

const filteredList = computed(() => {
  const k = searchKeyword.value.trim().toLowerCase()
  if (!k) return rankData.value
  return rankData.value.filter(
    (u) => u.name.toLowerCase().includes(k) || u.username.toLowerCase().includes(k),
  )
})

const displayList = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filteredList.value.slice(start, start + pageSize.value)
})

const total = computed(() => filteredList.value.length)

watch(searchKeyword, () => {
  page.value = 1
})

watch(
  contestId,
  (cid) => {
    if (cid) {
      page.value = 1
      fetchScoreboard(cid)
    }
  },
  { immediate: true },
)

const handleSearch = () => {
  page.value = 1
}

const handlePageChange = () => {
  document.querySelector('.scoreboard-wrapper')?.scrollTo(0, 0)
}

const handlePageSizeChange = (size: number) => {
  pageSize.value = size
  page.value = 1
}

const formatPenalty = (min: number) => {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
}

const formatTime = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')

const getCellClass = (p?: ScoreboardProblem) => {
  if (!p) return ''
  if (p.status === 'AC') return p.isFirstAc ? 'bg-first-ac' : 'bg-ac'
  if (p.status === 'WA') return 'bg-wa'
  if (p.status === 'PENDING') return 'bg-pending'
  return ''
}
</script>

<style scoped lang="less">
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;

  .left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }

  .download-group {
    display: flex;
    gap: 12px;
  }
}

.scoreboard-wrapper {
  overflow-x: auto;
  border-radius: 4px;
}

.empty-box {
  padding: 48px 20px;
}

.scoreboard-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  table-layout: fixed;
  min-width: 900px;

  th,
  td {
    border: 1px solid var(--oj-border-color);
    padding: 8px 4px;
    text-align: center;
    vertical-align: middle;
  }

  th {
    background: var(--oj-bg-muted);
    color: var(--oj-text-primary);
    font-weight: bold;
    height: 50px;

    .ratio-sub {
      font-size: 12px;
      font-weight: normal;
      color: var(--oj-text-tertiary);
      margin-top: 4px;
    }
  }

  tbody tr:nth-child(even) {
    background-color: var(--oj-bg-muted);
  }

  tbody tr:nth-child(odd) {
    background-color: var(--oj-bg-card);
  }

  .row-me {
    background-color: #e6f7ff !important;

    td {
      border-top: 2px solid #1890ff;
      border-bottom: 2px solid #1890ff;
    }

    .col-rank,
    .name {
      color: #1890ff;
      font-weight: bold;
    }
  }

  .col-rank {
    width: 60px;
  }

  .col-user {
    width: 200px;
    text-align: left;
    padding-left: 12px;
  }

  .col-solved {
    width: 70px;
    font-weight: bold;
  }

  .col-penalty {
    width: 90px;
  }

  .col-problem {
    width: 80px;
  }

  .col-header-problem a {
    color: var(--oj-text-primary);
    text-decoration: none;
    cursor: pointer;

    &:hover {
      color: #2080f0;
      text-decoration: underline;
    }
  }

  .user-cell {
    display: flex;
    flex-direction: column;
    line-height: 1.2;

    .name {
      font-weight: 500;
      color: var(--oj-text-primary);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .sub {
      font-size: 12px;
      color: var(--oj-text-tertiary);
    }
  }

  .bg-first-ac {
    background-color: #008000 !important;
    color: #fff;

    .time {
      color: #fff;
    }
  }

  .bg-ac {
    background-color: #43cd80 !important;
    color: #fff;

    .time {
      color: #fff;
    }
  }

  .bg-wa {
    background-color: #ff0000 !important;
    color: #fff;

    .tries {
      color: #fff;
    }
  }

  .bg-pending {
    background-color: #ffcc00 !important;
    color: #fff;
  }

  .cell-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.2;

    .time {
      font-weight: bold;
      font-size: 13px;
    }

    .tries {
      font-size: 12px;
    }
  }
}

html[data-theme='dark'] {
  .scoreboard-table .row-me {
    background-color: #1c2d4a !important;
  }
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding: 10px 0;
}

.pagination-prefix {
  font-size: 13px;
  color: var(--oj-text-secondary);
  margin-right: 4px;
}
</style>
