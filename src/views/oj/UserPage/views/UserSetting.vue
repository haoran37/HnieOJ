<template>
  <div class="user-list-page setting-page">
    <div class="setting-card profile-header">
      <div class="avatar-section" @click="avatarPicker?.click()">
        <n-avatar v-if="userStore.userInfo.avatar" :size="88" :src="userStore.userInfo.avatar" round class="user-avatar" />
        <n-avatar v-else :size="88" round class="user-avatar">
          {{ avatarInitial }}
        </n-avatar>
        <div class="avatar-mask">
          <n-button text aria-label="更换头像" @click.stop="avatarPicker?.click()">
            <n-icon size="24" color="#fff"><CameraIcon /></n-icon>
          </n-button>
        </div>
      </div>
      <div class="profile-info">
        <div class="main-name">{{ userStore.userInfo.name || userStore.userInfo.username }}</div>
        <div class="uid">学号：{{ userStore.userInfo.username }} · UID：{{ userStore.userInfo.id }}</div>
        <div class="avatar-actions">
          <n-button text type="primary" size="small" class="upload-btn" @click="avatarPicker?.click()">
            更换头像
          </n-button>
          <n-button v-if="userStore.userInfo.avatar" text size="small" :disabled="busy" @click="removeAvatar">
            移除头像
          </n-button>
        </div>
        <input ref="avatarPicker" type="file" hidden accept="image/jpeg,image/png" @change="uploadAvatar" />
        <div class="tip">支持 JPG, PNG 格式，大小不超过 2MB</div>
      </div>
    </div>

    <div class="setting-card">
      <div class="card-header">
        <div class="title">基本信息</div>
        <n-button
          v-if="!isEditing"
          secondary
          type="primary"
          size="small"
          @click="startEdit"
        >
          <template #icon><n-icon><CreateIcon /></n-icon></template>
          修改信息
        </n-button>
      </div>

      <div v-if="!isEditing" class="info-view">
        <div class="compact-grid">
          <div class="compact-item">
            <span class="label">姓名</span>
            <span class="value">{{ userStore.userInfo.name || '未填写' }}</span>
          </div>
          <div class="compact-item">
            <span class="label">学号</span>
            <span class="value oj-mono oj-tabular">{{ userStore.userInfo.username }}</span>
          </div>
          <div class="compact-item">
            <span class="label">学院</span>
            <span class="value">{{ userStore.userInfo.college || '未填写' }}</span>
          </div>
          <div class="compact-item">
            <span class="label">班级</span>
            <span class="value">{{ userStore.userInfo.class || '未填写' }}</span>
          </div>
        </div>
      </div>

      <div v-else class="info-edit">
        <n-alert type="warning" show-icon class="edit-alert">
          姓名、学院和班级变更提交后需要审核。
        </n-alert>

        <n-form
          ref="formRef"
          :model="formValue"
          label-placement="left"
          label-width="70"
          size="small"
          class="compact-form"
        >
          <n-grid :x-gap="20" :y-gap="12" cols="1 s:2">
            <n-grid-item>
              <n-form-item label="姓名">
                <n-input v-model:value="formValue.name" placeholder="请输入姓名" />
              </n-form-item>
            </n-grid-item>
            <n-grid-item>
              <n-form-item label="学号">
                <n-input disabled v-model:value="formValue.studentId" placeholder="请输入学号" />
              </n-form-item>
            </n-grid-item>
            <n-grid-item>
              <n-form-item label="学院">
                <n-select
                  v-model:value="formValue.college"
                  filterable
                  :consistent-menu-width="false"
                  :options="collegeOptions"
                  placeholder="选择学院"
                  @update:value="formValue.class = ''"
                />
              </n-form-item>
            </n-grid-item>
            <n-grid-item>
              <n-form-item label="班级">
                <n-select
                  v-model:value="formValue.class"
                  filterable
                  :consistent-menu-width="false"
                  :disabled="!formValue.college"
                  :options="classOptions"
                  placeholder="选择班级"
                />
              </n-form-item>
            </n-grid-item>
          </n-grid>

          <n-form-item label="修改原因" class="reason-item" style="margin-top: 8px">
            <n-select v-model:value="formValue.reason" :options="reasonOptions" placeholder="请选择修改原因" />
          </n-form-item>

          <div class="form-actions">
            <n-button size="small" :disabled="busy" @click="cancelEdit">取消</n-button>
            <n-button type="primary" size="small" :loading="busy" @click="handleSubmitInfo">提交审核</n-button>
          </div>
        </n-form>
      </div>
    </div>

    <div class="setting-card">
      <div class="card-header"><div class="title">资料变更记录</div></div>
      <n-alert v-if="changeError" type="error" style="margin-bottom: 12px">
        {{ changeError }}
        <n-button text @click="reloadChanges">重试</n-button>
      </n-alert>
      <n-spin :show="changesLoading">
        <n-list v-if="changes?.rows.length" class="record-list">
          <n-list-item v-for="item in changes.rows" :key="item.id">
            <template #prefix>
              <n-tag size="small" :bordered="false" :type="reviewStatusType(item.state)">
                {{ profileReviewStatus(item.state) }}
              </n-tag>
            </template>
            <div class="record-row">
              <span class="record-main">
                {{ profileDifferences(item).map((field) => field.label).join('、') || '资料变更' }}
                <n-text v-if="item.state === 'rejected' && item.reason" depth="3"> · {{ item.reason }}</n-text>
              </span>
              <span class="record-time oj-mono oj-tabular">{{ date(item.created) }}</span>
            </div>
            <template #suffix>
              <n-button v-if="item.state === 'pending'" text type="warning" size="small" :disabled="busy" @click="withdraw(item.id)">
                撤回申请
              </n-button>
            </template>
          </n-list-item>
        </n-list>
        <n-empty v-else-if="!changesLoading && !changeError" size="small" description="暂无资料变更记录" />
      </n-spin>
      <div v-if="(changes?.total || 0) > 0" class="oj-pagination-footer">
        <n-pagination
          v-model:page="changePage"
          :item-count="changes?.total || 0"
          :page-size="5"
          size="small"
        >
          <template #prefix>
            <span class="pager-prefix">共 {{ changes?.total || 0 }} 条</span>
          </template>
        </n-pagination>
      </div>
    </div>

    <div class="setting-card">
      <div class="card-header">
        <div class="title">成就认证申请</div>
      </div>
      <div class="achievement-form">
        <n-form
          label-placement="left"
          label-width="100"
          size="small"
        >
          <n-form-item label="比赛名称" required>
            <n-input v-model:value="achievementForm.title" placeholder="请输入比赛名称" />
          </n-form-item>
          <n-form-item label="证明文件" required>
            <n-upload
              v-model:file-list="achievementFileList"
              :default-upload="false"
              :max="1"
              accept=".jpg,.jpeg,.png,.pdf"
              @change="handleAchievementFileChange"
            >
              <n-button size="small">
                <template #icon><n-icon><UploadIcon /></n-icon></template>
                上传证明文件（图片或 PDF）
              </n-button>
            </n-upload>
          </n-form-item>
          <n-form-item label="详细信息">
            <n-input
              v-model:value="achievementForm.description"
              type="textarea"
              placeholder="请输入详细信息"
              :rows="3"
            />
          </n-form-item>
          <div style="text-align: right">
            <n-button type="primary" size="small" :loading="busy" @click="handleSubmitAchievement">
            <template #icon><n-icon><TrophyIcon /></n-icon></template>
              提交申请
            </n-button>
          </div>
        </n-form>
        <n-divider title-placement="left">申请记录</n-divider>
        <n-alert v-if="awardRequestsError" type="error" style="margin-bottom: 12px">
          {{ awardRequestsError }}
          <n-button text @click="reloadAwardRequests">重试</n-button>
        </n-alert>
        <n-spin :show="awardRequestsLoading">
          <n-list v-if="awardRequests?.rows.length" class="record-list">
            <n-list-item v-for="item in awardRequests.rows" :key="item.id">
              <template #prefix>
                <n-tag size="small" :bordered="false" :type="reviewStatusType(item.state)">
                  {{ profileReviewStatus(item.state) }}
                </n-tag>
              </template>
              <div class="record-row">
                <span class="record-main">
                  {{ item.title }}
                  <n-text v-if="item.state === 'rejected' && item.reason" depth="3"> · {{ item.reason }}</n-text>
                </span>
                <span class="record-time oj-mono oj-tabular">{{ date(item.created) }}</span>
              </div>
            </n-list-item>
          </n-list>
          <n-empty v-else-if="!awardRequestsLoading && !awardRequestsError" size="small" description="暂无成就申请记录" />
        </n-spin>
        <div v-if="(awardRequests?.total || 0) > 0" class="oj-pagination-footer">
          <n-pagination
            v-model:page="awardPage"
            :item-count="awardRequests?.total || 0"
            :page-size="5"
            size="small"
          >
            <template #prefix>
              <span class="pager-prefix">共 {{ awardRequests?.total || 0 }} 条</span>
            </template>
          </n-pagination>
        </div>
      </div>
    </div>

    <div class="setting-card">
      <div class="card-header"><div class="title">账号安全</div></div>
      <div class="security-list">
        <div class="security-item">
          <div class="icon-wrapper email"><n-icon size="20"><MailIcon /></n-icon></div>
          <div class="content">
            <div class="item-title">电子邮箱</div>
            <div class="item-desc">
              <span v-if="userStore.userInfo.email" class="bound-text">
                {{ userStore.userInfo.email }}<template v-if="userStore.config.accountEmailEnabled">（{{ userStore.userInfo.emailVerified ? '已验证' : '未验证' }}）</template>
              </span>
              <span v-else class="unbound-text">未填写邮箱</span>
            </div>
          </div>
          <div class="action">
            <n-button secondary size="small" @click="openEmailModal">
              {{ userStore.userInfo.email ? '更换' : '绑定' }}
            </n-button>
            <n-button
              v-if="userStore.config.accountEmailEnabled && userStore.userInfo.email && !userStore.userInfo.emailVerified"
              size="small"
              @click="openVerification"
            >
              验证邮箱
            </n-button>
          </div>
        </div>
        <div class="security-item">
          <div class="icon-wrapper lock"><n-icon size="20"><LockIcon /></n-icon></div>
          <div class="content">
            <div class="item-title">登录密码</div>
            <div class="item-desc">定期修改密码可以保护账号安全</div>
          </div>
          <div class="action">
            <n-button secondary size="small" @click="openPasswordModal">修改</n-button>
          </div>
        </div>
      </div>
    </div>

    <div class="setting-card">
      <div class="card-header">
        <div class="title">第三方账号绑定</div>
        <n-tag size="small" :bordered="false" class="status-note">暂未开放</n-tag>
      </div>
      <div class="oj-bind-list">
        <div class="oj-item" v-for="oj in ojList" :key="oj.name">
          <div class="oj-info">
            <div class="oj-name">{{ oj.name }}</div>
            <div class="oj-status">
              <span v-if="oj.account" class="bound">已绑定: {{ oj.account }}</span>
              <span v-else class="unbound">从未绑定</span>
            </div>
          </div>
          <n-button
            size="tiny"
            disabled
            :type="oj.account ? 'error' : 'primary'"
            secondary
          >
            {{ oj.account ? '解绑' : '绑定' }}
          </n-button>
        </div>
      </div>
    </div>

    <n-modal v-model:show="verifyModal" preset="card" title="验证邮箱" style="width: min(400px, 92vw)">
      <n-form>
        <n-form-item label="当前密码">
          <n-input
            v-model:value="verifyPassword"
            type="password"
            show-password-on="click"
            placeholder="请输入当前登录密码"
            :input-props="{ autocomplete: 'current-password' }"
          />
        </n-form-item>
        <n-button
          style="margin-bottom: 16px"
          :loading="busy"
          :disabled="!verifyPassword"
          @click="requestVerification"
        >
          发送验证码
        </n-button>
        <n-form-item label="邮件验证码">
          <n-input
            v-model:value="verifyCode"
            placeholder="请输入收到的验证码"
            :input-props="{ autocomplete: 'one-time-code' }"
          />
        </n-form-item>
        <n-button
          type="primary"
          block
          :loading="busy"
          :disabled="!verifyCode.trim()"
          @click="confirmVerification"
        >
          完成验证
        </n-button>
      </n-form>
    </n-modal>

    <n-modal v-model:show="passwordModal" preset="card" title="修改密码" style="width: min(400px, 92vw)">
      <n-form @submit.prevent="changePassword">
        <n-form-item label="原密码">
          <n-input
            v-model:value="password.oldPassword"
            type="password"
            show-password-on="click"
            placeholder="请输入原密码"
            :input-props="{ autocomplete: 'current-password' }"
          />
        </n-form-item>
        <n-form-item label="新密码">
          <n-input
            v-model:value="password.password"
            type="password"
            show-password-on="click"
            placeholder="至少 8 位"
            :input-props="{ autocomplete: 'new-password' }"
          />
        </n-form-item>
        <n-form-item
          label="确认新密码"
          :validation-status="passwordMismatch ? 'error' : undefined"
          :feedback="passwordMismatch ? '两次输入的新密码不一致' : undefined"
        >
          <n-input
            v-model:value="password.confirm"
            type="password"
            show-password-on="click"
            placeholder="再次输入新密码"
            :input-props="{ autocomplete: 'new-password' }"
          />
        </n-form-item>
        <n-button
          block
          type="primary"
          attr-type="submit"
          :loading="busy"
          :disabled="!password.oldPassword || password.password.length < 8 || passwordMismatch || !password.confirm"
        >
          修改并重新登录
        </n-button>
      </n-form>
    </n-modal>

    <n-modal v-model:show="showEmailModal" preset="card" title="绑定/更换邮箱" style="width: min(400px, 92vw)">
      <n-form @submit.prevent="handleBindEmail">
        <n-form-item label="新邮箱">
          <n-auto-complete
            v-model:value="emailForm.value"
            :options="emailOptions"
            placeholder="请输入新邮箱"
            size="large"
            clearable
            :input-props="{ autocomplete: 'disabled' }"
          >
            <template #prefix><n-icon><MailIcon /></n-icon></template>
          </n-auto-complete>
        </n-form-item>
        <div class="email-modal-hint">更换邮箱需审核。新邮箱生效后需要重新验证。</div>
        <n-button type="primary" block size="large" attr-type="submit" :loading="busy">
          确认绑定
        </n-button>
      </n-form>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { useData, api, useAction, confirmAction, query } from '@/utils/api'
