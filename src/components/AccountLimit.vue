<template>
  <div class="account-limit-container">
    <div class="toolbar-row">
      <n-input-group v-if="!isTeamMode" class="add-input-group">
        <n-input
          v-model:value="inputValue"
          size="small"
          placeholder="输入站内个人账号或 UID，回车添加"
          clearable
          @keyup.enter="handleAdd"
        />
        <n-button type="primary" size="small" :loading="loading" @click="handleAdd">
          添加
        </n-button>
      </n-input-group>

      <div class="tool-actions">
        <n-button v-if="!isTeamMode" size="small" secondary @click="openImportSiteModal">
          批量导入站内账号
        </n-button>
        <n-button v-if="isTeamMode" size="small" type="primary" @click="openCreateContestAccount">
          新建队伍账号
        </n-button>
        <n-button
          v-if="showBatchGenerate"
          size="small"
          secondary
          type="primary"
          @click="showGenerateModal = true"
        >
          {{ isTeamMode ? '批量生成队伍账号' : '批量生成比赛账号' }}
        </n-button>
      </div>
    </div>

    <div class="summary-bar">
      <div class="summary-text oj-tabular">
        <template v-if="isTeamMode">
          共 <strong>{{ accountList.length }}</strong> 个本场专属队伍账号
          <span v-if="pendingCount > 0" class="summary-sub">
            （含 {{ pendingCount }} 个待创建，保存比赛时一并生成）
          </span>
        </template>
        <template v-else>
          共 <strong>{{ accountList.length }}</strong> 个白名单个人账号
          <span v-if="scopedCount > 0 || pendingCount > 0" class="summary-sub">
            （站内 {{ accountList.length - scopedCount - pendingCount }}<template v-if="scopedCount > 0"> · 比赛专用 {{ scopedCount }}</template><template v-if="pendingCount > 0"> · 待创建 {{ pendingCount }}</template>）
          </span>
        </template>
      </div>
      <n-popconfirm v-if="accountList.length > 0 && scopedCount === 0" @positive-click="handleClear">
        <template #trigger>
          <n-button text size="tiny" type="error">清空全部</n-button>
        </template>
        确定清空当前列表中的所有 {{ accountList.length }} 个账号吗？
      </n-popconfirm>
    </div>

    <n-data-table
      :columns="columns"
      :data="accountList"
      :pagination="{ pageSize: 8 }"
      :max-height="320"
      size="small"
      :bordered="true"
      class="account-table"
    >
      <template #empty>
        <n-empty
          size="small"
          :description="
            isTeamMode
              ? '暂无队伍账号，点击上方新建或批量生成（支持 Excel 导入）'
              : '暂未添加白名单账号，支持单个添加、批量导入站内账号或批量生成'
          "
        />
      </template>
    </n-data-table>

    <!-- 批量导入站内个人账号模态框 -->
    <n-modal
      v-model:show="showImportSiteModal"
      preset="card"
      title="批量导入站内账号"
      :bordered="false"
      style="width: 500px; max-width: calc(100vw - 32px)"
    >
      <n-tabs v-model:value="importSiteTab" type="line" size="small">
        <n-tab-pane name="paste" tab="文本粘贴">
          <n-input
            v-model:value="pasteText"
            type="textarea"
            :rows="7"
            placeholder="每行或空格、逗号分隔多个站内个人账号/UID"
          />
        </n-tab-pane>
        <n-tab-pane name="excel" tab="Excel 导入">
          <div class="excel-import-box">
            <div class="excel-top">
              <span class="excel-hint">单列填站内个人账号用户名或 UID</span>
              <n-button size="small" secondary type="primary" :loading="downloadingTpl" @click="downloadSiteTemplate">
                <template #icon><n-icon><DownloadOutline /></n-icon></template>
                下载 Excel 模板
              </n-button>
            </div>
            <n-upload
              :max="1"
              accept=".xlsx"
              :default-upload="false"
              :file-list="siteExcelFiles"
              @update:file-list="handleSiteExcelChange"
            >
              <n-button size="small">选择 .xlsx 文件</n-button>
            </n-upload>
          </div>
        </n-tab-pane>
      </n-tabs>
      <template #footer>
        <div class="modal-footer">
          <n-button size="small" @click="showImportSiteModal = false">取消</n-button>
          <n-button
            type="primary"
            size="small"
            :loading="resolving"
            :disabled="importSiteTab === 'excel' && !siteExcelFile"
            @click="importSiteTab === 'paste' ? handleResolvePaste() : handleResolveExcel()"
          >
            解析并添加
          </n-button>
        </div>
      </template>
    </n-modal>

    <!-- 新建 / 编辑比赛专用账号模态框 -->
    <n-modal
      v-model:show="showAccountModal"
      preset="card"
      :title="accountModalTitle"
      :bordered="false"
      style="width: min(480px, 94vw)"
    >
      <n-form :model="acctForm" label-placement="top" size="small">
        <n-form-item v-if="acctForm.uid && !acctForm.editingPending" :label="isTeamMode ? '队伍账号（User ID）' : '登录账号（User ID）'">
          <n-input v-model:value="acctForm.username" disabled />
        </n-form-item>
        <div v-else class="auto-id-hint">
          登录账号（User ID）将由系统自动随机生成（如
          <span class="oj-mono">{{ isTeamMode ? 'ct' : 'cp' }}{比赛ID}_随机码</span>
          ），保证全站唯一；此处只需填写本场内唯一的显示名称。
        </div>
        <n-form-item :label="isTeamMode ? '队伍名称' : '显示名称'" required>
          <n-input v-model:value="acctForm.name" :placeholder="isTeamMode ? '请输入队伍名称（本场唯一）' : '请输入显示名称（本场唯一）'" />
        </n-form-item>
        <n-form-item :label="acctForm.uid && !acctForm.editingPending ? '重置密码（留空不改）' : '初始密码（留空保存时随机生成）'">
          <n-input
            v-model:value="acctForm.password"
            type="password"
            show-password-on="click"
            placeholder="至少 8 位"
          />
        </n-form-item>
        <n-form-item v-if="acctForm.uid && !acctForm.editingPending" label="状态">
          <n-radio-group v-model:value="acctForm.state">
            <n-radio-button value="active">正常</n-radio-button>
            <n-radio-button value="disabled">停用</n-radio-button>
          </n-radio-group>
        </n-form-item>
        <n-form-item v-if="isTeamMode" label="绑定成员（可选，每行一个站内个人账号或 UID）">
          <n-input
            v-model:value="acctForm.membersText"
            type="textarea"
            :rows="3"
            placeholder="可留空；如需在榜单展示选手成员，每行填写一个"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button size="small" @click="showAccountModal = false">取消</n-button>
          <n-button type="primary" size="small" :loading="savingAcct" @click="submitContestAccount">
            保存
          </n-button>
        </div>
      </template>
    </n-modal>

    <BatchAccountGenerateModal
      v-if="showBatchGenerate"
      v-model:show="showGenerateModal"
      :contest-id="contestId"
      :account-type="accountMode"
      :batch-label="contestLabel"
      @generated="handleGenerated"
      @stage="handleStaged"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, h, reactive, ref } from 'vue'
