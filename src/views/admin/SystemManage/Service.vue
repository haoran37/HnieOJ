<template>
  <div class="judge-service-page">
    <n-space vertical :size="16">
      <n-card :bordered="false" size="small">
        <template #header>
          <div class="card-header-title">
            <n-badge
              dot
              :processing="Boolean(data?.running)"
              :type="data ? (data.running ? 'success' : 'error') : 'default'"
            />
            <span>判题机管理</span>
          </div>
        </template>
        <template #header-extra>
          <n-button size="small" type="primary" secondary :loading="loading" @click="reload">
            <template #icon><n-icon><RefreshOutline /></n-icon></template>
            刷新
          </n-button>
        </template>

        <n-alert v-if="error" type="error" show-icon class="mb-3">
          {{ error }}
          <n-button text type="error" @click="reload">重试</n-button>
        </n-alert>

        <n-alert v-if="startupError && !data?.running" type="error" class="mb-3" closable @close="startupError = ''">
          {{ startupError }}
        </n-alert>

        <n-spin :show="loading && !data">
          <n-space v-if="data" vertical :size="14">
            <div class="status-banner" :class="data.running ? 'is-ok' : 'is-down'">
              <div class="banner-tags">
                <n-tag :type="data.running ? 'success' : 'error'" :bordered="false" size="small">
                  {{ data.running ? '运行中 · ' + data.running : '未连接' }}
                </n-tag>
                <n-tag v-if="data.hasUpdate" type="warning" :bordered="false" size="small">
                  可更新至 v{{ data.latestVersion }}
                </n-tag>
                <n-tag size="small" :bordered="false">{{ modeLabel }}</n-tag>
              </div>
              <span class="banner-meta oj-mono">
                <template v-if="data.external">外部服务接入</template>
                <template v-else>go-judge {{ activeVersion }}</template>
              </span>
            </div>

            <n-descriptions label-placement="left" :column="1" bordered size="small" class="service-desc">
              <n-descriptions-item label="运行状态">
                <n-space align="center" :size="8">
                  <n-tag :type="data.running ? 'success' : 'default'" :bordered="false" size="small">
                    {{ data.running ? '运行中 · ' + data.running : '未连接' }}
                  </n-tag>
                  <n-tag v-if="data.hasUpdate" type="warning" :bordered="false" size="small">
                    可更新至 v{{ data.latestVersion }}
                  </n-tag>
                </n-space>
              </n-descriptions-item>
              <n-descriptions-item label="服务器平台">
                <span class="oj-mono">{{ data.platform }}</span>
              </n-descriptions-item>
              <n-descriptions-item label="运行模式">
                {{ modeLabel }}
              </n-descriptions-item>
              <n-descriptions-item label="当前启用版本">
                <template v-if="data.external">外部服务</template>
                <template v-else>
                  <span class="oj-mono">go-judge {{ activeVersion }}</span>
                  <span class="muted-inline">
                    {{ data.installed ? '（已安装）' : '（未安装）' }}
                  </span>
                </template>
              </n-descriptions-item>
            </n-descriptions>

            <n-space v-if="isRoot && !data.external" :size="8">
              <n-button
                size="small"
                type="primary"
                secondary
                :disabled="busy || !data.installed"
                @click="manage('restart')"
              >
                {{ data.running ? '重启判题机' : '启动判题机' }}
              </n-button>
              <n-button
                size="small"
                type="error"
                secondary
                :disabled="busy || !data.running || !data.managed"
                @click="manage('stop')"
              >
                停止判题机
              </n-button>
            </n-space>

            <n-alert
              v-else-if="data.external"
              type="info"
              :bordered="false"
              show-icon
              title="当前为外部判题机模式（已配置 OJ_JUDGE_ADDR）"
            >
              当前后端连接外部独立运行的 <code class="oj-mono">go-judge</code> 服务，因此站内已自动关闭判题机的远程下载、本地上传、版本切换与启停管理。如需在后台直接下载、上传并托管判题机，请移除服务端 <code class="oj-mono">OJ_JUDGE_ADDR</code> 环境变量并以本机直管或 systemd 受控模式重启服务。
            </n-alert>

            <n-alert v-else type="info" :bordered="false" show-icon>
              本机模式下，仅超级管理员可以下载、上传、切换和启停判题机。
            </n-alert>
          </n-space>
          <div v-else class="loading-placeholder" />
        </n-spin>
      </n-card>

      <!-- External Mode: Read-only Official Releases Reference -->
      <n-card
        v-if="data && data.external && isRoot && data.availableReleases?.length"
        :bordered="false"
        size="small"
      >
        <template #header>
          <div class="card-header-title">
            <span>官方发行版参考</span>
            <n-tag size="small" :bordered="false">外部模式只读</n-tag>
          </div>
        </template>
        <template #header-extra>
          <span class="tip-text oj-mono">{{ data.platform }}</span>
        </template>

        <n-space vertical :size="10">
          <div class="tip-text">
            以下为当前平台官方 <code class="oj-mono">go-judge</code> 发行版清单，仅供在外部判题机宿主机上手动部署核验，不可直接在本页上传安装。
          </div>
          <n-data-table
            size="small"
            :columns="externalReleaseColumns"
            :data="data.availableReleases"
            :row-key="(row: JudgeRelease) => row.version"
            :scroll-x="820"
          />
        </n-space>
      </n-card>

      <!-- Local / Managed Mode: Acquire & Install -->
      <n-card
        v-if="data && isRoot && !data.external"
        :bordered="false"
        size="small"
        title="获取与安装判题机"
      >
        <n-space vertical :size="14">
          <div class="acquire-controls">
            <div class="field-group">
              <span class="field-label">安装模式</span>
              <n-radio-group v-model:value="installMode" size="small">
                <n-radio-button value="official">官方发行版本</n-radio-button>
                <n-radio-button value="custom" :disabled="!data.allowCustomUpload">
                  自定义构建版本
                </n-radio-button>
              </n-radio-group>
            </div>

            <div v-if="installMode === 'official'" class="field-group">
              <span class="field-label">选择版本</span>
              <n-select
                v-model:value="selectedVersion"
                size="small"
                :options="releaseOptions"
                style="width: 220px"
              />
            </div>

            <div v-else class="field-group">
              <span class="field-label">自定义版本号</span>
              <n-input
                v-model:value="customVersion"
                size="small"
                placeholder="例如：1.14.2-custom"
                style="width: 220px"
              />
            </div>
          </div>

          <n-alert v-if="data.controlMode" type="info" :bordered="false" show-icon>
            当前为 systemd 受控模式：为保证安全隔离，仅支持安装官方清单内经过独立 SHA-256 校验的版本。
          </n-alert>

          <div v-if="installMode === 'official' && selectedRelease" class="release-box">
            <n-space :size="10" align="center" wrap>
              <n-button
                size="small"
                type="primary"
                :loading="busy"
                :disabled="!data.supported"
                @click="downloadRemote"
              >
                <template #icon><n-icon><CloudDownloadOutline /></n-icon></template>
                远程下载判题机
              </n-button>
              <n-button
                size="small"
                secondary
                tag="a"
                :href="selectedRelease.downloadUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                <template #icon><n-icon><DownloadOutline /></n-icon></template>
                本地下载判题机
              </n-button>
              <span class="tip-text">
                若服务器无法直连 GitHub，可点击「本地下载判题机」由当前浏览器下载后在下方上传安装。
              </span>
            </n-space>

            <div class="checksum-meta">
              <div class="meta-line">
                <span class="meta-k">预期文件名：</span>
                <code class="oj-mono">{{ selectedRelease.filename }}</code>
                <n-button
                  text
                  size="tiny"
                  type="primary"
                  @click="copyInline('filename', selectedRelease.filename)"
                >
                  {{ copiedKey === 'filename' ? '已复制' : '复制' }}
                </n-button>
              </div>
              <div class="meta-line">
                <span class="meta-k">SHA-256：</span>
                <code class="oj-mono checksum-text">{{ selectedRelease.sha256 }}</code>
                <n-button
                  text
                  size="tiny"
                  type="primary"
                  @click="copyInline('sha256', selectedRelease.sha256)"
                >
                  {{ copiedKey === 'sha256' ? '已复制' : '复制' }}
                </n-button>
              </div>
            </div>
          </div>

          <div class="upload-section">
            <div class="upload-header">
              <span class="field-label">上传判题机程序（最大 64 MiB）</span>
              <span class="tip-text">
                {{
                  installMode === 'official'
                    ? '服务端会强制核验官方 SHA-256 摘要，校验通过后原子落盘。'
                    : '服务端会校验 ELF/PE 平台架构头并执行 -version 探测（3 秒超时）。'
                }}
              </span>
            </div>

            <n-space align="center" :size="10" wrap>
              <n-upload
                :show-file-list="false"
                :default-upload="false"
                :disabled="uploading || busy"
                @change="handlePickFile"
              >
                <n-button size="small" secondary :loading="uploading">
                  <template #icon><n-icon><CloudUploadOutline /></n-icon></template>
                  选择并上传文件
                </n-button>
              </n-upload>
              <span v-if="uploadStatusText" class="tip-text">{{ uploadStatusText }}</span>
            </n-space>

            <n-progress
              v-if="uploading || uploadProgress > 0"
              type="line"
              :percentage="uploadProgress"
              :status="uploadError ? 'error' : uploadProgress === 100 ? 'success' : 'default'"
              indicator-placement="inside"
              style="max-width: 480px; margin-top: 8px"
            />
            <n-alert v-if="uploadError" type="error" :bordered="false" style="margin-top: 8px; max-width: 680px">
              {{ uploadError }}
            </n-alert>
          </div>
        </n-space>
      </n-card>

      <!-- Local / Managed Mode: Installed Versions -->
      <n-card
        v-if="data && !data.external"
        :bordered="false"
        size="small"
        title="已安装版本"
      >
        <n-data-table
          size="small"
          :columns="versionColumns"
          :data="data.installedVersions || []"
          :row-key="(row: JudgeInstalledVersion) => row.version"
          :scroll-x="860"
        >
          <template #empty>
            <n-empty description="尚未安装任何判题机版本" size="small" />
          </template>
        </n-data-table>
      </n-card>
    </n-space>
  </div>
