<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="modalTitle"
    :bordered="false"
    :mask-closable="step !== 'result'"
    style="width: 680px; max-width: calc(100vw - 32px)"
  >
    <template v-if="step === 'form'">
      <n-radio-group v-model:value="importMode" size="small" style="margin-bottom: 14px">
        <n-radio-button value="rule">按规则自动生成</n-radio-button>
        <n-radio-button value="excel">Excel 批量导入</n-radio-button>
      </n-radio-group>

      <template v-if="importMode === 'rule'">
        <n-alert type="info" :bordered="false" style="margin-bottom: 12px">
          登录账号（User ID）将由系统按比赛自动随机生成并保证全站唯一（如
          <span class="oj-mono">{{ isTeam ? 'ct' : 'cp' }}{比赛ID}_随机码</span>
          ），此处仅配置显示名称（本场内唯一）。
        </n-alert>

        <n-form label-placement="top" size="small">
          <n-form-item label="显示名称方式">
            <n-radio-group v-model:value="nameMode" size="small">
              <n-radio-button value="auto">按前缀自动编号</n-radio-button>
              <n-radio-button value="custom">粘贴自定义名称（每行一个）</n-radio-button>
            </n-radio-group>
          </n-form-item>

          <template v-if="nameMode === 'auto'">
            <div class="form-row-2">
              <n-form-item label="名称前缀" required>
                <n-input
                  v-model:value="form.namePrefix"
                  :placeholder="isTeam ? '例如 参赛队伍 ' : '例如 选手 '"
                />
              </n-form-item>
              <n-form-item label="生成数量（1–500）" required>
                <n-input-number v-model:value="form.count" :min="1" :max="500" style="width: 100%" />
              </n-form-item>
            </div>
            <div class="form-row-2">
              <n-form-item label="起始编号">
                <n-input-number v-model:value="form.startNumber" :min="0" :max="999999" style="width: 100%" />
              </n-form-item>
              <n-form-item label="编号位数">
                <n-input-number v-model:value="form.digits" :min="1" :max="6" style="width: 100%" />
              </n-form-item>
            </div>
          </template>
          <n-form-item v-else label="自定义显示名称列表（每行一个，本场内不可重复，数量自动匹配行数）" required>
            <n-input
              v-model:value="customNamesText"
              type="textarea"
              :rows="4"
              placeholder="例如：&#10;星火队&#10;零号节点&#10;蓝桥先锋"
            />
          </n-form-item>

          <div class="preview-strip">
            预览：{{ previewText }}
          </div>

          <div class="form-row-2" style="margin-top: 12px">
            <n-form-item label="初始密码策略">
              <n-radio-group v-model:value="form.passwordMode" size="small">
                <n-radio-button value="random">随机易读密码</n-radio-button>
                <n-radio-button value="fixed">统一初始密码</n-radio-button>
              </n-radio-group>
            </n-form-item>
            <n-form-item label="批次标识（可选）">
              <n-input v-model:value="form.batchTag" placeholder="留空自动生成" />
            </n-form-item>
          </div>

          <n-form-item v-if="form.passwordMode === 'fixed'" label="统一初始密码（至少 8 位）" required>
            <n-input
              v-model:value="form.fixedPassword"
              type="password"
              show-password-on="click"
              placeholder="请输入 8–128 位初始密码"
            />
          </n-form-item>

          <div class="switch-row">
            <div v-if="!isTeam" class="switch-item">
              <n-switch v-model:value="form.resetRequired" size="small" />
              <span>首次登录强制改密</span>
            </div>
            <div class="switch-item">
              <n-switch v-model:value="form.ipRestricted" size="small" />
              <span>限制登录 IP 范围</span>
            </div>
          </div>

          <n-form-item
            v-if="form.ipRestricted"
            label="允许登录的 IP / CIDR / IPv4 区间（每行一条）"
            required
            style="margin-top: 10px"
          >
            <n-input
              v-model:value="ipText"
              type="textarea"
              :rows="3"
              placeholder="192.168.10.1-192.168.10.120&#10;10.10.0.0/16"
            />
          </n-form-item>
        </n-form>
      </template>

      <template v-else>
        <div class="excel-panel">
          <div class="excel-top">
            <span class="excel-hint">
              {{
                isTeam
                  ? '列：name（必填、本场内唯一）、password（留空随机）、members（选填，站内选手账号逗号分隔）、ips（选填）；登录账号自动随机生成'
                  : '列：name（必填、本场内唯一）、password（留空随机）、ips（选填）；登录账号自动随机生成'
              }}
            </span>
            <n-button size="small" secondary type="primary" :loading="downloading" @click="handleDownloadTemplate">
              <template #icon><n-icon><DownloadOutline /></n-icon></template>
              下载{{ isTeam ? '团队' : '个人' }}账号模板
            </n-button>
          </div>

          <n-upload
            :max="1"
            accept=".xlsx"
            :default-upload="false"
            :file-list="excelFileList"
            @update:file-list="handleExcelFileChange"
          >
            <n-button size="small">选择 .xlsx 文件</n-button>
          </n-upload>
        </div>
      </template>
    </template>

    <template v-else>
      <n-alert type="warning" :bordered="false" style="margin-bottom: 14px">
        已生成 <strong>{{ resultAccounts.length }}</strong> 个{{ isTeam ? '团队' : '个人' }}账号（批次：<span class="oj-mono">{{ resultBatchTag }}</span>），初始密码仅本次展示。
      </n-alert>

      <n-data-table
        :columns="resultColumns"
        :data="resultAccounts"
        :max-height="300"
        size="small"
        :bordered="true"
        :single-line="false"
      />
    </template>

    <template #footer>
      <div class="modal-footer">
        <template v-if="step === 'form'">
          <n-button size="small" @click="visible = false">取消</n-button>
          <n-button
            type="primary"
            size="small"
            :loading="busy"
            :disabled="importMode === 'excel' && !excelFile"
            @click="importMode === 'rule' ? handleGenerate() : handleImportExcel()"
          >
            {{ primaryActionText }}
          </n-button>
        </template>
        <template v-else>
          <n-button size="small" secondary :loading="exporting" @click="handleCopyText">
            {{ copied ? '已复制文本' : '复制表格文本' }}
          </n-button>
          <n-button size="small" secondary type="primary" :loading="exporting" @click="handleExportXlsx">
            下载 Excel 分发单
          </n-button>
          <n-button type="primary" size="small" @click="visible = false">完成</n-button>
        </template>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { DownloadOutline } from '@vicons/ionicons5'