import { DownloadOutline } from '@vicons/ionicons5'
import {
  NButton,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputGroup,
  NModal,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NUpload,
  type DataTableColumns,
  type UploadFileInfo,
} from 'naive-ui'
import { api, downloadBlob, message } from '@/utils/api'
import { dialog } from '@/utils/discreteApi'
import type { TeamMemberBrief } from '@/utils/dto'
import BatchAccountGenerateModal, {
  type GeneratedAccountRow,
  type PendingContestAccountRow,
} from '@/components/BatchAccountGenerateModal.vue'

export interface WhitelistAccount {
  uid: number | string
  username: string
  name?: string
  accountType?: 'personal' | 'team'
  type?: 'Personal' | 'Team'
  contestId?: number
  state?: string
  contestBatch?: string
  teamMembers?: TeamMemberBrief[]
  pending?: boolean
  password?: string
  members?: string[]
  ips?: string[]
  resetRequired?: boolean
}

const props = withDefaults(
  defineProps<{
    accountList: WhitelistAccount[]
    loading?: boolean
    showBatchGenerate?: boolean
    accountMode?: 'personal' | 'team'
    contestId?: number
    contestLabel?: string
  }>(),
  {
    loading: false,
    showBatchGenerate: false,
    accountMode: 'personal',
    contestId: 0,
    contestLabel: '',
  },
)