</template>

<script setup lang="ts">
import { computed, h, onBeforeUnmount, ref, watch } from 'vue'
import { NButton, NSpace, NTag, NPopconfirm, useMessage, type DataTableColumns, type UploadFileInfo } from 'naive-ui'
import {
  CloudDownloadOutline,
  CloudUploadOutline,
  DownloadOutline,
  RefreshOutline,
} from '@vicons/ionicons5'
import { api, confirmAction, useAction, useData } from '@/utils/api'
import { copyToClipboard } from '@/utils/clipboard'
import { useUserStore, UserRole } from '@/stores/userStore'
import { formatFullTime } from '@/composables/useTime'
import type { JudgeInfo, JudgeInstalledVersion, JudgeRelease } from '@/utils/dto'

const store = useUserStore()
const message = useMessage()
const isRoot = computed(() => store.userInfo.role === UserRole.ROOT)

const { data, loading, error, reload } = useData<JudgeInfo>(() => '/admin/judge', undefined, {
  keepPrevious: true,
})
const { busy, run } = useAction()

const installMode = ref<'official' | 'custom'>('official')
const selectedVersion = ref('')
const customVersion = ref('')

const startupError = ref('')
const uploading = ref(false)
const uploadProgress = ref(0)
const uploadStatusText = ref('')
const uploadError = ref('')

