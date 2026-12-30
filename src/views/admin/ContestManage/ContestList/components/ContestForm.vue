<template>
  <div class="contest-form-page">
    <div class="top-action-bar flat-card">
      <div class="bar-left">
        <n-button quaternary size="small" @click="router.push('/admin/contest/list')">
          <template #icon><n-icon><ArrowBackOutline /></n-icon></template>
          返回列表
        </n-button>
        <h2 class="page-title">{{ isEdit ? `编辑比赛 #${contestId}` : '创建比赛' }}</h2>
      </div>
      <div v-if="!(isEdit && loadError)" class="bar-right">
        <n-button
          v-if="isEdit && !isExternal && savedEnd && savedEnd <= now"
          size="small" secondary
          @click="router.push({ name: 'AdminSimilarity', params: { id: contestId } })"
        >赛后查重</n-button>
        <n-button
          v-if="isEdit && !isExternal"
          size="small"
          secondary
          tag="a"
          :href="`/contest/${contestId}`"
          target="_blank"
        >
          前台预览
        </n-button>
        <n-button type="primary" size="small" :loading="loading" @click="submitForm">
          保存比赛
        </n-button>
      </div>
    </div>

    <n-card v-if="isEdit && loadError" :bordered="false" class="section-card">
      <n-result status="404" title="无法加载比赛" :description="loadError">
        <template #footer>
          <n-button type="primary" size="small" @click="router.push('/admin/contest/list')">
            返回比赛列表
          </n-button>
        </template>
      </n-result>
    </n-card>

    <template v-else>
      <div v-if="!isEdit && restoredDraft" class="draft-banner">
        <span>已恢复上次未保存的草稿</span>
        <n-button size="tiny" text type="primary" @click="clearLocalDraft">清空草稿</n-button>
      </div>

      <div class="form-layout">
      <div class="main-column">
        <!-- 1. 基础信息 -->
        <n-card :bordered="false" class="section-card">
          <template #header>
            <div class="card-heading">
              <span class="step-num oj-mono">1</span>
              <span>基础信息</span>
            </div>
          </template>

          <n-form :model="formValue" label-placement="top" size="small">
            <n-form-item label="比赛归属">
              <n-radio-group v-model:value="formValue.auth" size="small" :disabled="rulesLocked">
                <n-radio-button v-for="opt in authOptions" :disabled="opt.disabled" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </n-radio-button>
              </n-radio-group>
            </n-form-item>

            <div class="grid-2">
              <n-form-item label="比赛名称" required>
                <n-input v-model:value="formValue.title" placeholder="请输入比赛名称" />
              </n-form-item>
              <n-form-item label="主办 / 来源">
                <n-input v-model:value="formValue.source" placeholder="例如：ACM 实验室" />
              </n-form-item>
            </div>

            <div class="grid-time">
              <n-form-item label="比赛时间" required>
                <n-date-picker
                  v-model:value="formValue.timeRange"
                  :disabled="rulesLocked"
                  type="datetimerange"
                  clearable
                  style="width: 100%"
                />
                <template #feedback>
                  <span v-if="durationLabel" class="duration-hint oj-tabular">{{ durationLabel }}</span>
                </template>
              </n-form-item>

              <n-form-item label="发布状态">
                <n-radio-group v-model:value="formValue.status" size="small">
                  <n-radio-button :value="true">发布</n-radio-button>
                  <n-radio-button :value="false">草稿</n-radio-button>
                </n-radio-group>
              </n-form-item>
            </div>

            <n-form-item label="标签">
              <n-dynamic-tags v-model:value="formValue.customTags" />
            </n-form-item>
          </n-form>
        </n-card>

        <!-- 校外比赛链接 -->
        <n-card v-if="isExternal" :bordered="false" class="section-card">
          <template #header>
            <div class="card-heading">
              <span class="step-num oj-mono">2</span>
              <span>校外比赛链接</span>
            </div>
          </template>
          <n-form :model="formValue" label-placement="top" size="small">
            <n-form-item label="链接地址" required>
              <n-input v-model:value="formValue.link" placeholder="https://..." />
            </n-form-item>
          </n-form>
        </n-card>

        <template v-else>
          <!-- 2. 赛制与榜单（置于参赛权限前，先确定个人赛/团队赛） -->
          <n-card :bordered="false" class="section-card">
            <template #header>
              <div class="card-heading">
                <span class="step-num oj-mono">2</span>
                <span>赛制与榜单</span>
              </div>
            </template>

            <div class="grid-2">
              <n-form-item label="赛制" label-placement="top">
                <n-radio-group v-model:value="formValue.type" size="small" :disabled="rulesLocked">
                  <n-radio-button v-for="opt in typeOptions" :key="opt.value" :value="opt.value">
                    {{ opt.label }}
                  </n-radio-button>
                </n-radio-group>
              </n-form-item>

              <n-form-item label="参赛形式" label-placement="top">
                <n-radio-group
                  :value="formValue.teamMode"
                  :disabled="rulesLocked"
                  size="small"
                  @update:value="handleTeamModeChange"
                >
                  <n-radio-button value="single">个人赛</n-radio-button>
                  <n-radio-button value="team">团队赛</n-radio-button>
                </n-radio-group>
              </n-form-item>
            </div>

            <div class="grid-3">
              <n-form-item label="赛前封榜" label-placement="top">
                <div class="inline-switch-field">
                  <n-switch v-model:value="formValue.freezeEnabled" size="small" />
                  <n-input-number
                    v-if="formValue.freezeEnabled"
                    v-model:value="formValue.freeze"
                    :min="1"
                    size="small"
                    style="width: 112px"
                  >
                    <template #suffix>分钟</template>
                  </n-input-number>
                  <span v-else class="field-hint">不封榜</span>
                </div>
              </n-form-item>

              <n-form-item label="隐藏榜单" label-placement="top">
                <div class="inline-switch-field">
                  <n-switch v-model:value="formValue.rankPrivate" size="small" />
                  <span class="field-hint">{{ formValue.rankPrivate ? '仅管理可见' : '公开' }}</span>
                </div>
              </n-form-item>

              <n-form-item label="榜单名称" label-placement="top">
                <n-select
                  v-model:value="formValue.rankName"
                  size="small"
                  :options="[
                    { label: '登录账号', value: 'username' },
                    { label: '姓名 / 队名', value: 'name' },
                  ]"
                />
              </n-form-item>
            </div>
            <div class="grid-2">
              <div>
                <n-form-item label="赛后自动查重" label-placement="top">
                  <n-switch v-model:value="formValue.autoSimilarityCheck" size="small" />
                </n-form-item>
                <div class="field-hint">比赛结束且评测完成后，按题目和语言比较计分代码。相似度仅供复核。</div>
                <div v-if="formValue.autoSimilarityCheck && !tool?.ready" class="field-hint">
                  {{ tool?.message || '查重服务尚未就绪' }}。可以先保存，请管理员检查配置并启用调度。
                </div>
              </div>
              <div>
                <n-form-item label="计入个人 Rating" label-placement="top">
                  <div class="inline-switch-field">
                    <n-switch v-model:value="formValue.ratingEnabled" size="small"
                      :disabled="isTeamContest || formValue.ratingLocked" />
                    <span class="field-hint">{{ formValue.ratingLocked ? '声明已锁定' : isTeamContest ? '团队赛不计分' : '赛前声明，开赛后锁定' }}</span>
                  </div>
                </n-form-item>
                <div v-if="formValue.ratingEnabled">
                  <div class="field-hint">仅限统一时段独立参赛，至少两个独立题族。赛后需确认赛果。</div>
                  <n-input v-model:value="formValue.ratingMaterials" type="textarea" :rows="2"
                    :disabled="formValue.ratingLocked" :maxlength="500" show-count
                    placeholder="请填写允许使用的资料范围（必填）" />
                </div>
              </div>
            </div>
          </n-card>
          <ContestRating v-if="isEdit && contestId && editBaseline" :id="contestId" :dirty="isEditDirty" />

          <!-- 3. 参赛权限与安全控制 -->
          <n-card :bordered="false" class="section-card">
            <template #header>
              <div class="card-heading">
                <span class="step-num oj-mono">3</span>
                <span>参赛权限与安全控制</span>
              </div>
            </template>

            <div v-if="!isTeamContest" class="access-mode-grid">
              <button
                v-for="item in accessModeCards"
                :key="item.value"
                type="button"
                class="access-card"
                :class="{ active: formValue.accessMode === item.value }"
                @click="formValue.accessMode = item.value"
              >
                <div class="access-title">{{ item.title }}</div>
                <div class="access-desc">{{ item.desc }}</div>
              </button>
            </div>
            <div v-else class="team-mode-note">
              <span class="note-title">私有白名单（团队赛专属）</span>
              <span class="note-desc">团队赛仅支持使用本场专属队伍账号登录参赛，账号有效期随比赛结束自动失效。</span>
            </div>

            <div v-if="!isTeamContest && formValue.accessMode === 'password'" class="conditional-panel mode-config-box">
              <n-form-item
                label="报名口令"
                label-placement="top"
                :required="!formValue.locked"
                style="margin-bottom: 0"
              >
                <n-input
                  v-model:value="formValue.key"
                  type="password"
                  show-password-on="click"
                  style="max-width: 340px"
                  :placeholder="formValue.locked ? '留空保留原口令' : '请输入报名口令'"
                />
              </n-form-item>
            </div>

            <div v-else-if="isTeamContest || formValue.accessMode === 'private'" class="conditional-panel mode-config-box">
              <AccountLimit
                :account-list="formValue.accountList"
                :loading="loading"
                show-batch-generate
                :account-mode="isTeamContest ? 'team' : 'personal'"
                :contest-id="isEdit ? Number(contestId) : 0"
                :contest-label="formValue.title || `contest-${contestId || 'new'}`"
                @add="(v) => handleAddAccount(v, isEdit ? Number(contestId) : 0)"
                @add-many="handleAddAccounts"
                @update-account="handleUpdateAccount"
                @remove="handleRemoveAccount"
                @clear="handleClearAccounts"
              />
            </div>

            <n-divider style="margin: 18px 0 14px" />

            <div class="ip-section">
              <div class="ip-header">
                <div class="ip-title-group">
                  <n-switch v-model:value="formValue.ipRestricted" size="small" />
                  <span class="ip-title">限制 IP 范围</span>
                </div>
                <span v-if="clientIp" class="current-ip oj-mono">当前 IP：{{ clientIp }}</span>
              </div>
              <n-input
                v-if="formValue.ipRestricted"
                v-model:value="formValue.ipWhitelistText"
                type="textarea"
                :rows="3"
                placeholder="每行一条：192.168.1.100、10.10.0.0/16 或 192.168.10.1-192.168.10.120"
              />
            </div>
          </n-card>

          <!-- 4. 题目编排 -->
          <n-card :bordered="false" class="section-card">
            <template #header>
              <div class="card-heading">
                <span class="step-num oj-mono">4</span>
                <span>题目编排（{{ formValue.problems.length }} 题）</span>
              </div>
            </template>
            <div v-if="rulesLocked">
              <div class="field-hint">计分题目已锁定</div>
              <div v-for="p in formValue.problems" :key="p.problemId">{{ p.displayId }} · {{ p.problemId }} {{ p.title }}</div>
            </div>
            <ProblemConfig v-else
              editable-labels
              enable-picker
              v-model:modelValue="problemInput"
              :problems="formValue.problems"
              :loading="loading"
              @add="handleAddProblem"
              @pick="handlePickProblems"
              @remove="handleRemoveProblem"
              @moveUp="handleMoveUp"
              @moveDown="handleMoveDown"
            />
          </n-card>
        </template>

        <!-- 5. 比赛说明 -->
        <n-card :bordered="false" class="section-card">
          <template #header>
            <div class="card-heading">
              <span class="step-num oj-mono">{{ isExternal ? '3' : '5' }}</span>
              <span>比赛说明</span>
            </div>
          </template>
          <v-md-editor v-model="formValue.description" height="360px" />
        </n-card>

        <slot name="after" />

        <div class="bottom-actions">
          <n-button size="small" @click="router.push('/admin/contest/list')">取消</n-button>
          <n-button type="primary" size="small" :loading="loading" @click="submitForm">
            保存比赛
          </n-button>
        </div>
      </div>

      <!-- 右侧粘性规则预览 -->
      <aside class="preview-column">
        <n-card :bordered="false" size="small" class="preview-card" title="规则预览">
          <div class="preview-list">
            <div class="preview-row">
              <span class="k">归属</span>
              <span class="v">{{ authLabel }}</span>
            </div>
            <div class="preview-row">
              <span class="k">状态</span>
              <span class="v">{{ formValue.status ? '发布' : '草稿' }}</span>
            </div>
            <template v-if="!isExternal">
              <div class="preview-row">
                <span class="k">赛制 / 形式</span>
                <span class="v">{{ formValue.type === 'IOI' ? 'OI' : 'ACM' }} · {{ isTeamContest ? '团队赛' : '个人赛' }}</span>
              </div>
              <div class="preview-row">
                <span class="k">权限</span>
                <span class="v highlight">{{ accessModeLabel }}</span>
              </div>
              <div v-if="isTeamContest || formValue.accessMode === 'private'" class="preview-row">
                <span class="k">{{ isTeamContest ? '队伍数' : '白名单' }}</span>
                <span class="v oj-tabular">{{ formValue.accountList.length }} 个</span>
              </div>
              <div v-if="!isTeamContest && formValue.accessMode === 'password'" class="preview-row">
                <span class="k">口令</span>
                <span class="v">{{ formValue.key ? '已输入' : formValue.locked ? '保留原口令' : '未设置' }}</span>
              </div>
              <div class="preview-row">
                <span class="k">IP 限制</span>
                <span class="v oj-tabular">{{ formValue.ipRestricted ? `${ipRuleCount} 条` : '不限制' }}</span>
              </div>
              <div class="preview-row">
                <span class="k">封榜 / 榜单</span>
                <span class="v">{{ formValue.freezeEnabled ? `前 ${formValue.freeze} 分钟` : '不封榜' }} · {{ formValue.rankPrivate ? '隐藏' : '公开' }}</span>
              </div>
              <div class="preview-row">
                <span class="k">题数</span>
                <span class="v oj-tabular">{{ formValue.problems.length }} 题</span>
              </div>
            </template>
          </div>

          <div v-if="missingChecks.length" class="checklist-box">
            <div class="checklist-title">待补全</div>
            <ul>
              <li v-for="msg in missingChecks" :key="msg">{{ msg }}</li>
            </ul>
          </div>
        </n-card>
      </aside>
    </div>
    </template>

    <!-- 新建比赛随表单生成账号分发单模态框 -->
    <n-modal
      v-model:show="showCreatedModal"
      preset="card"
      :title="`比赛 #${createdContestId} 已创建 · 账号分发单`"
      :bordered="false"
      :mask-closable="false"
      :closable="false"
      style="width: 720px; max-width: calc(100vw - 32px)"
    >
      <n-alert type="warning" :bordered="false" style="margin-bottom: 14px">
        已随比赛一并生成 <strong>{{ createdAccounts.length }}</strong> 个账号（批次：<span class="oj-mono">{{ createdBatchTag }}</span>），初始密码仅本次展示，请及时复制或下载 Excel 分发单。
      </n-alert>

      <n-data-table
        :columns="createdColumns"
        :data="createdAccounts"
        :max-height="320"
        size="small"
        :bordered="true"
        :single-line="false"
      />

      <template #footer>
        <div class="created-modal-footer">
          <div class="footer-left">
            <n-button size="small" secondary :loading="exportingCreds" @click="handleCopyCreated">
              {{ copiedCreds ? '已复制文本' : '复制表格文本' }}
            </n-button>
            <n-button size="small" secondary type="primary" :loading="exportingCreds" @click="handleExportCreated">
              下载 Excel 分发单
            </n-button>
          </div>
          <div class="footer-right">
            <n-button size="small" @click="goEditCreated">继续编辑比赛</n-button>
            <n-button size="small" type="primary" @click="goListAfterCreate">返回比赛列表</n-button>
          </div>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { ArrowBackOutline } from '@vicons/ionicons5'
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
  NDynamicTags,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NRadioButton,
  NRadioGroup,
  NResult,
  NSelect,
  NSwitch,
  NIcon,
  type DataTableColumns,
} from 'naive-ui'
import { useContestForm } from '@/composables/admin/useContestManage'
import { confirmAction, downloadBlob, message, useData } from '@/utils/api'
import ContestRating from './ContestRating.vue'
import { copyToClipboard } from '@/utils/clipboard'
import { dialog } from '@/utils/discreteApi'
import type { GeneratedAccountRow } from '@/components/BatchAccountGenerateModal.vue'
import ProblemConfig from '@/components/ProblemConfig.vue'
import AccountLimit, { type WhitelistAccount } from '@/components/AccountLimit.vue'

