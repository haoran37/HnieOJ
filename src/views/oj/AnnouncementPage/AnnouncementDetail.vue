<template>
  <div class="announcement-detail-container">
    <n-result
      v-if="error || invalidKind"
      status="404"
      title="无法查看公告"
      :description="error || '该内容不是公告或已下线'"
    >
      <template #footer>
        <n-space justify="center">
          <n-button secondary @click="returnToList">返回公告列表</n-button>
          <n-button v-if="error" type="primary" @click="reload">重试</n-button>
        </n-space>
      </template>
    </n-result>
    <n-spin v-else-if="!detail" />
    <n-spin v-else :show="loading">
      <div class="flat-card header-card">
        <div class="header-top">
          <n-button v-if="!isEditing" text class="back-btn" @click="returnToList">
            <template #icon><n-icon><ArrowBackIcon /></n-icon></template>
            返回列表
          </n-button>
          <div v-else class="editing-tip">
            <n-icon><CreateIcon /></n-icon>
            正在编辑模式
          </div>

          <div v-if="userStore.isAdmin" class="admin-actions">
            <template v-if="isEditing">
              <n-button size="small" type="primary" :loading="busy" @click="handleSave">
                <template #icon><n-icon><SaveIcon /></n-icon></template>
                保存修改
              </n-button>
              <n-button size="small" @click="cancelEdit">
                <template #icon><n-icon><CloseIcon /></n-icon></template>
                取消
              </n-button>
            </template>
            <template v-else>
              <n-button size="small" type="primary" secondary @click="startEdit">
                <template #icon><n-icon><EditIcon /></n-icon></template>
                编辑
              </n-button>
              <n-popconfirm @positive-click="handleDelete">
                <template #trigger>
                  <n-button size="small" type="error" :loading="busy" secondary>
                    <template #icon><n-icon><TrashIcon /></n-icon></template>
                    删除
                  </n-button>
                </template>
                确定要删除这条公告吗？
              </n-popconfirm>
            </template>
          </div>
        </div>

        <div class="title-wrapper">
          <h1 v-if="!isEditing" class="announcement-title">{{ detail.title }}</h1>
          <n-input
            v-else
            v-model:value="editForm.title"
            placeholder="请输入公告标题"
            size="large"
            class="title-input"
          />
        </div>

        <div class="meta-info">
          <div class="meta-item">
            <n-icon><PersonIcon /></n-icon>
            <span>{{ detail.author }}</span>
          </div>
          <div class="meta-item oj-mono oj-tabular">
            <n-icon><TimeIcon /></n-icon>
            <span>{{ detail.createTime }}</span>
          </div>
          <div class="meta-item oj-tabular">
            <n-icon><EyeIcon /></n-icon>
            <span>{{ detail.viewCount }} 阅读</span>
          </div>
        </div>
      </div>

      <n-card :bordered="false" class="content-card">
        <div v-if="!isEditing" class="markdown-body-wrapper">
          <v-md-preview :text="detail.content || '> 内容加载中...'" />
        </div>

        <div v-else class="editor-wrapper">
          <v-md-editor
            v-model="editForm.content"
            height="560px"
            placeholder="请在此输入公告正文..."
          />
        </div>

        <ContentAttachments v-if="detail.id" :post-id="detail.id" :editable="isEditing" />
      </n-card>
    </n-spin>
  </div>
</template>

<script setup lang="ts">
import ContentAttachments from '@/components/ContentAttachments.vue'
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMessage } from 'naive-ui'
import {
  ArrowBackOutline as ArrowBackIcon,
  PersonOutline as PersonIcon,
  TimeOutline as TimeIcon,
  EyeOutline as EyeIcon,
  CreateOutline as EditIcon,
  TrashOutline as TrashIcon,
  SaveOutline as SaveIcon,
  CloseOutline as CloseIcon,
  Create as CreateIcon,
} from '@vicons/ionicons5'
import { useAction } from '@/utils/api'
import { useAnnouncementDetail } from '@/composables/oj/useAnnouncementDetail'
import { useUserStore } from '@/stores/userStore'

const route = useRoute()
const router = useRouter()
const message = useMessage()
const userStore = useUserStore()

const { loading, detail, invalidKind, error, reload, deleteAnnouncement, updateAnnouncement } =
  useAnnouncementDetail(() => String(route.params.id))
const { busy, run } = useAction()

const isEditing = ref(false)
const editForm = ref({ title: '', content: '' })

const startEdit = () => {
  if (!detail.value) return
  editForm.value = {
    title: detail.value.title,
    content: detail.value.content,
  }
  isEditing.value = true
}

const cancelEdit = () => {
  isEditing.value = false
  message.info('已取消编辑')
}

const handleSave = async () => {
  if (!editForm.value.title.trim() || !editForm.value.content.trim()) {
    message.warning('标题和内容不能为空')
    return
  }
  const id = detail.value?.id
  if (!id) return
  await run(async () => {
    await updateAnnouncement(id, editForm.value)
    isEditing.value = false
  }, '保存成功')
}

function returnToList() {
  return router.push({ path: '/announcements' })
}

const handleDelete = async () => {
  const id = detail.value?.id
  if (!id) return
  await run(async () => {
    await deleteAnnouncement(id)
    await returnToList()
  }, '删除成功')
}

watch(
  () => route.params.id,
  () => {
    isEditing.value = false
  },
)
</script>

<style scoped lang="less">
.announcement-detail-container {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.header-card {
  padding: 20px 26px;
  margin-bottom: 16px;
  border-left: 6px solid var(--oj-color-primary);

  .header-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 14px;

    .back-btn {
      color: var(--oj-text-secondary);

      &:hover {
        color: var(--oj-color-primary);
      }
    }

    .editing-tip {
      color: var(--oj-color-primary);
      font-weight: 600;
      font-size: 13.5px;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .admin-actions {
      display: flex;
      gap: 8px;
    }
  }

  .title-wrapper {
    margin: 0 0 14px;

    .announcement-title {
      font-size: 28px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--oj-text-primary);
      margin: 0;
      line-height: 1.4;
    }

    .title-input {
      font-weight: 600;
      font-size: 18px;
    }
  }

  .meta-info {
    display: flex;
    flex-wrap: wrap;
    gap: 20px;
    color: var(--oj-text-secondary);
    font-size: 14px;
    border-top: 1px solid var(--oj-border-subtle);
    padding-top: 14px;

    .meta-item {
      display: flex;
      align-items: center;
      gap: 5px;
    }
  }
}

.content-card {
  min-height: 460px;

  .markdown-body-wrapper {
    :deep(.github-markdown-body) {
      padding: 0 !important;
      font-size: 16px !important;
      line-height: 1.8 !important;
    }
  }
}
</style>