import { type DataTableColumns, type UploadFileInfo } from 'naive-ui'
import { api, downloadBlob, message, useAction } from '@/utils/api'
import { copyToClipboard } from '@/utils/clipboard'
import type { TeamMemberBrief } from '@/utils/dto'

export interface GeneratedAccountRow {
  uid: number
  username: string
  name: string
  password: string
  accountType: 'personal' | 'team'
  type: 'Personal' | 'Team'
  contestId?: number
  state?: string
  contestBatch?: string
  teamMembers?: TeamMemberBrief[]
}

export interface PendingContestAccountRow {
  username?: string
  name: string
  password: string
  accountType: 'personal' | 'team'
  type: 'Personal' | 'Team'
  members: string[]
  teamMembers: TeamMemberBrief[]
  ips: string[]
  resetRequired: boolean
  batchTag: string
}

const props = withDefaults(
  defineProps<{
    show: boolean
    contestId?: number
    accountType?: 'personal' | 'team'
    batchLabel?: string
  }>(),
  {
    contestId: 0,
    accountType: 'personal',
    batchLabel: '',
  },
)

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'generated', accounts: GeneratedAccountRow[], batchTag: string): void
  (e: 'stage', accounts: PendingContestAccountRow[]): void
}>()

const visible = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v),
})

const isTeam = computed(() => props.accountType === 'team')
const isStageMode = computed(() => (props.contestId || 0) <= 0)
const modalTitle = computed(() => {
  if (step.value === 'result') return `批量${isTeam.value ? '团队' : '个人'}账号生成完成`
  return `批量生成${isTeam.value ? '团队' : '个人'}比赛账号`
})
const primaryActionText = computed(() => {
  if (isStageMode.value) {
    return importMode.value === 'excel' ? '解析并加入列表' : '添加到待创建列表'
  }
  return importMode.value === 'excel' ? '上传并导入' : '确认生成'
})

const step = ref<'form' | 'result'>('form')
const importMode = ref<'rule' | 'excel'>('rule')
const nameMode = ref<'auto' | 'custom'>('auto')
const customNamesText = ref('')
const ipText = ref('')
const copied = ref(false)
const exporting = ref(false)
const downloading = ref(false)
const excelFileList = ref<UploadFileInfo[]>([])
const excelFile = ref<File | null>(null)
const resultBatchTag = ref('')
const resultAccounts = ref<GeneratedAccountRow[]>([])