import { useUserStore } from '@/stores/userStore'
const DRAFT_KEY = 'hnieoj:contest-draft:new' + ':' + useUserStore().userInfo.id

const props = withDefaults(
  defineProps<{
    isEdit?: boolean
    contestId?: string
  }>(),
  {
    isEdit: false,
    contestId: '',
  },
)

const router = useRouter()

const {
  formValue,
  clientIp,
  loadClientIp,
  typeOptions,
  authOptions,
  problemInput,
  loading,
  loadError,
  handleAddProblem,
  handlePickProblems,
  handleRemoveProblem,
  handleMoveUp,
  handleMoveDown,
  handleAddAccount,
  handleAddAccounts,
  handleClearAccounts,
  handleRemoveAccount,
  handleSubmit,
  loadData,
} = useContestForm()

const accessModeCards: Array<{
  value: 'register' | 'password' | 'private'
  title: string
  desc: string
}> = [
  { value: 'register', title: '公开报名', desc: '账号报名后参赛' },
  { value: 'password', title: '口令报名', desc: '凭报名口令参赛' },
  { value: 'private', title: '私有白名单', desc: '仅限指定账号参赛' },
]

const isExternal = computed(() => formValue.auth === 'External')
const isTeamContest = computed(() => formValue.teamMode === 'team')
const rulesLocked = computed(() => formValue.ratingLocked && formValue.ratingEnabled)
const savedEnd = ref(0)
const store = useUserStore()
const now = ref(Date.now() + store.clockOffsetMs)
const clock = window.setInterval(() => { now.value = Date.now() + store.clockOffsetMs }, 5000)
onBeforeUnmount(() => window.clearInterval(clock))
let autoBefore = false
const { data: tool } = useData<{ ready: boolean; message: string }>(
  () => formValue.autoSimilarityCheck && !isExternal.value ? '/admin/jplag' : '',
)

