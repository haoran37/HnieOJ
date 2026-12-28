<template>
  <n-result
    v-if="error || (!loading && !post)"
    status="error"
    title="无法查看讨论"
    :description="error || '该内容不是讨论帖'"
  >
    <template #footer>
      <n-space justify="center">
        <n-button @click="router.push('/discuss')">返回讨论版</n-button>
        <n-button v-if="error" type="primary" @click="reloadPost">重试</n-button>
      </n-space>
    </template>
  </n-result>
  <n-spin v-else :show="loading">
    <div v-if="post" class="discuss-detail-container">
      <header class="oj-page-banner">
        <div class="trail">
          <router-link to="/discuss">讨论版</router-link>
          <span>{{ post.problem ? '题目讨论' : '站内事务' }}</span>
          <router-link
            v-if="post.problem"
            class="oj-mono"
            :to="'/problem/' + encodeURIComponent(post.problem)"
          >
            {{ post.problem }}
          </router-link>
          <n-tag v-if="!post.published" size="small" type="warning">已下架</n-tag>
        </div>
        <h1 class="oj-page-title">{{ post.title }}</h1>
        <div class="byline">
          <router-link :to="'/user/' + post.user.id">
            <n-avatar v-if="post.user.avatar" round :size="24" :src="post.user.avatar" />
            <n-avatar v-else round :size="24">
              {{ post.user.username.slice(0, 1).toUpperCase() }}
            </n-avatar>
            {{ post.user.username }}
          </router-link>
          <time class="oj-tabular">{{ post.time }}</time>
          <span>{{ post.viewCount }} 浏览</span>
        </div>
      </header>
      <div class="columns">
        <main>
          <n-card :bordered="false" class="post-card" content-style="padding: 20px 24px">
            <div class="post-layout">
              <VoteControl
                :count="post.voteCount"
                :direction="post.direction"
                :busy="submitting || !canPost"
                @vote="(dir) => handleVote(post!.id, dir)"
              />
              <div class="content-column"><v-md-preview :text="post.content" /></div>
            </div>
          </n-card>
          <section class="answers-wrapper oj-paginated-shell">
            <div class="answers-divider">
              <h2 class="oj-section-heading">{{ answers ? answers.total + ' 个回答' : '回答' }}</h2>
              <span v-if="answers && answers.total > 1">按得票数排序</span>
            </div>
            <n-alert v-if="answerError" type="error">
              {{ answerError }}
              <n-button text @click="reloadAnswers">重试</n-button>
            </n-alert>
            <n-spin v-else :show="answersLoading">
              <div class="answers-list oj-paginated-body">
                <DiscussAnswerItem
                  v-for="ans in answers?.rows ?? []"
                  :key="ans.id"
                  :answer="ans"
                  :manage="manage"
                  :submitting="submitting"
                  @refresh="reloadAnswers"
                  @vote="(dir) => handleVote(ans.id, dir)"
                />
                <p v-if="answers?.total === 0" class="empty">还没有回答，欢迎分享你的思路。</p>
              </div>
            </n-spin>
            <div v-if="answers?.total" class="oj-pagination-footer">
              <n-pagination
                v-model:page="answerPage"
                :item-count="answers.total"
                :page-size="answerSize"
                size="small"
                :page-slot="5"
              />
            </div>
          </section>
          <section v-if="userStore.isLogin && canPost" class="editor-section">
            <h2 class="oj-section-heading">撰写回答</h2>
            <DiscussionEditor
              v-model="answerDraft"
              height="280px"
              placeholder="写下你的思路，代码请使用 Markdown 代码块。"
            />
            <div class="editor-footer">
              <n-button
                type="primary"
                :loading="submitting"
                :disabled="!answerDraft.trim()"
                @click="handlePostAnswer"
                >发布回答</n-button
              >
            </div>
          </section>
          <n-alert
            v-else-if="userStore.isLogin && !canPost"
            type="info"
            :bordered="false"
            style="margin-top: 20px"
          >
            管理员已暂停新建回答与评论，当前讨论为只读模式。
          </n-alert>
        </main>
        <aside>
          <n-card :bordered="false" size="small" class="actions">
            <div class="action-grid">
              <n-button v-if="userStore.isLogin && canPost" block type="primary" @click="scrollToEditor"
                >撰写回答</n-button
              >
              <n-button
                v-else-if="!userStore.isLogin"
                block
                type="primary"
                @click="router.push({ path: '/login', query: { redirect: route.fullPath } })"
                >登录后回答</n-button
              >
              <n-button
                v-if="post.problem"
                block
                secondary
                @click="router.push('/problem/' + encodeURIComponent(post!.problem))"
              >
                查看题目
              </n-button>
              <div v-if="isAdmin || isAuthor" class="manage">
                <n-button v-if="isAuthor && canPost" text @click="editPost">修改问题</n-button>
                <n-button text type="error" @click="deletePost">删除帖子</n-button>
              </div>
            </div>
          </n-card>
          <n-card v-if="related?.length" :bordered="false" title="同题讨论" size="small">
            <router-link
              v-for="item in related"
              :key="item.id"
              :to="'/discuss/' + item.id"
              class="related"
            >
              {{ item.title }}
            </router-link>
          </n-card>
        </aside>
      </div>
    </div>
  </n-spin>
  <n-modal
    v-model:show="editing"
    preset="card"
    title="编辑讨论"
    style="width: min(900px, 95vw)"
    :mask-closable="false"
  >
    <n-input v-model:value="draft.title" placeholder="标题" />
    <div class="edit-body">
      <DiscussionEditor v-model="draft.body" height="360px" placeholder="请输入讨论正文" />
    </div>
    <n-space justify="end">
      <n-button :disabled="busy" @click="editing = false">取消</n-button>
      <n-button type="primary" :loading="busy" @click="save">保存</n-button>
    </n-space>
  </n-modal>