import { ref, reactive, computed, inject } from 'vue'
import { date, type Review } from '@/utils/dto'
import { profileDifferences, profileReviewStatus } from '@/utils/profileReview'
import type { UploadFileInfo } from 'naive-ui'
import {
  CameraOutline as CameraIcon,
  CreateOutline as CreateIcon,
  MailOutline as MailIcon,
  LockClosedOutline as LockIcon,
  TrophyOutline as TrophyIcon,
  CloudUploadOutline as UploadIcon,
} from '@vicons/ionicons5'
import { useUserStore } from '@/stores/userStore'
import { USER_PROFILE_KEY } from '../profileContext'

const userStore = useUserStore()
const profileCtx = inject(USER_PROFILE_KEY, null)

const avatarInitial = computed(() =>
  (userStore.userInfo.name || userStore.userInfo.username || 'U').slice(0, 1).toUpperCase(),
)

const reviewStatusType = (state: string): 'warning' | 'success' | 'error' | 'default' => {
  if (state === 'pending') return 'warning'
  if (state === 'approved') return 'success'
  if (state === 'rejected') return 'error'
  return 'default'
}

const { run, busy } = useAction()
const changePage = ref(1)
const {
  data: changes,
  loading: changesLoading,
  error: changeError,
  reload: reloadChanges,
} = useData<{ rows: Review[]; total: number }>(
  () => '/requests' + query({ kind: 'class', paged: 1, page: changePage.value, size: 5 }),
  undefined,
  { keepPrevious: true },
)
const awardPage = ref(1)
const {
  data: awardRequests,
  loading: awardRequestsLoading,
  error: awardRequestsError,
  reload: reloadAwardRequests,
} = useData<{ rows: Review[]; total: number }>(
  () => '/requests' + query({ kind: 'award', paged: 1, page: awardPage.value, size: 5 }),
  undefined,
  { keepPrevious: true },
)