const emit = defineEmits<{
  (e: 'add', value: string): void
  (e: 'add-many', accounts: WhitelistAccount[]): void
  (e: 'update-account', account: WhitelistAccount): void
  (e: 'remove', index: number): void
  (e: 'clear'): void
}>()

const isTeamMode = computed(() => props.accountMode === 'team')
const isCreateMode = computed(() => props.contestId <= 0)
const scopedCount = computed(
  () => props.accountList.filter((a) => !a.pending && (a.contestId || 0) > 0).length,
)
const pendingCount = computed(() => props.accountList.filter((a) => a.pending).length)

const inputValue = ref('')
const showImportSiteModal = ref(false)
const importSiteTab = ref<'paste' | 'excel'>('paste')
const pasteText = ref('')
const resolving = ref(false)
const downloadingTpl = ref(false)
const siteExcelFiles = ref<UploadFileInfo[]>([])
const siteExcelFile = ref<File | null>(null)
const showGenerateModal = ref(false)

const showAccountModal = ref(false)
const savingAcct = ref(false)
const acctForm = reactive({
  uid: '' as string | number,
  editingPending: false,
  originalUsername: '',
  username: '',
  name: '',
  password: '',
  state: 'active' as 'active' | 'disabled',
  membersText: '',
  ips: [] as string[],
  resetRequired: false,
})

const accountModalTitle = computed(() => {
  if (acctForm.uid) return isTeamMode.value ? '编辑队伍账号' : '编辑比赛专用账号'
  return isTeamMode.value ? '新建队伍账号' : '新建比赛专用账号'
})

function openCreateContestAccount() {
  acctForm.uid = ''
  acctForm.editingPending = false
  acctForm.originalUsername = ''
  acctForm.username = ''
  acctForm.name = ''
  acctForm.password = ''
  acctForm.state = 'active'
  acctForm.membersText = ''
  acctForm.ips = []
  acctForm.resetRequired = false
  showAccountModal.value = true
}

function openEditContestAccount(row: WhitelistAccount) {
  acctForm.uid = row.uid
  acctForm.editingPending = Boolean(row.pending)
  acctForm.originalUsername = row.username
  acctForm.username = row.username
  acctForm.name = row.name || row.username
  acctForm.password = row.pending ? row.password || '' : ''
  acctForm.state = row.state === 'disabled' ? 'disabled' : 'active'
  acctForm.membersText = (row.teamMembers?.length ? row.teamMembers.map((m) => m.username) : row.members || []).join('\n')
  acctForm.ips = row.ips || []
  acctForm.resetRequired = Boolean(row.resetRequired)
  showAccountModal.value = true
}

const handleAdd = () => {
  const val = inputValue.value.trim()
  if (!val) return
  emit('add', val)
  inputValue.value = ''
}

const openImportSiteModal = () => {
  pasteText.value = ''
  siteExcelFiles.value = []
  siteExcelFile.value = null
  importSiteTab.value = 'paste'
  showImportSiteModal.value = true
}

const handleClear = () => {
  emit('clear')
}

function handleSiteExcelChange(fileList: UploadFileInfo[]) {
  siteExcelFiles.value = fileList
  siteExcelFile.value = (fileList[0]?.file as File) || null
}

async function downloadSiteTemplate() {
  downloadingTpl.value = true
  try {
    const response = await fetch('/api/admin/contest-accounts/template/site-whitelist')
    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: '下载失败' }))
      throw Error(err.error || '下载失败')
    }
    const blob = await response.blob()
    downloadBlob('site-whitelist-template.xlsx', blob)
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    downloadingTpl.value = false
  }
}