</template>

<script setup lang="ts">
import { api, query, useData, confirmAction, useAction } from '@/utils/api'
import type { Post } from '@/utils/dto'
import { useRouter, useRoute } from 'vue-router'
import { ref, computed, watch } from 'vue'
import { useMessage } from 'naive-ui'
import VoteControl from './components/VoteControl.vue'
import DiscussionEditor from './components/DiscussionEditor.vue'
import { useUserStore } from '@/stores/userStore'
import { useDiscussDetail } from '@/composables/oj/useDiscussDetail'
import DiscussAnswerItem from './components/DiscussAnswerItem.vue'

const route = useRoute()
const message = useMessage()
const userStore = useUserStore()
const manage = computed(() => (userStore.isAdmin && route.query.manage === '1' ? 1 : undefined))

const {
  loading,
  error,
  post,
  reloadPost,
  answers,
  answerPage,
  answerSize,
  answerError,
  answersLoading,
  reloadAnswers,
  busy: submitting,
  handleVote,
  submitAnswer,
} = useDiscussDetail(
  () => String(route.params.id),
  () => manage.value,
)
const router = useRouter()
const { data: related } = useData<Post[]>(() =>
  post.value?.problem
    ? '/posts' +
      query({
        kind: 'discuss',
        problem: post.value.problem,
        exclude: post.value.id,
        sort: 'Hot',
        size: 3,
      })
    : '',
)
const editing = ref(false)
const draft = ref({ title: '', body: '' })
const { run, busy } = useAction()
const answerDraft = ref('')
watch(
  () => route.params.id,
  () => {
    editing.value = false
    answerDraft.value = ''
  },
)
function editPost() {
  if (!post.value) return
  draft.value = { title: post.value.title, body: post.value.content }
  editing.value = true
}
const save = () =>
  run(async () => {
    const p = post.value
    if (!p) return
    if (!draft.value.title.trim() || !draft.value.body.trim()) throw Error('请填写标题和正文')
    await api(
      '/posts/' + route.params.id,
      { ...draft.value, pinned: p.pinned, published: p.published },
      'PUT',
    )
    editing.value = false
    await reloadPost()
  })