const restoredDraft = ref(false)
const editBaseline = ref('')
let bypassLeaveGuard = false
let skipDraftFlush = false
let draftTimer = 0
let readyForDraftWatch = false

function snapshotForm() {
  const { key: _omitKey, ...rest } = formValue
  return JSON.stringify({
    ...rest,
    // Never persist plaintext passwords for staged pending accounts in localStorage
    accountList: rest.accountList.map((a) => {
      if (a && a.pending && a.password) {
        const { password: _pw, ...safeItem } = a
        return safeItem
      }
      return a
    }),
  })
}

function clearLocalDraft() {
  skipDraftFlush = true
  clearTimeout(draftTimer)
  draftTimer = 0
  localStorage.removeItem(DRAFT_KEY)
  restoredDraft.value = false
  formValue.title = ''
  formValue.source = ''
  formValue.customTags = []
  formValue.description = ''
  formValue.link = ''
  formValue.timeRange = null
  formValue.problems = []
  formValue.accountList = []
  formValue.key = ''
  formValue.auth = 'Internal'
  formValue.type = 'ACM'
  formValue.teamMode = 'single'
  formValue.teamSize = 1
  formValue.accessMode = 'register'
  formValue.status = true
  formValue.freezeEnabled = false
  formValue.freeze = 0
  formValue.rankPrivate = false
  formValue.autoSimilarityCheck = false
  formValue.ratingEnabled = false
  formValue.ratingMaterials = ''
  formValue.rankName = 'username'
  formValue.ipRestricted = false
  formValue.ipWhitelistText = ''
  message.info('已清空本地草稿')
}