const form = reactive({
  startNumber: 1,
  count: 20,
  digits: 3,
  namePrefix: props.accountType === 'team' ? '参赛队伍 ' : '选手 ',
  passwordMode: 'random' as 'random' | 'fixed',
  fixedPassword: '',
  resetRequired: false,
  ipRestricted: false,
  batchTag: '',
})

watch(
  () => props.show,
  (open) => {
    if (open) {
      step.value = 'form'
      copied.value = false
      resultAccounts.value = []
      excelFileList.value = []
      excelFile.value = null
      if (isTeam.value) {
        form.resetRequired = false
        if (form.namePrefix === '选手 ') form.namePrefix = '参赛队伍 '
      } else if (form.namePrefix === '参赛队伍 ') {
        form.namePrefix = '选手 '
      }
    }
  },
)

const customNamesList = computed(() =>
  customNamesText.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean),
)

const effectiveCount = computed(() =>
  nameMode.value === 'custom' ? customNamesList.value.length : form.count || 0,
)

const padNum = (n: number) => String(n).padStart(Math.max(1, form.digits || 3), '0')

const previewText = computed(() => {
  const cnt = effectiveCount.value
  if (cnt <= 0) return '请先填写生成数量或自定义名称'
  if (nameMode.value === 'custom') {
    const first = customNamesList.value[0]
    const last = customNamesList.value[cnt - 1]
    return cnt === 1
      ? `${first}（登录账号自动随机生成）`
      : `${first} ~ ${last}，共 ${cnt} 个（登录账号自动随机生成）`
  }
  const pfx = form.namePrefix.trim()
  if (!pfx) return '请先填写名称前缀'
  const firstName = `${pfx}${padNum(form.startNumber || 0)}`
  const lastName = `${pfx}${padNum((form.startNumber || 0) + cnt - 1)}`
  return cnt === 1
    ? `${firstName}（登录账号自动随机生成）`
    : `${firstName} ~ ${lastName}，共 ${cnt} 个（登录账号自动随机生成）`
})

const resultColumns = computed<DataTableColumns<GeneratedAccountRow>>(() => {
  const cols: DataTableColumns<GeneratedAccountRow> = [
    { title: '登录账号', key: 'username', width: 140 },
    { title: '显示名称', key: 'name', ellipsis: { tooltip: true } },
  ]
  if (isTeam.value) {
    cols.push({
      title: '绑定成员',
      key: 'teamMembers',
      ellipsis: { tooltip: true },
      render: (row) =>
        row.teamMembers?.length
          ? row.teamMembers.map((m) => m.username).join('、')
          : '未绑定',
    })
  }
  cols.push({ title: '初始密码', key: 'password', width: 140 })
  return cols
})

const { busy, run } = useAction()

function handleExcelFileChange(fileList: UploadFileInfo[]) {
  excelFileList.value = fileList
  excelFile.value = (fileList[0]?.file as File) || null
}

async function handleDownloadTemplate() {
  downloading.value = true
  try {
    const kind = isTeam.value ? 'team' : 'personal'
    const response = await fetch(`/api/admin/contest-accounts/template/${kind}`)
    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: '下载失败' }))
      throw Error(err.error || '下载失败')
    }
    const blob = await response.blob()
    downloadBlob(`${kind}-contest-accounts-template.xlsx`, blob)
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    downloading.value = false
  }
}

function handleImportExcel() {
  if (!excelFile.value) return message.warning('请先选择 .xlsx 文件')
  if (isStageMode.value) {
    run(async () => {
      const res = await api<{ accounts: PendingContestAccountRow[] }>(
        `/admin/contest-accounts/parse-excel?accountType=${props.accountType}&contestId=${props.contestId || 0}`,
        excelFile.value as Blob,
        'POST',
      )
      emit('stage', res.accounts)
      visible.value = false
      message.success(`已解析 ${res.accounts.length} 个待创建账号，保存比赛时一并生成`)
    })
    return
  }
  run(async () => {
    const res = await api<{ batchTag: string; accounts: GeneratedAccountRow[] }>(
      `/admin/contests/${props.contestId}/accounts/import-excel`,
      excelFile.value as Blob,
      'POST',
    )
    resultBatchTag.value = res.batchTag
    resultAccounts.value = res.accounts
    step.value = 'result'
    emit('generated', res.accounts, res.batchTag)
    message.success(`成功导入 ${res.accounts.length} 个账号`)
  })
}