function withdraw(id: number) {
  confirmAction('撤回申请', '确认撤回本次资料变更申请吗？', () =>
    run(async () => {
      await api('/me/changes/' + id + '/withdraw', {}, 'PUT')
      await reloadChanges()
    }, '申请已撤回'),
  )
}

async function refreshRecentChanges() {
  if (changePage.value === 1) await reloadChanges()
  else changePage.value = 1
}

const avatarPicker = ref<HTMLInputElement>()
function uploadAvatar(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  run(async () => {
    await api('/me/avatar', file, 'PUT')
    await userStore.refresh()
    await profileCtx?.reload()
  }, '头像已保存')
}

function removeAvatar() {
  run(async () => {
    await api('/me/avatar', undefined, 'DELETE')
    await userStore.refresh()
    await profileCtx?.reload()
  }, '头像已移除')
}

const password = reactive({ oldPassword: '', password: '', confirm: '' })
const passwordModal = ref(false)
const passwordMismatch = computed(
  () => Boolean(password.confirm && password.password !== password.confirm),
)
function openPasswordModal() {
  password.oldPassword = ''
  password.password = ''
  password.confirm = ''
  passwordModal.value = true
}

const verifyModal = ref(false)
const verifyPassword = ref('')
const verifyCode = ref('')
function openVerification() {
  verifyPassword.value = verifyCode.value = ''
  verifyModal.value = true
}
function requestVerification() {
  run(async () => {
    await api('/me/email/verify/request', { password: verifyPassword.value })
    verifyPassword.value = ''
  }, '验证码已提交发送')
}
function confirmVerification() {
  run(async () => {
    await api('/me/email/verify/confirm', { code: verifyCode.value })
    verifyCode.value = ''
    verifyModal.value = false
    await userStore.refresh()
  }, '邮箱已验证')
}