const copiedKey = ref('')
let copyTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
})

async function copyInline(key: string, text: string) {
  const ok = await copyToClipboard(text, '')
  if (!ok) return
  copiedKey.value = key
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 1800)
}

watch(
  () => data.value?.availableReleases,
  (list) => {
    if (!selectedVersion.value && list?.length) {
      selectedVersion.value = data.value?.latestVersion || list[0]!.version
    }
  },
  { immediate: true },
)

const activeVersion = computed(() => data.value?.activeVersion || data.value?.version || '-')

const modeLabel = computed(() => {
  if (!data.value) return '-'
  if (data.value.external) return '外部服务接入'
  if (data.value.controlMode) return 'systemd 受控模式'
  return '本机直管模式'
})

const releaseOptions = computed(() =>
  (data.value?.availableReleases || []).map((r) => ({
    label: `v${r.version}${r.installed ? '（已安装）' : ''}`,
    value: r.version,
  })),
)

const selectedRelease = computed(() =>
  (data.value?.availableReleases || []).find((r) => r.version === selectedVersion.value) || null,
)

function manage(action: 'stop' | 'restart' | 'download', version?: string) {
  const apply = () =>
    run(async () => {
      startupError.value = ''
      try {
        data.value = await api<JudgeInfo>('/admin/judge/' + action, version ? { version } : {})
      } catch (e) {
        if (action === 'restart') startupError.value = (e as Error).message
        throw e
      }
    }, '操作完成')
  if (action === 'download' || !data.value?.running) return apply()
  confirmAction(
    action === 'stop' ? '停止判题机' : '重启判题机',
    '执行中的评测可能中断，确认继续吗？',
    apply,
  )
}