function handleGenerate() {
  if (nameMode.value === 'auto' && !form.namePrefix.trim()) {
    return message.warning('请填写显示名称前缀')
  }
  if (effectiveCount.value < 1 || effectiveCount.value > 500) {
    return message.warning('单次生成数量须在 1 到 500 之间')
  }
  if (form.passwordMode === 'fixed' && form.fixedPassword.length < 8) {
    return message.warning('统一初始密码至少 8 位')
  }
  const ips = form.ipRestricted ? ipText.value.split(/[\s,，]+/).filter(Boolean) : []
  if (form.ipRestricted && !ips.length) {
    return message.warning('启用 IP 限制时请填写至少一条 IP 或网段')
  }

  if (isStageMode.value) {
    const expanded = Array.from({ length: effectiveCount.value }, (_, i) => {
      const num = (form.startNumber || 0) + i
      const name =
        nameMode.value === 'custom'
          ? customNamesList.value[i]
          : `${form.namePrefix.trim()}${padNum(num)}`
      return {
        name,
        password: form.passwordMode === 'fixed' ? form.fixedPassword : '',
        members: [],
        ips,
        resetRequired: isTeam.value ? false : form.resetRequired,
        batchTag: form.batchTag.trim(),
      }
    })
    run(async () => {
      const res = await api<{ accounts: PendingContestAccountRow[] }>(
        '/admin/contest-accounts/preview-validate',
        { contestId: props.contestId || 0, accountType: props.accountType, accounts: expanded },
      )
      emit('stage', res.accounts)
      visible.value = false
      message.success(`已加入 ${res.accounts.length} 个待创建账号，保存比赛时一并生成`)
    })
    return
  }

  run(async () => {
    const res = await api<{ batchTag: string; accounts: GeneratedAccountRow[] }>(
      '/admin/users/batch-generate',
      {
        accountType: props.accountType,
        startNumber: form.startNumber || 0,
        count: effectiveCount.value,
        digits: form.digits || 3,
        namePrefix: nameMode.value === 'auto' ? form.namePrefix.trim() : '',
        customNames: nameMode.value === 'custom' ? customNamesList.value : [],
        passwordMode: form.passwordMode,
        fixedPassword: form.passwordMode === 'fixed' ? form.fixedPassword : '',
        resetRequired: isTeam.value ? false : form.resetRequired,
        contestId: props.contestId,
        ipRestricted: form.ipRestricted,
        ips,
        batchTag: form.batchTag.trim(),
      },
    )
    resultBatchTag.value = res.batchTag
    resultAccounts.value = res.accounts
    step.value = 'result'
    emit('generated', res.accounts, res.batchTag)
    message.success(`成功生成 ${res.accounts.length} 个账号`)
  })
}

async function handleExportXlsx() {
  exporting.value = true
  try {
    const response = await fetch('/api/admin/users/export-credentials', {
      method: 'POST',
      headers: { 'X-OJ-Request': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: props.batchLabel || resultBatchTag.value || 'contest',
        accounts: resultAccounts.value,
      }),
    })
    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: '导出失败' }))
      throw Error(err.error || '导出失败')
    }
    const blob = await response.blob()
    downloadBlob(`${resultBatchTag.value || 'contest'}-accounts.xlsx`, blob)
    message.success('已开始下载 Excel 分发单')
  } catch (e) {
    message.error((e as Error).message)
  } finally {
    exporting.value = false
  }
}

async function handleCopyText() {
  const header = isTeam.value
    ? '登录账号\t显示名称\t绑定成员\t初始密码'
    : '登录账号\t显示名称\t初始密码'
  const lines = [
    header,
    ...resultAccounts.value.map((a) => {
      if (isTeam.value) {
        const mem = a.teamMembers?.length
          ? a.teamMembers.map((m) => m.username).join(',')
          : ''
        return `${a.username}\t${a.name}\t${mem}\t${a.password}`
      }
      return `${a.username}\t${a.name}\t${a.password}`
    }),
  ]
  const ok = await copyToClipboard(lines.join('\n'), '')
  if (!ok) return
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 2000)
}
</script>

<style scoped lang="less">
.form-row-3 {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 0.8fr);
  gap: 12px;
}

.form-row-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.preview-strip {
  padding: 8px 12px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  font-size: 12.5px;
  color: var(--oj-text-secondary);
}

.switch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  align-items: center;
  margin-top: 4px;

  .switch-item {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--oj-text-primary);
  }
}

.excel-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px;
  border-radius: var(--oj-radius-sm);
  background: var(--oj-bg-subtle);
  border: 1px solid var(--oj-border-subtle);

  .excel-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
  }

  .excel-hint {
    font-size: 12.5px;
    color: var(--oj-text-secondary);
    flex: 1;
    min-width: 220px;
  }
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
