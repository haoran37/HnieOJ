<template>
  <div class="board">
    <header class="oj-page-banner">
      <h1 class="oj-page-title">讨论版</h1>
      <div class="stats oj-tabular">
        <div>
          <strong>{{ total ?? '—' }}</strong
          >主题总数
        </div>
        <n-divider vertical />
        <div>
          <strong class="today">{{ today }}</strong
          >今日新增
        </div>
      </div>
    </header>

    <div class="columns">
      <main class="panel oj-paginated-shell">
        <div class="tools">
          <n-tabs
            type="segment"
            size="small"
            :value="sort"
            @update:value="
              (value: string | number) => update({ sort: value === 'Hot' ? 'Hot' : undefined })
            "
          >
            <n-tab name="Latest">最新发布</n-tab>
            <n-tab name="Hot">热门讨论</n-tab>
          </n-tabs>
          <n-input
            :value="search"
            placeholder="搜索标题、题号或账号"
            clearable
            @update:value="input"
            @keyup.enter="update()"
          >
            <template #prefix
              ><n-icon><SearchOutline /></n-icon
            ></template>
          </n-input>
        </div>
        <n-spin :show="loading">
          <div
            class="oj-paginated-body"
            :style="{ '--rows': (data?.total ?? 0) > size ? size : 0 }"
          >
            <n-result v-if="error" status="error" title="讨论加载失败" :description="error">
              <template #footer><n-button @click="reload">重试</n-button></template>
            </n-result>
            <template v-else-if="data?.rows.length">
              <article v-for="post in data.rows" :key="post.id">
                <router-link class="avatar" :to="'/user/' + post.user" :aria-label="post.author">
                  <n-avatar v-if="post.avatar" round :size="38" :src="post.avatar" />
                  <n-avatar v-else round :size="38">
                    {{ post.author.slice(0, 1).toUpperCase() }}
                  </n-avatar>
                </router-link>
                <div class="headline">
                  <n-tag v-if="post.pinned" size="small" type="error" :bordered="false">置顶</n-tag>
                  <router-link class="title" :to="'/discuss/' + post.id" :title="post.title">
                    {{
                      post.pinned
                        ? post.title.replace(/^【置顶】\s*/, '') || post.title
                        : post.title
                    }}
                  </router-link>
                </div>
                <div class="meta">
                  <router-link :to="'/user/' + post.user">{{ post.author }}</router-link>
                  <time class="oj-tabular">{{ date(post.created) }}</time>
                </div>
                <div class="topic">
                  <router-link
                    v-if="post.problem"
                    :to="'/problem/' + encodeURIComponent(post.problem)"
                    class="oj-mono"
                    :title="post.problem"
                    >{{ post.problem }}</router-link
                  >
                  <button
                    class="tag"
                    @click="update({ category: post.problem ? 'Problem' : 'Site' })"
                  >
                    {{ post.problem ? '题目讨论' : '站内事务' }}
                  </button>
                </div>
                <div class="numbers oj-tabular">
                  <span :class="{ answered: post.replies }"
                    ><n-icon><ChatbubbleOutline /></n-icon>{{ post.replies }} 回答</span
                  >
                  <span
                    ><n-icon><EyeOutline /></n-icon>{{ post.views }} 浏览</span
                  >
                </div>
              </article>
            </template>
            <n-empty v-else-if="!loading" description="没有找到相关讨论">
              <template #extra
                ><n-button v-if="search || category !== 'All'" @click="reset"
                  >查看全部讨论</n-button
                ></template
              >
            </n-empty>
          </div>
        </n-spin>
        <div class="oj-pagination-footer">
          <span>共 {{ data?.total ?? 0 }} 条</span>
          <n-pagination
            :page="page"
            :item-count="Math.max(data?.total ?? 0, 1)"
            :page-size="size"
            :page-sizes="sizes"
            :page-slot="5"
            show-size-picker
            size="small"
            @update:page="
              (value: number) => update({ page: value > 1 ? String(value) : undefined })
            "
            @update:page-size="(value: number) => update({ size: String(value) })"
          />
        </div>
      </main>
      <aside>
        <div class="panel actions">
          <n-alert
            v-if="user.config.discussPostingEnabled === false && !user.isAdmin"
            type="info"
            :bordered="false"
            style="margin-bottom: 10px; font-size: 12.5px"
          >
            当前讨论区为只读模式，暂停新建讨论与评论。
          </n-alert>
          <n-button
            v-else-if="user.isStudent"
            type="primary"
            block
            @click="router.push('/discuss/add')"
          >
            <template #icon
              ><n-icon><AddOutline /></n-icon></template
            >新建讨论
          </n-button>
          <n-button
            v-else
            type="primary"
            block
            @click="router.push({ path: '/login', query: { redirect: route.fullPath } })"
          >
            登录后参与讨论
          </n-button>
          <nav aria-label="板块导航">
            <button
              v-for="item in sections"
              :key="item.key"
              :aria-pressed="category === item.key"
              @click="update({ category: item.key === 'All' ? undefined : item.key })"
            >
              <n-icon><component :is="item.icon" /></n-icon>{{ item.label }}
            </button>
          </nav>
        </div>
        <div class="panel tips">
          <h2>发帖提示</h2>
          <p>先搜索题号，看看是否已有解答。</p>
          <p>提问时写清思路、出错的样例和预期结果。贴代码请使用 Markdown 代码块。</p>
          <h2>快捷搜索</h2>
          <div class="topics">
            <button
              v-for="tag in topics"
              :key="tag"
              class="tag"
              :aria-pressed="tag === search"
              @click="toggleTag(tag)"
            >
              {{ tag }}
            </button>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router'