function saveLocalDraftNow() {
  if (props.isEdit || !readyForDraftWatch) return
  try {
    const raw = snapshotForm()
    const hasMeaningfulData =
      Boolean(formValue.title.trim()) ||
      Boolean(formValue.description.trim()) ||
      Boolean(formValue.source.trim()) ||
      Boolean(formValue.timeRange) ||
      formValue.problems.length > 0 ||
      formValue.accountList.length > 0 ||
      formValue.customTags.length > 0 ||
      Boolean(formValue.link.trim())
    if (hasMeaningfulData) {
      localStorage.setItem(DRAFT_KEY, raw)
    } else {
      localStorage.removeItem(DRAFT_KEY)
    }
  } catch {
    // ignore storage quota errors
  }
}

watch(
  formValue,
  () => {
    if (props.isEdit || !readyForDraftWatch) return
    skipDraftFlush = false
    clearTimeout(draftTimer)
    draftTimer = window.setTimeout(() => {
      draftTimer = 0
      saveLocalDraftNow()
    }, 400)
  },
  { deep: true },
)

const isEditDirty = computed(() => {
  if (!props.isEdit || !editBaseline.value) return false
  return snapshotForm() !== editBaseline.value || Boolean(formValue.key)
})

const handleBeforeUnload = (e: BeforeUnloadEvent) => {
  if (!props.isEdit && !skipDraftFlush && draftTimer) {
    clearTimeout(draftTimer)
    draftTimer = 0
    saveLocalDraftNow()
  }
  if (props.isEdit && isEditDirty.value && !bypassLeaveGuard) {
    e.preventDefault()
    e.returnValue = ''
  }
}