function downloadRemote() {
  if (!selectedVersion.value) return message.warning('请先选择版本')
  manage('download', selectedVersion.value)
}

function switchVersion(row: JudgeInstalledVersion) {
  const running = Boolean(data.value?.running)
  const apply = () =>
    run(async () => {
      data.value = await api<JudgeInfo>('/admin/judge/use', {
        version: row.version,
        restart: running,
      })
    }, running ? `已切换并重启至 v${row.version}` : `已设为当前版本 v${row.version}`)

  if (!running) return apply()
  confirmAction(
    `切换至 v${row.version}`,
    '切换后将重启判题机；若新版本启动失败，服务端会自动回滚至当前可用版本。确认继续？',
    apply,
  )
}

function deleteVersion(row: JudgeInstalledVersion) {
  return run(async () => {
    data.value = await api<JudgeInfo>(
      '/admin/judge/versions/' + encodeURIComponent(row.version),
      undefined,
      'DELETE',
    )
  }, `已删除 v${row.version}`)
}

function handlePickFile(options: { file: UploadFileInfo }) {
  if (options.file.status === 'removed') return
  const rawFile = options.file.file
  if (!rawFile) return
  const targetVer =
    installMode.value === 'official' ? selectedVersion.value : customVersion.value.trim()
  if (!targetVer) {
    message.warning('请先选择或填写版本号')
    return
  }
  const isCustom = installMode.value === 'custom'
  if (rawFile.size > 64 * 1024 * 1024) {
    uploadError.value = '文件超过 64 MiB 上限'
    return
  }

  uploadError.value = ''
  uploadProgress.value = 0
  uploadStatusText.value = `正在上传 ${rawFile.name}...`
  uploading.value = true

  const form = new FormData()
  form.append('version', targetVer)
  form.append('custom', isCustom ? '1' : '0')
  form.append('file', rawFile)

  const xhr = new XMLHttpRequest()
  xhr.open(
    'POST',
    `/api/admin/judge/upload?version=${encodeURIComponent(targetVer)}&custom=${isCustom ? '1' : '0'}`,
  )
  xhr.withCredentials = true
  xhr.setRequestHeader('X-OJ-Request', '1')

  xhr.upload.onprogress = (evt) => {
    if (evt.lengthComputable) {
      uploadProgress.value = Math.min(99, Math.round((evt.loaded / evt.total) * 100))
    }
  }

  xhr.onload = () => {
    uploading.value = false
    if (xhr.status >= 200 && xhr.status < 300) {
      uploadProgress.value = 100
      uploadStatusText.value = `v${targetVer} 上传并校验通过`
      try {
        data.value = JSON.parse(xhr.responseText) as JudgeInfo
      } catch {
        void reload()
      }
      message.success(`判题机 v${targetVer} 已安装`)
    } else {
      uploadProgress.value = 0
      uploadStatusText.value = ''
      try {
        const body = JSON.parse(xhr.responseText) as { error?: string }
        uploadError.value = body.error || `上传失败 (${xhr.status})`
      } catch {
        uploadError.value = `上传失败 (${xhr.status})`
      }
    }
  }

  xhr.onerror = () => {
    uploading.value = false
    uploadProgress.value = 0
    uploadStatusText.value = ''
    uploadError.value = '网络异常，上传中断'
  }

  xhr.send(form)
}

function formatBytes(bytes: number) {
  if (!bytes) return '-'
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + ' MiB'
  if (bytes >= 1024) return (bytes / 1024).toFixed(1) + ' KiB'
  return bytes + ' B'
}

const externalReleaseColumns = computed<DataTableColumns<JudgeRelease>>(() => [
  {
    title: '版本',
    key: 'version',
    width: 142,
    render: (row) =>
      h(NSpace, { align: 'center', size: 6, wrap: false }, () => [
        h('span', { class: 'oj-mono' }, `v${row.version}`),
        row.version === data.value?.latestVersion
          ? h(NTag, { size: 'small', type: 'info', bordered: false }, () => '最新')
          : null,
      ]),
  },
  {
    title: '文件名',
    key: 'filename',
    width: 270,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { class: 'oj-mono' }, row.filename),
  },
  {
    title: 'SHA-256 校验摘要',
    key: 'sha256',
    minWidth: 260,
    render: (row) =>
      h('div', { class: 'table-hash-cell' }, [
        h('span', { class: 'oj-mono hash-truncate', title: row.sha256 }, row.sha256),
        h(
          NButton,
          {
            text: true,
            size: 'tiny',
            type: 'primary',
            onClick: () => copyInline('ext:' + row.version, row.sha256),
          },
          () => (copiedKey.value === 'ext:' + row.version ? '已复制' : '复制'),
        ),
      ]),
  },
  {
    title: '官方下载',
    key: 'downloadUrl',
    width: 112,
    align: 'center',
    render: (row) =>
      h(
        NButton,
        {
          size: 'tiny',
          secondary: true,
          tag: 'a',
          href: row.downloadUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
        () => '本地下载',
      ),
  },
])