const changePassword = () =>
  run(async () => {
    if (!password.oldPassword || !password.password) throw Error('请输入原密码和新密码')
    if (password.password.length < 8) throw Error('新密码长度至少为 8 位')
    if (password.password !== password.confirm) throw Error('两次输入的新密码不一致')
    await api(
      '/me',
      {
        name: userStore.userInfo.name,
        email: userStore.userInfo.email,
        oldPassword: password.oldPassword,
        password: password.password,
      },
      'PUT',
    )
    password.oldPassword = password.password = password.confirm = ''
    passwordModal.value = false
    userStore.clear()
    window.location.assign('/login')
  })

const showEmailModal = ref(false)
function openEmailModal() {
  emailForm.value = ''
  showEmailModal.value = true
}
const isEditing = ref(false)

// 基本信息表单
const formValue = reactive({
  name: '',
  studentId: '',
  college: '',
  class: '',
  reason: null as string | null,
})

// 成就申请表单
const achievementFileList = ref<UploadFileInfo[]>([])
const achievementForm = reactive({
  title: '',
  description: '',
  file: null as File | null,
})

// 邮箱表单
const emailForm = reactive({
  value: '',
  code: '',
})

// 邮箱自动补全逻辑
const emailOptions = computed(() => {
  const commonSuffixes = ['@gmail.com', '@163.com', '@qq.com', '@hnie.edu.cn', '@outlook.com']
  const prefix = emailForm.value.split('@')[0]

  if (!prefix) return []

  return commonSuffixes.map((suffix) => ({
    label: prefix + suffix,
    value: prefix + suffix,
  }))
})