const deletePost = () =>
  confirmAction('删除讨论', '删除后无法恢复，确认继续？', () =>
    run(async () => {
      await api('/posts/' + route.params.id, undefined, 'DELETE')
      await router.replace('/discuss')
    }),
  )

const isAuthor = computed(() => {
  if (!post.value) return false
  return post.value.user.id === userStore.userInfo.id
})
const isAdmin = computed(() => userStore.isAdmin)
const canPost = computed(
  () => userStore.isAdmin || userStore.config.discussPostingEnabled !== false,
)

const handlePostAnswer = async () => {
  if (!answerDraft.value.trim()) {
    message.warning('回答内容不能为空')
    return
  }
  const content = answerDraft.value
  if (await submitAnswer(content)) {
    if (answerDraft.value === content) answerDraft.value = ''
    message.success('回答已发布')
  }
}

const scrollToEditor = () => {
  const editor = document.querySelector('.editor-section')
  editor?.scrollIntoView({ behavior: 'smooth' })
  editor?.querySelector('textarea')?.focus({ preventScroll: true })
}
</script>

<style scoped lang="less">
@import './discussion-code.less';

html[data-theme='dark'] {
  .discuss-detail-container {
    .discussion-code();
  }
}

.oj-page-banner {
  display: grid;
  gap: 10px;
  border-left: 6px solid var(--oj-color-info);
  overflow-wrap: anywhere;
  margin-bottom: 18px;
}
a {
  color: var(--oj-color-primary);
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
}
.byline,
.byline a,
.trail,
.answers-divider,
.manage {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  font-size: 13px;
  color: var(--oj-text-secondary);
}
.byline a {
  gap: 7px;
  font-weight: 600;
}
.trail span {
  display: flex;
  align-items: center;
  gap: 14px;
}
.trail span::before {
  content: '';
  width: 1px;
  height: 13px;
  background: var(--oj-border-strong);
}
.columns {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(235px, 1fr);
  gap: 18px;
}
.post-card {
  border: none;
  box-shadow: none;
  border-radius: 4px;
}
.post-layout {
  display: flex;
  gap: 16px;
}
.content-column {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  :deep(.github-markdown-body) {
    padding: 0 !important;
  }
}
.answers-divider {
  margin: 22px 0 12px;
  justify-content: space-between;
}
.oj-section-heading {
  margin: 0;
}
.empty {
  color: var(--oj-text-secondary);
  margin: 0;
}
.editor-section {
  margin-top: 22px;
  scroll-margin-top: calc(var(--header-height) + 14px);
  .oj-section-heading {
    margin-bottom: 12px;
  }
}
.editor-footer {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
}
.actions {
  margin-bottom: 16px;
}
.action-grid {
  display: grid;
  gap: 10px;
}
.manage {
  padding-top: 12px;
  border-top: 1px solid var(--oj-border-color);
  justify-content: space-between;
}
.related {
  display: block;
  overflow-wrap: anywhere;
  margin-bottom: 8px;
}
.edit-body {
  margin: 16px 0;
}
@media (max-width: 960px) {
  .columns {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  aside {
    order: -1;
    display: contents;
  }
  .actions {
    order: -1;
    margin: 0;
  }
  .action-grid {
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  }
  .manage {
    grid-column: 1 / -1;
  }
  .oj-page-banner {
    padding: 14px;
    margin-bottom: 12px;
  }
  .oj-page-title {
    font-size: 20px;
  }
  .byline {
    gap: 8px;
  }
}
@media (max-width: 640px) {
  .post-layout {
    flex-direction: column-reverse;
    gap: 10px;
  }
}
</style>
