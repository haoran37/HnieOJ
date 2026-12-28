<template>
  <n-result
    v-if="user.config.discussPostingEnabled === false && !user.isAdmin"
    status="403"
    title="暂不支持发布讨论"
    description="管理员已暂停新建讨论与评论功能"
  >
    <template #footer>
      <n-button type="primary" @click="handleCancel">返回讨论版</n-button>
    </template>
  </n-result>
  <div v-else class="discuss-add-container">
    <header class="oj-page-banner">
      <h1 class="oj-page-title">新建讨论</h1>
      <n-button text type="primary" :disabled="publishing" @click="handleCancel">返回</n-button>
    </header>
    <n-card :bordered="false" class="main-form-card">
      <n-form label-placement="top" require-mark-placement="right" :disabled="publishing">
        <n-form-item
          label="标题"
          required
          :feedback="titleError"
          :validation-status="titleError ? 'error' : undefined"
        >
          <n-input v-model:value="title" placeholder="用一句话概括问题或想分享的思路" clearable />
        </n-form-item>
        <div class="fields">
          <n-form-item label="板块" required>
            <n-radio-group v-if="user.isAdmin" v-model:value="category">
              <n-radio-button value="Problem">题目讨论</n-radio-button>
              <n-radio-button value="Site">站内事务</n-radio-button>
            </n-radio-group>
            <span v-else class="category">题目讨论</span>
          </n-form-item>
          <n-form-item
            v-if="isProblem"
            label="关联题号"
            required
            :feedback="problemError"
            :validation-status="problemError ? 'error' : undefined"
          >
            <div class="problem-field">
              <n-input
                v-model:value="problemId"
                placeholder="例如 P1001"
                :loading="checking"
                clearable
              />
              <n-button v-if="problemError && problemId.trim()" text type="primary" @click="reload"
                >重试</n-button
              >
              <router-link
                v-else-if="!checking && problem?.public"
                target="_blank"
                rel="noopener"
                :to="'/problem/' + encodeURIComponent(problem.id)"
                >{{ problem.title }} ↗</router-link
              >
              <span v-else>仅限公开题目</span>
            </div>
          </n-form-item>
          <n-form-item v-else label="置顶">
            <n-switch v-model:value="isTop" />
          </n-form-item>
        </div>
        <n-form-item
          label="内容"
          required
          :feedback="bodyError"
          :validation-status="bodyError ? 'error' : undefined"
        >
          <DiscussionEditor
            v-model="content"
            height="400px"
            :placeholder="
              isProblem
                ? '描述你的思路和遇到的问题，附上关键代码、输入样例和预期输出。'
                : '请输入讨论内容，支持 Markdown。'
            "
          />
        </n-form-item>
        <div class="action-bar">
          <span>支持 Markdown 和 LaTeX，代码请用三反引号包裹。</span>
          <n-space justify="end">
            <n-button :disabled="publishing" @click="handleCancel">取消</n-button>
            <n-button
              type="primary"
              :loading="publishing"
              :disabled="checking"
              @click="handlePublish"
              >发布</n-button
            >
          </n-space>
        </div>
      </n-form>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { useDiscussAdd } from '@/composables/admin/useDiscussAdd'
import DiscussionEditor from './components/DiscussionEditor.vue'
const {
  user,
  title,
  category,
  problemId,
  isProblem,
  isTop,
  content,
  problem,
  checking,
  reload,
  titleError,
  problemError,
  bodyError,
  publishing,
  handlePublish,
  handleCancel,
} = useDiscussAdd()
</script>

<style scoped lang="less">
.oj-page-banner {
  border-left: 6px solid var(--oj-color-info);
  margin-bottom: 18px;
}
.main-form-card {
  border: none;
  border-radius: 4px;
  box-shadow: none;
}
.fields {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 32px;
}
.problem-field,
.action-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  color: var(--oj-text-secondary);
  font-size: 13px;
}
.problem-field {
  width: 100%;
  .n-input {
    width: 200px;
    max-width: 100%;
  }
  a {
    color: var(--oj-color-primary);
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  a:hover {
    text-decoration: underline;
  }
}
.category {
  padding: 5px 14px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-muted);
}
.action-bar {
  justify-content: space-between;
}
@media (max-width: 640px) {
  .oj-page-banner {
    padding: 14px;
    margin-bottom: 12px;
  }
  .oj-page-title {
    font-size: 20px;
  }
  .fields {
    grid-template-columns: minmax(0, 1fr);
  }
  .problem-field .n-input {
    width: 100%;
  }
  .action-bar {
    justify-content: flex-end;
  }
}
</style>