// 初始化表单
const startEdit = () => {
  formValue.name = userStore.userInfo.name
  formValue.studentId = userStore.userInfo.username
  const group =
    groups.value?.find((g) => g.id === userStore.userInfo.extra?.classId) ||
    groups.value?.find(
      (g) => g.name === userStore.userInfo.class && g.college === userStore.userInfo.college,
    )
  formValue.college = group?.collegeId || ''
  formValue.class = group?.id || ''
  formValue.reason = null
  isEditing.value = true
}

const cancelEdit = () => {
  isEditing.value = false
}

const requestChange = async (email?: string) => {
  await api(
    '/me/changes',
    email
      ? { email, reason: '更换邮箱' }
      : {
          name: formValue.name,
          extra: formValue.class
            ? {
                ...userStore.userInfo.extra,
                classId: formValue.class,
                collegeId: formValue.college,
                grade: groups.value?.find((g) => g.id === formValue.class)?.grade,
              }
            : undefined,
          reason: reasonOptions.find((o) => o.value === formValue.reason)?.label || '',
        },
  )
}
const handleSubmitInfo = () =>
  run(async () => {
    if (formValue.college && !formValue.class) throw Error('请选择班级')
    await requestChange()
    await refreshRecentChanges()
    isEditing.value = false
  }, '资料变更已提交审核')