onBeforeRouteLeave((_to, _from, next) => {
  if (!props.isEdit || bypassLeaveGuard || !isEditDirty.value) {
    next()
    return
  }
  dialog.warning({
    title: '有未保存的修改',
    content: '当前比赛修改尚未保存，确定离开页面吗？',
    positiveText: '离开',
    negativeText: '继续编辑',
    onPositiveClick: () => {
      bypassLeaveGuard = true
      next()
    },
    onNegativeClick: () => next(false),
    onClose: () => next(false),
  })
})

const handleTeamModeChange = (mode: 'single' | 'team') => {
  if (mode === formValue.teamMode) return
  const expectedType = mode === 'team' ? 'team' : 'personal'
  const mismatched = formValue.accountList.filter((a) => {
    const t = a.accountType === 'team' || a.type === 'Team' ? 'team' : 'personal'
    return t !== expectedType
  })
  const apply = () => {
    formValue.teamMode = mode
    if (mode === 'team') formValue.ratingEnabled = false
    formValue.teamSize = mode === 'team' ? 2 : 1
    if (mode === 'team') {
      formValue.accessMode = 'private'
      formValue.rankName = 'name'
      formValue.key = ''
    }
    if (mismatched.length) {
      formValue.accountList = formValue.accountList.filter((a) => {
        const t = a.accountType === 'team' || a.type === 'Team' ? 'team' : 'personal'
        return t === expectedType
      })
    }
  }
  if (mismatched.length) {
    dialog.warning({
      title: '切换参赛形式',
      content: `当前白名单中包含 ${mismatched.length} 个类型不匹配的账号，切换后将从列表移除，是否继续？`,
      positiveText: '确认切换',
      negativeText: '取消',
      onPositiveClick: apply,
    })
    return
  }
  apply()
}