const versionColumns: DataTableColumns<JudgeInstalledVersion> = [
  {
    title: '版本',
    key: 'version',
    width: 150,
    render: (row) =>
      h(NSpace, { align: 'center', size: 6 }, () => [
        h('span', { class: 'oj-mono' }, row.version),
        row.active
          ? h(NTag, { size: 'small', type: 'success', bordered: false }, () => '当前')
          : null,
      ]),
  },
  {
    title: '来源',
    key: 'source',
    width: 96,
    align: 'center',
    render: (row) => {
      const map: Record<string, string> = {
        remote: '远程下载',
        upload: '本地上传',
        legacy: '旧版发现',
      }
      return h(NTag, { size: 'small', bordered: false }, () => map[row.source] || row.source)
    },
  },
  {
    title: '校验状态',
    key: 'verified',
    width: 118,
    align: 'center',
    render: (row) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: row.verified ? 'success' : 'warning' },
        () => (row.verified ? 'SHA-256 已校验' : '自定义已探测'),
      ),
  },
  {
    title: '大小',
    key: 'size',
    width: 100,
    align: 'right',
    render: (row) => h('span', { class: 'oj-tabular' }, formatBytes(row.size)),
  },
  {
    title: '安装时间',
    key: 'installedAt',
    width: 164,
    render: (row) => h('span', { class: 'oj-tabular' }, formatFullTime(row.installedAt * 1000)),
  },
  {
    title: '操作',
    key: 'actions',
    width: 168,
    fixed: 'right',
    render: (row) =>
      h(NSpace, { size: 6 }, () => [
        !row.active && isRoot.value
          ? h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                secondary: true,
                disabled: busy.value,
                onClick: () => switchVersion(row),
              },
              () => (data.value?.running ? '切换并重启' : '设为当前'),
            )
          : null,
        !row.active && isRoot.value
          ? h(
              NPopconfirm,
              { onPositiveClick: () => deleteVersion(row) },
              {
                trigger: () =>
                  h(
                    NButton,
                    { size: 'tiny', type: 'error', secondary: true, disabled: busy.value },
                    () => '删除',
                  ),
                default: () => `确认删除判题机版本 v${row.version} 吗？`,
              },
            )
          : null,
      ]),
  },
]
</script>

<style scoped lang="less">
.judge-service-page {
  padding-bottom: 20px;
}

.mb-3 {
  margin-bottom: 12px;
}

.card-header-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--oj-text-primary);
}

.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  border-radius: var(--oj-radius-md);
  border: 1px solid var(--oj-border-subtle);
  background: var(--oj-bg-muted);

  &.is-ok {
    border-left: 3px solid var(--oj-color-success);
  }

  &.is-down {
    border-left: 3px solid var(--oj-color-danger);
    background: var(--oj-color-danger-soft);
  }
}

.banner-tags {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.banner-meta {
  font-size: 12.5px;
  color: var(--oj-text-secondary);
}

.service-desc {
  max-width: 760px;
}

.loading-placeholder {
  min-height: 140px;
}

.muted-inline {
  color: var(--oj-text-tertiary);
  font-size: 13px;
}

.acquire-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 28px;
  align-items: flex-end;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--oj-text-secondary);
}

.release-box,
.upload-section {
  padding: 14px 16px;
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-md);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.upload-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
}

.tip-text {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}

.checksum-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
}

.meta-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;

  .meta-k {
    color: var(--oj-text-tertiary);
  }

  code {
    background: var(--oj-bg-card);
    border: 1px solid var(--oj-border-subtle);
    padding: 1px 6px;
    border-radius: var(--oj-radius-xs);
    color: var(--oj-text-secondary);
  }

  .checksum-text {
    word-break: break-all;
  }
}

:deep(.table-hash-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

:deep(.hash-truncate) {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--oj-text-secondary);
}

:deep(.table-hash-cell .n-button) {
  flex-shrink: 0;
}
</style>