const handleBindEmail = () =>
  run(async () => {
    if (!emailForm.value) throw Error('请输入邮箱')
    await requestChange(emailForm.value)
    await refreshRecentChanges()
    showEmailModal.value = false
  }, '邮箱变更已提交审核')

const handleAchievementFileChange = (options: { fileList: UploadFileInfo[] }) => {
  achievementFileList.value = options.fileList
  const file = options.fileList[0]?.file
  achievementForm.file = file || null
}

const handleSubmitAchievement = () =>
  run(async () => {
    const title = achievementForm.title.trim()
    if (!title) throw Error('请输入比赛或事项名称')
    if (!achievementForm.file) throw Error('请上传证明文件')
    let file = 0
    const response = await fetch('/api/me/evidence', {
      method: 'POST',
      headers: { 'X-OJ-Request': '1' },
      body: achievementForm.file,
    })
    const data = await response.json()
    if (!response.ok) throw Error(data.error)
    file = data.id
    await api('/requests', {
      file,
      kind: 'award',
      title,
      body: achievementForm.description,
    })
    achievementForm.file = null
    achievementFileList.value = []
    achievementForm.title = achievementForm.description = ''
    if (awardPage.value === 1) await reloadAwardRequests()
    else awardPage.value = 1
  }, '成就申请已提交')

const { data: groups } = useData<
  { id: string; collegeId: string; college: string; grade: string; name: string }[]
>(() => '/classes')
const collegeOptions = computed(() =>
  Array.from(
    new Map(
      groups.value?.map((g) => [g.collegeId, { label: g.college, value: g.collegeId }]),
    ).values(),
  ),
)
const classOptions = computed(
  () =>
    groups.value
      ?.filter((g) => g.collegeId === formValue.college)
      .map((g) => ({ label: g.grade + ' / ' + g.name, value: g.id })) || [],
)

const reasonOptions = [
  { label: '信息填写错误', value: 'error' },
  { label: '转专业/班级变动', value: 'change' },
  { label: '其他', value: 'other' },
]

const ojList = ref([
  { name: 'Codeforces', account: '' },
  { name: 'AtCoder', account: '' },
  { name: 'SPOJ', account: '' },
  { name: 'UVa', account: '' },
])
</script>

<style scoped lang="less">
.setting-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.setting-card {
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-md);
  padding: 22px 24px;
  box-shadow: var(--oj-shadow-xs);
}