const handleUpdateAccount = (updated: WhitelistAccount) => {
  const idx = formValue.accountList.findIndex((a) => String(a.uid) === String(updated.uid))
  if (idx >= 0) {
    formValue.accountList[idx] = { ...formValue.accountList[idx], ...updated }
  }
}

const showCreatedModal = ref(false)
const createdContestId = ref(0)
const createdBatchTag = ref('')
const createdAccounts = ref<GeneratedAccountRow[]>([])
const exportingCreds = ref(false)
const copiedCreds = ref(false)

const createdColumns = computed<DataTableColumns<GeneratedAccountRow>>(() => {
  const hasTeam = createdAccounts.value.some((a) => a.accountType === 'team')
  const cols: DataTableColumns<GeneratedAccountRow> = [
    { title: '登录账号', key: 'username', width: 140 },
    { title: '显示名称', key: 'name', ellipsis: { tooltip: true } },
  ]
  if (hasTeam) {
    cols.push({
      title: '绑定成员',
      key: 'teamMembers',
      ellipsis: { tooltip: true },
      render: (row) =>
        row.teamMembers?.length ? row.teamMembers.map((m) => m.username).join('、') : '未绑定',
    })
  }
  cols.push({ title: '初始密码', key: 'password', width: 150 })
  return cols
})

async function handleExportCreated() {
  exportingCreds.value = true
  try {
    const response = await fetch('/api/admin/users/export-credentials', {
      method: 'POST',
      headers: { 'X-OJ-Request': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: formValue.title || createdBatchTag.value || 'contest',
        accounts: createdAccounts.value,
      }),
    })
    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: '导出失败' }))
      throw Error(err.error || '导出失败')
    }
    const blob = await response.blob()
    downloadBlob(`${createdBatchTag.value || 'contest'}-accounts.xlsx`, blob)
    message.success('已开始下载 Excel 分发单')
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    exportingCreds.value = false
  }
}