import {
  AddOutline,
  SearchOutline,
  GridOutline,
  MegaphoneOutline,
  CodeSlashOutline,
  ChatbubbleOutline,
  EyeOutline,
} from '@vicons/ionicons5'
import { date } from '@/utils/dto'
import { useUserStore } from '@/stores/userStore'
import { sizes, useBoard } from './useBoard'

const user = useUserStore()
const router = useRouter()
const route = useRoute()
const {
  data,
  loading,
  error,
  reload,
  page,
  size,
  search,
  category,
  sort,
  total,
  today,
  input,
  update,
  reset,
} = useBoard()
const sections = [
  { key: 'All', label: '全部讨论', icon: GridOutline },
  { key: 'Site', label: '站内事务', icon: MegaphoneOutline },
  { key: 'Problem', label: '题目讨论', icon: CodeSlashOutline },
]
function toggleTag(tag: string) {
  search.value = tag === search.value ? '' : tag
  update()
}
const topics = ['C++', '题解', '图论', '线段树', '动态规划']
</script>

<style scoped lang="less">
.oj-page-banner {
  border-left: 6px solid var(--oj-color-info);
  margin-bottom: 18px;
}
.stats {
  display: flex;
  align-items: center;
  gap: 20px;
  text-align: center;
  color: var(--oj-text-secondary);
  font-size: 12px;
  strong {
    display: block;
    font-size: 20px;
    line-height: 1.2;
    color: var(--oj-text-primary);
  }
  .today {
    color: var(--oj-color-success);
  }
}
.columns {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(240px, 1fr);
  align-items: start;
  gap: 18px;
}
.panel {
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  padding: 16px 20px;
}
.tools,
.oj-pagination-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.tools {
  padding-bottom: 14px;
  border-bottom: 1px solid var(--oj-border-color);
  .n-tabs {
    width: 210px;
  }
  .n-input {
    max-width: 320px;
    width: 45%;
  }
}
.oj-pagination-footer {
  color: var(--oj-text-secondary);
  font-size: 13px;
  border-top: 1px solid var(--oj-border-color);
}
.oj-paginated-body {
  --height: 78px;
  min-height: calc(var(--rows) * var(--height));
}
.n-empty,
.n-result {
  padding: 48px 0;
}
article {
  position: relative;
  display: grid;
  column-gap: 14px;
  align-items: center;
  row-gap: 4px;
  height: var(--height);
  box-sizing: border-box;
  padding: 12px 6px;
  grid-template-columns: auto minmax(0, 1fr) auto minmax(80px, auto);
  grid-template-areas: 'avatar headline topic numbers' 'avatar meta topic numbers';
  & + & {
    border-top: 1px solid var(--oj-border-subtle);
  }
  &:hover {
    background: var(--oj-bg-hover);
  }
  a {
    text-decoration: none;
    color: inherit;
  }
  a:hover,
  &:hover .title {
    color: var(--oj-color-primary);
  }
}
.avatar,
.meta a,
.topic {
  position: relative;
  z-index: 1;
}
.avatar {
  grid-area: avatar;
  display: flex;
}
.headline,
.meta,
.topic,
.numbers span,
nav button {
  display: flex;
  align-items: center;
  gap: 8px;
}
.headline {
  grid-area: headline;
  align-self: end;
}
.title,
.meta a,
.topic a {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.title {
  font-size: 15.5px;
  font-weight: 600;
  color: var(--oj-text-primary);
  &::after {
    position: absolute;
    inset: 0;
    content: '';
  }
}
.meta,
.numbers {
  color: var(--oj-text-secondary);
  font-size: 13px;
  white-space: nowrap;
}
.meta {
  grid-area: meta;
  align-self: start;
  gap: 12px;
}
.meta time {
  color: var(--oj-text-tertiary);
}
.topic {
  grid-area: topic;
  gap: 10px;
  a {
    max-width: 9em;
    color: var(--oj-color-primary);
    font-size: 14px;
  }
  a:hover {
    text-decoration: underline;
  }
}
.numbers {
  grid-area: numbers;
  display: grid;
  gap: 4px;
  padding-left: 14px;
  border-left: 1px solid var(--oj-border-color);
  .answered {
    color: var(--oj-color-primary);
  }
}
nav button,
.tag {
  font: inherit;
  cursor: pointer;
  background: none;
  border: none;
  color: var(--oj-text-secondary);
}
.tag {
  white-space: nowrap;
  border-radius: var(--oj-radius-xs);
  font-size: 12.5px;
  border: 1px solid var(--oj-border-color);
  background: var(--oj-bg-muted);
  padding: 0 7px;
  height: 24px;
}
nav button:hover,
nav button[aria-pressed='true'],
.tag:hover,
.tag[aria-pressed='true'] {
  color: var(--oj-color-primary);
  background: var(--oj-color-primary-soft);
}
nav {
  display: grid;
  margin-top: 16px;
  gap: 4px;
  button {
    height: 38px;
    border-radius: var(--oj-radius-sm);
    padding: 0 10px;
    gap: 12px;
  }
  .n-icon {
    font-size: 18px;
  }
}
.tips {
  margin-top: 16px;
  h2 {
    font-size: 15px;
    margin: 0 0 10px;
  }
  p {
    color: var(--oj-text-secondary);
    line-height: 1.8;
    font-size: 13px;
    margin: 4px 0;
  }
  p + h2 {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid var(--oj-border-color);
  }
}
.topics {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@media (max-width: 1100px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  aside {
    grid-row: 1;
  }
  .tips {
    display: none;
  }
  .actions {
    display: flex;
    align-items: center;
    flex-direction: row-reverse;
    justify-content: space-between;
    padding: 10px 14px;
  }
  .actions .n-button {
    width: auto;
  }
  nav {
    display: flex;
    margin: 0;
  }
}
@media (max-width: 760px) {
  .panel {
    padding: 12px;
  }
  .oj-page-banner {
    padding: 14px;
    margin-bottom: 12px;
    gap: 6px;
  }
  .oj-page-title {
    font-size: 20px;
  }
  .stats {
    gap: 4px;
    strong {
      font-size: 17px;
    }
  }
  .actions {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }
  nav {
    justify-content: space-between;
    button {
      justify-content: center;
      padding: 0 4px;
      flex: 1;
      font-size: 13px;
      height: 30px;
    }
    .n-icon {
      display: none;
    }
  }
  .tools {
    flex-direction: column;
    gap: 8px;
    .n-tabs,
    .n-input {
      width: 100%;
      max-width: none;
    }
  }
  .oj-paginated-body {
    --height: 116px;
  }
  article {
    padding: 10px 0;
    column-gap: 6px;
    grid-template-areas: 'headline headline' 'meta meta' 'topic numbers';
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .avatar,
  .numbers span:last-child {
    display: none;
  }
  .meta,
  .headline {
    align-self: center;
  }
  .numbers {
    padding: 0;
    border: none;
  }
  .topic {
    gap: 6px;
  }
  .title {
    font-size: 15px;
    line-height: 1.4;
    white-space: normal;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .oj-pagination-footer {
    justify-content: center;
    > span {
      display: none;
    }
  }
  :deep(.n-pagination) {
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 8px;
  }
}
</style>