function notifyResolveResult(res: {
  found: WhitelistAccount[]
  missing: string[]
  skipped?: string[]
}) {
  if (res.found.length) {
    emit('add-many', res.found)
  }
  const warnings: string[] = []
  if (res.missing?.length) {
    warnings.push(`未找到：${res.missing.slice(0, 5).join('、')}${res.missing.length > 5 ? ` 等 ${res.missing.length} 个` : ''}`)
  }
  if (res.skipped?.length) {
    warnings.push(`类型/归属不符已跳过：${res.skipped.slice(0, 5).join('、')}${res.skipped.length > 5 ? ` 等 ${res.skipped.length} 个` : ''}`)
  }
  if (warnings.length) {
    message.warning(`已添加 ${res.found.length} 个；${warnings.join('；')}`)
  } else {
    message.success(`已解析并添加 ${res.found.length} 个站内个人账号`)
  }
}

const handleResolvePaste = async () => {
  const tokens = pasteText.value
    .split(/[\s,，;；]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (!tokens.length) return message.warning('请先粘贴至少一个用户名或 UID')
  resolving.value = true
  try {
    const res = await api<{ found: WhitelistAccount[]; missing: string[]; skipped?: string[] }>(
      '/admin/activities/accounts/resolve',
      { usernames: tokens, accountType: props.accountMode, contestId: props.contestId || 0 },
    )
    notifyResolveResult(res)
    showImportSiteModal.value = false
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    resolving.value = false
  }
}

const handleResolveExcel = async () => {
  if (!siteExcelFile.value) return message.warning('请先选择 .xlsx 文件')
  resolving.value = true
  try {
    const qs = props.contestId > 0 ? `?contestId=${props.contestId}` : ''
    const res = await api<{ found: WhitelistAccount[]; missing: string[]; skipped?: string[] }>(
      '/admin/activities/accounts/resolve-excel' + qs,
      siteExcelFile.value as Blob,
      'POST',
    )
    notifyResolveResult(res)
    showImportSiteModal.value = false
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    resolving.value = false
  }
}

function handleStaged(rows: PendingContestAccountRow[]) {
  const existingNames = new Set(
    props.accountList.map((a) => (a.name || a.username || '').trim().toLowerCase()).filter(Boolean),
  )
  const fresh: WhitelistAccount[] = []
  let skipped = 0
  for (const r of rows) {
    const nameKey = r.name.trim().toLowerCase()
    if (existingNames.has(nameKey)) {
      skipped++
      continue
    }
    existingNames.add(nameKey)
    fresh.push({
      uid: `pending:${++pendingSeq}:${Date.now()}`,
      username: r.username || '',
      name: r.name,
      password: r.password,
      accountType: r.accountType,
      type: r.type,
      members: r.members,
      teamMembers: r.teamMembers || [],
      ips: r.ips || [],
      resetRequired: r.resetRequired,
      contestBatch: r.batchTag,
      pending: true,
      state: 'active',
    })
  }
  if (fresh.length) emit('add-many', fresh)
  if (skipped > 0) {
    message.warning(`已跳过 ${skipped} 个列表中显示名称重复的账号`)
  }
}

let pendingSeq = 0

async function submitContestAccount() {
  if (!acctForm.name.trim()) return message.warning('请填写显示名称')
  if (acctForm.password && acctForm.password.length < 8) {
    return message.warning('密码至少 8 位')
  }
  const members = isTeamMode.value
    ? acctForm.membersText
        .split(/[\s,，、;；]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : []

  // Create mode or editing an existing pending row -> stage in frontend after server preview validation
  if (isCreateMode.value || acctForm.editingPending) {
    const nameTrim = acctForm.name.trim()
    const dup = props.accountList.some(
      (a) =>
        (a.name || '').trim().toLowerCase() === nameTrim.toLowerCase() &&
        String(a.uid) !== String(acctForm.uid),
    )
    if (dup) return message.warning('该显示名称已在待创建列表中')
    savingAcct.value = true
    try {
      const res = await api<{ accounts: PendingContestAccountRow[] }>(
        '/admin/contest-accounts/preview-validate',
        {
          contestId: props.contestId || 0,
          accountType: props.accountMode,
          accounts: [
            {
              name: nameTrim,
              password: acctForm.password || '',
              members,
              ips: acctForm.ips,
              resetRequired: isTeamMode.value ? false : acctForm.resetRequired,
            },
          ],
        },
      )
      const valid = res.accounts[0]
      if (acctForm.editingPending && acctForm.uid) {
        emit('update-account', {
          uid: acctForm.uid,
          username: '',
          name: valid.name,
          password: valid.password,
          accountType: valid.accountType,
          type: valid.type,
          members: valid.members,
          teamMembers: valid.teamMembers || [],
          ips: valid.ips || [],
          resetRequired: valid.resetRequired,
          pending: true,
          state: 'active',
        })
        message.success('已更新待创建账号')
      } else {
        handleStaged([valid])
        message.success('已加入待创建列表，保存比赛时自动生成登录账号')
      }
      showAccountModal.value = false
    } catch (e) {
      message.error((e as Error).message)
    } finally {
      savingAcct.value = false
    }
    return
  }

  savingAcct.value = true
  try {
    if (acctForm.uid) {
      const res = await api<{ teamMembers?: TeamMemberBrief[] }>(
        `/admin/contests/${props.contestId}/accounts/${acctForm.uid}`,
        {
          name: acctForm.name.trim(),
          state: acctForm.state,
          password: acctForm.password || '',
          ...(isTeamMode.value ? { members } : {}),
        },
        'PUT',
      )
      emit('update-account', {
        uid: acctForm.uid,
        username: acctForm.username,
        name: acctForm.name.trim(),
        state: acctForm.state,
        accountType: props.accountMode,
        contestId: props.contestId,
        teamMembers: res.teamMembers || [],
      })
      message.success('已保存')
    } else {
      const res = await api<WhitelistAccount & { initialPassword?: string }>(
        `/admin/contests/${props.contestId}/accounts`,
        {
          name: acctForm.name.trim(),
          password: acctForm.password || '',
          ...(isTeamMode.value ? { members } : {}),
        },
      )
      emit('add-many', [
        {
          uid: res.uid,
          username: res.username,
          name: res.name,
          accountType: res.accountType || props.accountMode,
          type: res.type || (isTeamMode.value ? 'Team' : 'Personal'),
          contestId: props.contestId,
          state: res.state || 'active',
          contestBatch: res.contestBatch || '',
          teamMembers: res.teamMembers || [],
        },
      ])
      dialog.info({
        title: '账号已创建（请记录自动生成的登录账号）',
        content: res.initialPassword
          ? `登录账号：${res.username}\n显示名称：${res.name}\n初始密码：${res.initialPassword}`
          : `登录账号：${res.username}\n显示名称：${res.name}\n密码：使用所填密码`,
      })
    }
    showAccountModal.value = false
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    savingAcct.value = false
  }
}

async function deleteScopedAccount(row: WhitelistAccount) {
  try {
    await api(`/admin/contests/${props.contestId}/accounts/${row.uid}`, undefined, 'DELETE')
    const realIdx = props.accountList.findIndex((item) => String(item.uid) === String(row.uid))
    if (realIdx >= 0) emit('remove', realIdx)
    message.success('已删除比赛专用账号')
  } catch (e) {
    message.error((e as Error).message)
  }
}

const handleGenerated = (accounts: GeneratedAccountRow[]) => {
  emit(
    'add-many',
    accounts.map((a) => ({
      uid: a.uid,
      username: a.username,
      name: a.name,
      accountType: a.accountType,
      type: a.type,
      contestId: props.contestId,
      state: a.state || 'active',
      contestBatch: a.contestBatch || '',
      teamMembers: a.teamMembers || [],
    })),
  )
}

const columns = computed<DataTableColumns<WhitelistAccount>>(() => {
  const cols: DataTableColumns<WhitelistAccount> = [
    {
      title: '登录账号',
      key: 'username',
      width: 148,
      ellipsis: { tooltip: true },
      render: (row) =>
        row.pending
          ? h('span', { style: 'color: var(--oj-text-tertiary); font-size: 12px' }, '保存后自动生成')
          : h('span', { class: 'oj-mono' }, row.username),
    },
    {
      title: isTeamMode.value ? '队伍名称' : '显示名称',
      key: 'name',
      minWidth: 120,
      ellipsis: { tooltip: true },
      render: (row) => row.name || row.username,
    },
  ]

  if (isTeamMode.value) {
    cols.push({
      title: '绑定成员',
      key: 'teamMembers',
      minWidth: 170,
      render: (row) =>
        row.teamMembers?.length
          ? h(
              NSpace,
              { size: 4 },
              {
                default: () =>
                  row.teamMembers!.map((m) =>
                    h(NTag, { size: 'small', bordered: false }, { default: () => `${m.name} (${m.username})` }),
                  ),
              },
            )
          : h('span', { style: 'color: var(--oj-text-tertiary); font-size: 12px' }, '未绑定'),
    })
  } else {
    cols.push({
      title: '来源',
      key: 'contestId',
      width: 96,
      render: (row) => {
        if (row.pending) {
          return h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => '待创建' })
        }
        return (row.contestId || 0) > 0
          ? h(NTag, { size: 'small', type: 'warning', bordered: false }, { default: () => '个人比赛' })
          : h(NTag, { size: 'small', bordered: false }, { default: () => '站内账号' })
      },
    })
  }

  cols.push({
    title: '状态',
    key: 'state',
    width: 78,
    render: (row) => {
      if (row.pending) {
        return h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => '待创建' })
      }
      return h(
        NTag,
        { size: 'small', type: row.state === 'disabled' ? 'error' : 'success', bordered: false },
        { default: () => (row.state === 'disabled' ? '停用' : '正常') },
      )
    },
  })

  cols.push({
    title: '操作',
    key: 'actions',
    width: 118,
    align: 'center',
    render(row) {
      if (row.pending) {
        return h(
          NSpace,
          { size: 6, justify: 'center' },
          {
            default: () => [
              h(
                NButton,
                { size: 'tiny', text: true, type: 'primary', onClick: () => openEditContestAccount(row) },
                { default: () => '编辑' },
              ),
              h(
                NButton,
                {
                  size: 'tiny',
                  text: true,
                  type: 'error',
                  onClick: () => {
                    const realIdx = props.accountList.findIndex(
                      (item) => String(item.uid) === String(row.uid),
                    )
                    if (realIdx >= 0) emit('remove', realIdx)
                  },
                },
                { default: () => '移除' },
              ),
            ],
          },
        )
      }
      const isScoped = (row.contestId || 0) > 0 && props.contestId > 0 && Number(row.contestId) === props.contestId
      if (isScoped) {
        return h(
          NSpace,
          { size: 6, justify: 'center' },
          {
            default: () => [
              h(
                NButton,
                { size: 'tiny', text: true, type: 'primary', onClick: () => openEditContestAccount(row) },
                { default: () => '编辑' },
              ),
              h(
                NPopconfirm,
                { onPositiveClick: () => deleteScopedAccount(row) },
                {
                  trigger: () => h(NButton, { size: 'tiny', text: true, type: 'error' }, { default: () => '删除' }),
                  default: () => '确定永久删除该比赛专用账号吗？（若已有提交请改为停用）',
                },
              ),
            ],
          },
        )
      }
      return h(
        NButton,
        {
          size: 'tiny',
          text: true,
          type: 'error',
          onClick: () => {
            const realIdx = props.accountList.findIndex(
              (item) => String(item.uid) === String(row.uid),
            )
            if (realIdx >= 0) emit('remove', realIdx)
          },
        },
        { default: () => '移除' },
      )
    },
  })

  return cols
})
</script>

<style scoped lang="less">
.account-limit-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.toolbar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;

  .add-input-group {
    flex: 1 1 240px;
    max-width: 360px;
  }

  .tool-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
}

.summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--oj-text-secondary);
  padding: 6px 10px;
  background: var(--oj-bg-muted);
  border-radius: var(--oj-radius-sm);

  .summary-sub {
    color: var(--oj-text-tertiary);
    margin-left: 4px;
  }
}

.excel-import-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-subtle);
  border: 1px solid var(--oj-border-subtle);

  .excel-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  .excel-hint {
    font-size: 12.5px;
    color: var(--oj-text-secondary);
  }
}

.auto-id-hint {
  margin-bottom: 12px;
  padding: 8px 10px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-muted);
  font-size: 12px;
  color: var(--oj-text-secondary);
  line-height: 1.5;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