.profile-header {
  display: flex;
  align-items: center;
  gap: 20px;

  .avatar-section {
    position: relative;
    display: grid;
    width: 88px;
    height: 88px;
    border-radius: 50%;
    overflow: hidden;
    cursor: pointer;
    flex-shrink: 0;

    .user-avatar {
      background: var(--oj-color-primary-soft);
      color: var(--oj-color-primary);
      font-weight: 700;
      font-size: 28px;
    }

    .avatar-mask {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.48);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.2s ease;
    }

    &:hover .avatar-mask,
    &:focus-within .avatar-mask {
      opacity: 1;
    }
  }

  .profile-info {
    .main-name {
      font-size: 19px;
      font-weight: 600;
      color: var(--oj-text-primary);
      margin-bottom: 3px;
    }

    .uid {
      font-family: var(--oj-font-mono);
      color: var(--oj-text-secondary);
      font-size: 13px;
      margin-bottom: 8px;
    }

    .avatar-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 4px;
    }

    .upload-btn {
      font-size: 13px;
    }

    .tip {
      font-size: 12px;
      color: var(--oj-text-tertiary);
    }
  }
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--oj-border-subtle);
  padding-bottom: 12px;

  .title {
    font-size: 15.5px;
    font-weight: 600;
    color: var(--oj-text-primary);
    border-left: 3px solid var(--oj-color-primary);
    padding-left: 10px;
    line-height: 1.2;
  }

  .status-note {
    background: var(--oj-bg-muted);
    color: var(--oj-text-secondary);
    border: 1px solid var(--oj-border-color);
  }
}

.compact-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 0 4px;

  .compact-item {
    display: flex;
    flex-direction: column;
    gap: 2px;

    .label {
      font-size: 12px;
      color: var(--oj-text-tertiary);
    }

    .value {
      font-size: 14px;
      color: var(--oj-text-primary);
      font-weight: 500;
    }
  }
}

.info-edit {
  .edit-alert {
    margin-bottom: 16px;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 12px;
  }

  .reason-item {
    max-width: 320px;
  }
}

.record-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;

  .record-main {
    min-width: 0;
    color: var(--oj-text-primary);
  }

  .record-time {
    font-size: 12px;
    color: var(--oj-text-tertiary);
    white-space: nowrap;
    flex-shrink: 0;
  }
}

.pager-prefix {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.security-list {
  display: flex;
  flex-direction: column;
  gap: 12px;

  .security-item {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 16px;
    background: var(--oj-bg-muted);
    border: 1px solid var(--oj-border-subtle);
    border-radius: var(--oj-radius-sm);

    .icon-wrapper {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;

      &.email {
        background: var(--oj-color-info-soft);
        color: var(--oj-color-info);
      }

      &.lock {
        background: var(--oj-color-warning-soft);
        color: var(--oj-color-warning);
      }
    }

    .content {
      flex: 1;
      min-width: 0;

      .item-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--oj-text-primary);
      }

      .item-desc {
        font-size: 12.5px;
        color: var(--oj-text-secondary);
        margin-top: 2px;

        .bound-text {
          color: var(--oj-color-success);
        }

        .unbound-text {
          color: var(--oj-color-danger);
        }
      }
    }

    .action {
      display: flex;
      gap: 8px;
      flex-shrink: 0;
    }
  }
}

.oj-bind-list {
  max-width: 620px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }

  .oj-item {
    border: 1px solid var(--oj-border-color);
    background: var(--oj-bg-muted);
    padding: 12px 14px;
    border-radius: var(--oj-radius-sm);
    display: flex;
    justify-content: space-between;
    align-items: center;

    .oj-name {
      font-weight: 600;
      font-size: 14px;
      color: var(--oj-text-primary);
      margin-bottom: 2px;
    }

    .oj-status {
      font-size: 12px;
      color: var(--oj-text-tertiary);
    }

    .bound {
      color: var(--oj-color-success);
    }
  }
}

.email-modal-hint {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
  margin-bottom: 16px;
}
</style>