async function handleCopyCreated() {
  const hasTeam = createdAccounts.value.some((a) => a.accountType === 'team')
  const header = hasTeam
    ? '登录账号\t显示名称\t绑定成员\t初始密码'
    : '登录账号\t显示名称\t初始密码'
  const lines = [
    header,
    ...createdAccounts.value.map((a) => {
      if (hasTeam) {
        const mem = a.teamMembers?.length ? a.teamMembers.map((m) => m.username).join(',') : ''
        return `${a.username}\t${a.name}\t${mem}\t${a.password}`
      }
      return `${a.username}\t${a.name}\t${a.password}`
    }),
  ]
  const ok = await copyToClipboard(lines.join('\n'), '')
  if (!ok) return
  copiedCreds.value = true
  setTimeout(() => {
    copiedCreds.value = false
  }, 2000)
}

function goEditCreated() {
  showCreatedModal.value = false
  void router.replace({ name: 'AdminContestEdit', params: { id: String(createdContestId.value) } })
}

function goListAfterCreate() {
  showCreatedModal.value = false
  void router.push('/admin/contest/list')
}

const submitForm = () => {
  if (!isExternal.value && formValue.ratingEnabled && !formValue.ratingLocked) {
    if (!formValue.ratingMaterials.trim()) return message.warning('请填写允许使用的资料范围')
    if (formValue.problems.length < 2) return message.warning('计分比赛至少需要两个独立题族')
  }
  if (!isExternal.value && !autoBefore && formValue.autoSimilarityCheck && formValue.timeRange &&
    formValue.timeRange[1] <= Date.now() + store.clockOffsetMs) {
    return confirmAction('开启赛后自动查重', '比赛已结束，保存后将补跑当前赛果。确认继续？', saveContest)
  }
  return saveContest()
}

const saveContest = () =>
  handleSubmit(
    props.isEdit,
    props.contestId,
    () => {
      bypassLeaveGuard = true
      skipDraftFlush = true
      clearTimeout(draftTimer)
      draftTimer = 0
      localStorage.removeItem(DRAFT_KEY)
    },
    (res) => {
      createdContestId.value = res.id
      createdBatchTag.value = res.batchTag || ''
      createdAccounts.value = res.createdAccounts
      copiedCreds.value = false
      showCreatedModal.value = true
    },
  )

const authLabel = computed(
  () => authOptions.find((o) => o.value === formValue.auth)?.label || formValue.auth,
)

const accessModeLabel = computed(() => {
  if (isTeamContest.value) return '私有白名单'
  return accessModeCards.find((c) => c.value === formValue.accessMode)?.title || formValue.accessMode
})

const ipRuleCount = computed(
  () =>
    (formValue.ipWhitelistText || '')
      .split(/[\s,，]+/)
      .map((s) => s.trim())
      .filter(Boolean).length,
)

const durationLabel = computed(() => {
  if (!formValue.timeRange) return ''
  const [start, end] = formValue.timeRange
  const diffMin = Math.floor((end - start) / 60000)
  if (diffMin <= 0) return '结束时间须晚于开始时间'
  const h = Math.floor(diffMin / 60)
  const m = diffMin % 60
  return `时长：${h > 0 ? `${h} 小时 ` : ''}${m} 分钟`
})

const missingChecks = computed(() => {
  const list: string[] = []
  if (!formValue.title.trim()) list.push('比赛名称')
  if (!formValue.timeRange) list.push('比赛时间')
  if (isExternal.value) {
    if (!/^https?:\/\//i.test(formValue.link.trim())) list.push('校外比赛链接')
    return list
  }
  if (!formValue.problems.length) list.push('至少 1 道题目')
  if (!isTeamContest.value && formValue.accessMode === 'password' && !formValue.locked && !formValue.key.trim()) {
    list.push('报名口令')
  }
  if ((isTeamContest.value || formValue.accessMode === 'private') && formValue.status && !formValue.accountList.length) {
    list.push(isTeamContest.value ? '队伍账号' : '白名单账号')
  }
  if (formValue.ipRestricted && !ipRuleCount.value) list.push('IP 规则')
  return list
})

onMounted(async () => {
  window.addEventListener('beforeunload', handleBeforeUnload)
  void loadClientIp()
  if (props.isEdit && props.contestId) {
    const ok = await loadData(props.contestId)
    if (ok) {
      autoBefore = formValue.autoSimilarityCheck
      savedEnd.value = formValue.timeRange?.[1] || 0
      if (formValue.teamMode === 'team') {
        formValue.accessMode = 'private'
      }
      await nextTick()
      editBaseline.value = snapshotForm()
    }
  } else {
    try {
      const saved = localStorage.getItem(DRAFT_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed && typeof parsed === 'object') {
          Object.assign(formValue, parsed)
          if (formValue.teamMode === 'team') {
            formValue.accessMode = 'private'
          }
          restoredDraft.value = true
        }
      }
    } catch {
      localStorage.removeItem(DRAFT_KEY)
    }
    await nextTick()
    readyForDraftWatch = true
  }
})

onBeforeUnmount(() => {
  if (!props.isEdit && !skipDraftFlush && draftTimer) {
    clearTimeout(draftTimer)
    draftTimer = 0
    saveLocalDraftNow()
  } else {
    clearTimeout(draftTimer)
  }
  window.removeEventListener('beforeunload', handleBeforeUnload)
})
</script>

<style scoped lang="less">
.contest-form-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.top-action-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 18px;
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-md);

  .bar-left,
  .bar-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .page-title {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: var(--oj-text-primary);
  }
}

.draft-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-color-primary-soft);
  border: 1px solid var(--oj-border-color);
  font-size: 12.5px;
  color: var(--oj-text-secondary);
}

.form-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 268px;
  gap: 16px;
  align-items: start;

  @media (max-width: 1120px) {
    grid-template-columns: 1fr;
  }
}

.main-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.section-card {
  border-radius: var(--oj-radius-md);
}

.card-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--oj-text-primary);

  .step-num {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--oj-color-primary-soft);
    color: var(--oj-color-primary);
    font-size: 12px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;

  @media (max-width: 720px) {
    grid-template-columns: 1fr;
  }
}

.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;

  @media (max-width: 860px) {
    grid-template-columns: 1fr;
  }
}

.grid-time {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;

  @media (max-width: 720px) {
    grid-template-columns: 1fr;
  }
}

.duration-hint,
.field-hint {
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.inline-switch-field {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  min-height: 28px;
}

.access-mode-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 680px) {
    grid-template-columns: 1fr;
  }
}

.access-card {
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-card);
  padding: 11px 14px;
  text-align: left;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease;

  &:hover {
    border-color: var(--oj-color-primary);
  }

  &.active {
    border-color: var(--oj-color-primary);
    background: var(--oj-color-primary-soft);

    .access-title {
      color: var(--oj-color-primary);
    }
  }

  .access-title {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--oj-text-primary);
    margin-bottom: 2px;
  }

  .access-desc {
    font-size: 12px;
    color: var(--oj-text-secondary);
  }
}

.team-mode-note {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 14px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-color-primary-soft);
  border: 1px solid var(--oj-border-color);

  .note-title {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--oj-color-primary);
  }

  .note-desc {
    font-size: 12px;
    color: var(--oj-text-secondary);
  }
}

.conditional-panel {
  margin-top: 14px;
}

.mode-config-box {
  padding: 14px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-subtle);
  border: 1px solid var(--oj-border-subtle);
}

.ip-section {
  display: flex;
  flex-direction: column;
  gap: 10px;

  .ip-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  .ip-title-group {
    display: inline-flex;
    align-items: center;
    gap: 8px;

    .ip-title {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--oj-text-primary);
    }
  }

  .current-ip {
    font-size: 12px;
    color: var(--oj-text-tertiary);
  }
}

.bottom-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 4px 0 12px;
}

.preview-column {
  position: sticky;
  top: 68px;

  @media (max-width: 1120px) {
    position: static;
  }
}

.preview-card {
  border-radius: var(--oj-radius-md);
}

.preview-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.preview-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;

  .k {
    color: var(--oj-text-tertiary);
    flex-shrink: 0;
  }

  .v {
    color: var(--oj-text-primary);
    text-align: right;
    font-weight: 500;

    &.highlight {
      color: var(--oj-color-primary);
      font-weight: 600;
    }
  }
}

.checklist-box {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-color-warning-soft);
  font-size: 12px;
  color: var(--oj-color-warning);

  .checklist-title {
    font-weight: 600;
    margin-bottom: 4px;
  }

  ul {
    margin: 0;
    padding-left: 16px;
  }
}

.created-modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;

  .footer-left,
  .footer-right {
    display: flex;
    gap: 8px;
  }
}
</style>
