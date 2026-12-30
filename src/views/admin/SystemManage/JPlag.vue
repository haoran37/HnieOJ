<template>
  <div class="jplag-manage-page">
    <!-- Section 1: Engine Status Overview -->
    <n-card :bordered="false" size="small">
      <template #header>
        <div class="card-header-title">
          <n-badge
            dot
            :processing="Boolean(data && (data.state === 'running' || data.busy))"
            :type="headerBadgeType"
          />
          <span>代码查重管理</span>
          <n-tag v-if="isRoot && data?.platform" size="small" :color="NEUTRAL_TAG" class="oj-mono">
            {{ data.platform }}
          </n-tag>
        </div>
      </template>
      <template #header-extra>
        <n-button
          size="small"
          secondary
          :loading="loading"
          :disabled="busy"
          @click="reload"
        >
          <template #icon><n-icon><RefreshOutline /></n-icon></template>
          刷新状态
        </n-button>
      </template>

      <n-result v-if="error && !data" status="error" title="无法加载查重状态" :description="error">
        <template #footer>
          <n-button size="small" secondary @click="reload">重新加载</n-button>
        </template>
      </n-result>

      <template v-else>
        <n-alert v-if="error && data" type="error" show-icon class="mb-3">
          {{ error }}，当前保留上次成功获取的数据。
          <n-button text type="error" @click="reload">重试</n-button>
        </n-alert>

        <n-skeleton v-if="loading && !data" height="164px" :sharp="false" />

        <n-space v-else-if="data" vertical :size="14">
          <div class="status-banner" :class="bannerClass">
            <div class="banner-left">
              <div class="banner-tags">
                <span class="status-pill">
                  <span class="status-dot" :class="stateDotClass" aria-hidden="true" />
                  <span>{{ stateLabels[data.state] || data.state }}</span>
                </span>
                <span class="banner-version oj-mono">
                  {{ data.version || '尚未选择版本' }}
                </span>
              </div>
              <div class="banner-msg">{{ data.message }}</div>
            </div>

            <template v-if="isRoot">
              <n-tooltip v-if="!data.enabled && !data.version" trigger="hover">
                <template #trigger>
                  <n-button size="small" secondary disabled>
                    <template #icon><n-icon><PlayOutline /></n-icon></template>
                    启用调度
                  </n-button>
                </template>
                请先在下方安装并通过五语言自检后，切换为当前启用版本。
              </n-tooltip>
              <n-button
                v-else
                size="small"
                :type="data.enabled ? 'default' : 'primary'"
                :secondary="data.enabled"
                :disabled="locked"
                @click="toggleSchedule(data.enabled)"
              >
                <template #icon>
                  <n-icon>
                    <PauseOutline v-if="data.enabled" />
                    <PlayOutline v-else />
                  </n-icon>
                </template>
                {{ data.enabled ? '暂停调度' : '启用调度' }}
              </n-button>
            </template>
          </div>

          <n-grid v-if="isRoot" cols="2 l:4" responsive="screen" :x-gap="12" :y-gap="12">
            <n-gi>
              <div class="telemetry-tile">
                <div class="tile-label">等待队列</div>
                <div class="tile-value oj-tabular">{{ data.queue ?? 0 }}</div>
                <div class="tile-sub oj-tabular">
                  {{ data.currentTask ? `当前任务 #${data.currentTask}` : '无运行中任务' }}
                </div>
              </div>
            </n-gi>
            <n-gi>
              <div class="telemetry-tile">
                <div class="tile-label">运行平台</div>
                <div class="tile-value oj-mono tile-value-sm">{{ data.platform || '-' }}</div>
                <div class="tile-sub">空闲时不常驻 Java 进程</div>
              </div>
            </n-gi>
            <n-gi>
              <div class="telemetry-tile">
                <div class="tile-label">可用磁盘空间</div>
                <div class="tile-value oj-tabular" :class="{ 'is-disk-low': diskLow }">
                  {{ formatCapacity(data.freeBytes) }}
                </div>
                <div class="tile-sub">调度要求 ≥ 512 MiB</div>
              </div>
            </n-gi>
            <n-gi>
              <div class="telemetry-tile">
                <div class="tile-label">版本就绪数</div>
                <div class="tile-value oj-tabular">{{ installedCount }} / {{ totalCount }}</div>
                <div class="tile-sub oj-tabular">已通过自检 {{ verifiedCount }} 个</div>
              </div>
            </n-gi>
          </n-grid>

          <div v-if="busy || data.busy" class="diag-box is-info">
            <n-icon :size="16" class="diag-icon"><InformationCircleOutline /></n-icon>
            <div class="diag-content">
              <span>{{ operation || '后台管理操作进行中' }}，安装或五语言自检可能耗时数分钟，请勿关闭页面。</span>
            </div>
          </div>

          <n-alert v-if="failure" type="error" :bordered="false" show-icon closable @close="failure = ''">
            {{ failure }}
          </n-alert>

          <div v-if="data.lastFailure && data.lastFailure !== failure" class="diag-box is-warning">
            <n-icon :size="16" class="diag-icon"><WarningOutline /></n-icon>
            <div class="diag-content">
              <div class="diag-title">最近异常诊断</div>
              <div class="diag-desc">{{ data.lastFailure }}</div>
            </div>
          </div>

          <div v-if="!isRoot" class="policy-note">
            <n-icon :size="15" class="policy-icon"><InformationCircleOutline /></n-icon>
            <span>请在「比赛管理 → 赛后查重」中发起赛后查重任务。查重程序安装、版本切换与调度启停由超级管理员负责。</span>
          </div>
        </n-space>
      </template>
    </n-card>

    <!-- Section 2: Official Version Catalog & Runtime Packages -->
    <template v-if="isRoot && data && !error">
      <div class="policy-note">
        <n-icon :size="15" class="policy-icon"><InformationCircleOutline /></n-icon>
        <span>仅支持下方官方清单包，安装时强制校验文件大小与 SHA-256。专用完整 JDK 独立于学生判题 Java 环境；请保留旧版本以支持历史查重报告复算。</span>
      </div>

      <n-card v-if="!data.versions?.length" :bordered="false" size="small">
        <n-empty description="当前平台暂无可用查重安装包" size="small" class="empty-pad" />
      </n-card>

      <n-card
        v-for="v in data.versions"
        :key="v.version"
        :bordered="false"
        size="small"
        class="version-card"
        :class="{ 'is-active': data.version === v.version }"
      >
        <template #header>
          <div class="version-header">
            <span class="version-title oj-mono">{{ v.version }}</span>
            <span class="status-pill">
              <span
                v-if="data.version === v.version"
                class="status-dot is-ok"
                aria-hidden="true"
              />
              <span>{{ versionStatusLabel(v, data.version) }}</span>
            </span>
            <span v-if="v.installed" class="status-pill">
              <span
                class="status-dot"
                :class="v.verified ? 'is-ok' : 'is-warn'"
                aria-hidden="true"
              />
              <span>{{ v.verified ? '自检通过' : '未通过自检' }}</span>
            </span>
            <n-tag v-if="v.referenced" size="small" :color="NEUTRAL_TAG">
              历史任务引用
            </n-tag>
          </div>
        </template>

        <template #header-extra>
          <n-space :size="8" align="center" wrap>
            <n-button
              size="small"
              secondary
              :disabled="locked || !v.installed"
              @click="runAction('probe', v.version)"
            >
              重新自检
            </n-button>
            <n-button
              size="small"
              :type="canActivate(v, data.version) ? 'primary' : 'default'"
              :secondary="!canActivate(v, data.version)"
              :disabled="!canActivate(v, data.version)"
              @click="activateVersion(v.version)"
            >
              自检并切换
            </n-button>
            <n-tooltip v-if="deleteBlockReason(v, data.version)" trigger="hover">
              <template #trigger>
                <n-button size="small" secondary disabled>
                  <template #icon><n-icon><TrashOutline /></n-icon></template>
                  删除版本
                </n-button>
              </template>
              {{ deleteBlockReason(v, data.version) }}
            </n-tooltip>
            <n-button
              v-else
              size="small"
              secondary
              :disabled="locked"
              @click="removeVersion(v.version)"
            >
              <template #icon><n-icon><TrashOutline /></n-icon></template>
              删除版本
            </n-button>
          </n-space>
        </template>

        <n-space vertical :size="12">
          <n-grid cols="1 l:2" responsive="screen" :x-gap="14" :y-gap="14">
            <n-gi v-for="kind in kinds" :key="kind">
              <div class="package-panel">
                <div class="pkg-top">
                  <div class="pkg-title-group">
                    <span class="pkg-role">{{ kind === 'jar' ? 'JPlag 核心 JAR' : '专用完整 JDK' }}</span>
                    <span class="pkg-name">{{ v[kind].name }}</span>
                  </div>
                  <span class="status-pill">
                    <span
                      class="status-dot"
                      :class="v[kind].installed ? 'is-ok' : 'is-muted'"
                      aria-hidden="true"
                    />
                    <span>{{ v[kind].installed ? '已校验安装' : '未安装' }}</span>
                  </span>
                </div>

                <div class="pkg-meta">
                  <span>协议：{{ v[kind].license }}</span>
                  <span class="meta-dot" aria-hidden="true" />
                  <span class="oj-tabular">上限：{{ formatCapacity(v[kind].maxBytes) }}</span>
                  <template v-if="v[kind].installed && v[kind].source">
                    <span class="meta-dot" aria-hidden="true" />
                    <span>来源：{{ sourceLabel(v[kind].source) }}</span>
                  </template>
                </div>

                <div class="checksum-box">
                  <span class="checksum-label">SHA-256</span>
                  <code class="checksum-value oj-mono">{{ v[kind].sha256 }}</code>
                  <n-button
                    text
                    size="tiny"
                    class="checksum-copy"
                    @click="copyHash(v.version + ':' + kind, v[kind].sha256)"
                  >
                    <template #icon>
                      <n-icon>
                        <CheckmarkOutline v-if="copiedKey === v.version + ':' + kind" />
                        <CopyOutline v-else />
                      </n-icon>
                    </template>
                    {{ copiedKey === v.version + ':' + kind ? '已复制' : '复制' }}
                  </n-button>
                </div>

                <div v-if="v[kind].installed" class="installed-bar">
                  <n-icon :size="14" class="installed-icon"><ShieldCheckmarkOutline /></n-icon>
                  <span>已通过 SHA-256 校验并安装（来源：{{ sourceLabel(v[kind].source) }}）</span>
                </div>

                <template v-else>
                  <n-space :size="8" align="center" wrap>
                    <n-button
                      size="small"
                      secondary
                      :disabled="locked"
                      @click="runAction('download', v.version, kind)"
                    >
                      <template #icon><n-icon><CloudDownloadOutline /></n-icon></template>
                      服务器下载安装
                    </n-button>
                    <n-button
                      v-if="v[kind].url?.startsWith('https://')"
                      size="small"
                      secondary
                      tag="a"
                      :href="v[kind].url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <template #icon><n-icon><DownloadOutline /></n-icon></template>
                      本地下载官方包
                    </n-button>
                    <n-button
                      size="small"
                      secondary
                      :disabled="locked"
                      @click="chooseFile(v, kind)"
                    >
                      <template #icon><n-icon><CloudUploadOutline /></n-icon></template>
                      上传官方包
                    </n-button>
                  </n-space>

                  <div v-if="isUploadingTarget(v.version, kind)" class="upload-progress-box">
                    <n-progress
                      type="line"
                      :percentage="uploadProgress"
                      :status="uploadProgress >= 100 ? 'info' : 'default'"
                      indicator-placement="inside"
                      :height="16"
                    />
                    <span class="upload-status-text">{{ uploadStatusText }}</span>
                  </div>
                </template>
              </div>
            </n-gi>
          </n-grid>

          <div class="probe-strip">
            <span class="probe-label">五语言自检</span>
            <div class="lang-list">
              <span
                v-for="lang in probeLanguages"
                :key="lang.key"
                class="lang-chip"
              >
                <span class="status-dot" :class="languageDotClass(v, lang.key)" aria-hidden="true" />
                <span class="lang-name">{{ lang.label }}</span>
                <span class="lang-state">{{ languageStatusLabel(v, lang.key) }}</span>
              </span>
            </div>
          </div>

          <div v-if="v.problem && v.problem !== data.lastFailure" class="diag-box is-warning">
            <n-icon :size="15" class="diag-icon"><WarningOutline /></n-icon>
            <div class="diag-content">
              <div class="diag-desc">{{ v.problem }}</div>
            </div>
          </div>
          <div v-else-if="v.problem" class="problem-inline">
            <n-icon :size="14" class="problem-inline-icon"><WarningOutline /></n-icon>
            <span>{{ v.problem }}</span>
          </div>
        </n-space>
      </n-card>

      <input ref="picker" type="file" hidden @change="handleUpload" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  CheckmarkOutline,
  CloudDownloadOutline,
  CloudUploadOutline,
  CopyOutline,
  DownloadOutline,
  InformationCircleOutline,
  PauseOutline,
  PlayOutline,
  RefreshOutline,
  ShieldCheckmarkOutline,
  TrashOutline,
  WarningOutline,
} from '@vicons/ionicons5'
import { UserRole, useUserStore } from '@/stores/userStore'
import { api, confirmAction, message, query, useAction, useData } from '@/utils/api'
import { copyToClipboard } from '@/utils/clipboard'

const NEUTRAL_TAG = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

const kinds = ['jar', 'jdk'] as const
type Kind = (typeof kinds)[number]

const probeLanguages = [
  { key: 'c', label: 'C' },
  { key: 'cpp', label: 'C++' },
  { key: 'java', label: 'Java' },
  { key: 'python3', label: 'Python 3' },
  { key: 'go', label: 'Go' },
] as const

interface PackageInfo {
  name: string
  url: string
  sha256: string
  license: string
  maxBytes: number
  installed: boolean
  source: string
}

interface VersionInfo {
  version: string
  jar: PackageInfo
  jdk: PackageInfo
  verified: boolean
  languages: Record<string, boolean>
  referenced: boolean
  installed: boolean
  problem: string
}

interface JPlagStatus {
  state: string
  ready: boolean
  enabled: boolean
  version: string
  message: string
  platform?: string
  freeBytes?: number
  queue?: number
  currentTask?: number
  lastFailure?: string
  busy?: boolean
  versions?: VersionInfo[]
}

const stateLabels: Record<string, string> = {
  uninstalled: '未安装',
  error: '配置异常',
  paused: '已暂停',
  ready: '空闲就绪',
  running: '运行中',
}

const sourceLabels: Record<string, string> = {
  download: '远程下载',
  upload: '离线上传',
  preset: '预置安装',
}

const store = useUserStore()
const isRoot = computed(() => store.userInfo.role === UserRole.ROOT)
const root = '/admin/jplag'

const { busy, run } = useAction()
const { data, error, loading, reload } = useData<JPlagStatus>(
  () => root,
  (s) => (s.busy || s.state === 'running' ? 5000 : 0),
  { keepPrevious: true },
)

const locked = computed(() => busy.value || loading.value || Boolean(data.value?.busy))
const operation = ref('')
const failure = ref('')

const picker = ref<HTMLInputElement>()
let uploadTarget: { version: VersionInfo; kind: Kind } | undefined
const uploadingKey = ref('')
const uploadProgress = ref(0)
const uploadStatusText = ref('')

const copiedKey = ref('')
let copyTimer: ReturnType<typeof setTimeout> | undefined

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
})

const totalCount = computed(() => data.value?.versions?.length ?? 0)
const installedCount = computed(() => data.value?.versions?.filter((v) => v.installed).length ?? 0)
const verifiedCount = computed(() => data.value?.versions?.filter((v) => v.verified).length ?? 0)
const diskLow = computed(() => {
  const b = data.value?.freeBytes
  return b != null && b >= 0 && b < 512 * 1024 * 1024
})

const headerBadgeType = computed(() => {
  if (!data.value) return 'default'
  if (data.value.state === 'error') return 'error'
  if (data.value.state === 'ready' || data.value.state === 'running') return 'success'
  return 'warning'
})

const bannerClass = computed(() => {
  if (!data.value) return ''
  if (data.value.state === 'error') return 'is-down'
  if (data.value.state === 'ready' || data.value.state === 'running') return 'is-ok'
  return 'is-warn'
})

const stateDotClass = computed(() => {
  if (!data.value) return 'is-muted'
  if (data.value.state === 'error') return 'is-err'
  if (data.value.state === 'ready' || data.value.state === 'running') return 'is-ok'
  return 'is-warn'
})

function formatCapacity(bytes?: number) {
  if (bytes == null || bytes < 0) return '未知'
  const gib = 1024 * 1024 * 1024
  const mib = 1024 * 1024
  if (bytes >= gib) return (bytes / gib).toFixed(2) + ' GiB'
  if (bytes >= mib) return (bytes / mib).toFixed(1) + ' MiB'
  if (bytes >= 1024) return (bytes / 1024).toFixed(1) + ' KiB'
  return bytes + ' B'
}

function sourceLabel(source: string) {
  return sourceLabels[source] || source || '未知'
}

function versionStatusLabel(v: VersionInfo, activeVersion: string) {
  if (activeVersion === v.version) return '当前启用'
  if (v.installed) return '已安装'
  if (v.jar.installed || v.jdk.installed) return '部分安装'
  return '待安装'
}

function canActivate(v: VersionInfo, activeVersion: string) {
  return !locked.value && v.installed && v.version !== activeVersion
}

function languageDotClass(v: VersionInfo, langKey: string) {
  if (Object.prototype.hasOwnProperty.call(v.languages || {}, langKey)) {
    return v.languages[langKey] ? 'is-ok' : 'is-err'
  }
  return 'is-muted'
}

function languageStatusLabel(v: VersionInfo, langKey: string) {
  if (Object.prototype.hasOwnProperty.call(v.languages || {}, langKey)) {
    return v.languages[langKey] ? '通过' : '失败'
  }
  return '待自检'
}

function deleteBlockReason(v: VersionInfo, activeVersion: string) {
  if (v.version === activeVersion) return '当前启用版本不可删除，请先切换至其他版本。'
  if (v.referenced) return '存在引用此版本的历史查重任务，禁止删除。'
  if (!(v.jar.installed || v.jdk.installed)) return '该版本尚未安装任何程序包。'
  return ''
}

async function copyHash(key: string, text: string) {
  const ok = await copyToClipboard(text, '')
  if (!ok) return
  copiedKey.value = key
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    if (copiedKey.value === key) copiedKey.value = ''
  }, 1800)
}

function isUploadingTarget(version: string, kind: Kind) {
  return uploadingKey.value === `${version}:${kind}`
}

function perform(label: string, request: () => Promise<unknown>) {
  return run(async () => {
    operation.value = label
    failure.value = ''
    try {
      await request()
      message.success(`${label}成功`)
    } catch (e) {
      failure.value = (e as Error).message
    } finally {
      await reload()
    }
  })
}

const actionLabels = {
  download: '下载安装',
  probe: '五语言自检',
  use: '切换版本',
  enable: '启用调度',
  pause: '暂停调度',
}

function runAction(name: keyof typeof actionLabels, version?: string, kind?: Kind) {
  return perform(actionLabels[name], () => api(`${root}/${name}`, { version, kind }))
}

function toggleSchedule(enabled: boolean) {
  confirmAction(
    enabled ? '暂停调度' : '启用调度',
    enabled ? '暂停后新分组将不再调度，运行中的分组会正常收尾。' : '允许后台处理等待中的查重任务。',
    () => runAction(enabled ? 'pause' : 'enable'),
  )
}

function activateVersion(version: string) {
  confirmAction(
    `切换到 ${version}`,
    '自检通过后将用于新查重任务，已安装旧版本会保留以便复算历史报告。',
    () => runAction('use', version),
  )
}

function removeVersion(version: string) {
  confirmAction(
    '删除版本',
    `确认删除 ${version} 的程序与专用 JDK？`,
    () => perform('删除版本', () => api(`${root}/versions/${encodeURIComponent(version)}`, undefined, 'DELETE')),
  )
}

function chooseFile(version: VersionInfo, kind: Kind) {
  uploadTarget = { version, kind }
  picker.value?.click()
}

function handleUpload() {
  const file = picker.value?.files?.[0]
  if (!file || !uploadTarget || !picker.value) return
  picker.value.value = ''
  const { version, kind } = uploadTarget
  if (!file.size || file.size > version[kind].maxBytes) {
    message.error('文件为空或超出该安装包大小上限')
    return
  }

  const key = `${version.version}:${kind}`
  const body = new FormData()
  body.append('file', file)

  void perform('上传安装', () => {
    uploadingKey.value = key
    uploadProgress.value = 0
    uploadStatusText.value = `正在上传 ${file.name} (0%)`

    return new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `/api${root}/upload${query({ version: version.version, kind })}`)
      xhr.withCredentials = true
      xhr.setRequestHeader('X-OJ-Request', '1')

      xhr.upload.onprogress = (evt) => {
        if (!evt.lengthComputable) return
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100))
        uploadProgress.value = pct
        uploadStatusText.value = `正在上传 ${file.name} (${pct}%)`
      }

      xhr.upload.onload = () => {
        uploadProgress.value = 100
        uploadStatusText.value = '上传完成，服务端正在校验 SHA-256 与解压安装...'
      }

      xhr.onload = () => {
        uploadingKey.value = ''
        uploadProgress.value = 0
        uploadStatusText.value = ''
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve()
          return
        }
        try {
          const result = JSON.parse(xhr.responseText) as { error?: string }
          reject(Error(result.error || `上传失败 HTTP ${xhr.status}`))
        } catch {
          reject(Error(`上传失败 HTTP ${xhr.status}`))
        }
      }

      xhr.onerror = () => {
        uploadingKey.value = ''
        uploadProgress.value = 0
        uploadStatusText.value = ''
        reject(Error('网络异常，上传中断'))
      }

      xhr.send(body)
    })
  })
}
</script>

<style scoped lang="less">
.jplag-manage-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--oj-radius-md);
  border: 1px solid var(--oj-border-color);
  background: var(--oj-bg-muted);

  &.is-ok {
    border-left: 3px solid var(--oj-color-success);
  }

  &.is-warn {
    border-left: 3px solid var(--oj-color-warning);
  }

  &.is-down {
    border-left: 3px solid var(--oj-color-danger);
  }
}

.banner-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.banner-tags {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.banner-version {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--oj-text-primary);
}

.banner-msg {
  font-size: 12.5px;
  color: var(--oj-text-secondary);
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 8px;
  border-radius: var(--oj-radius-sm);
  border: 1px solid var(--oj-border-color);
  background: var(--oj-bg-card);
  font-size: 12px;
  font-weight: 500;
  color: var(--oj-text-secondary);
  white-space: nowrap;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--oj-text-tertiary);

  &.is-ok {
    background: var(--oj-color-success);
  }

  &.is-warn {
    background: var(--oj-color-warning);
  }

  &.is-err {
    background: var(--oj-color-danger);
  }

  &.is-muted {
    background: var(--oj-border-strong);
  }
}

.telemetry-tile {
  padding: 12px 14px;
  border-radius: var(--oj-radius-md);
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-subtle);
  height: 100%;
}

.tile-label {
  font-size: 12.5px;
  color: var(--oj-text-secondary);
  margin-bottom: 4px;
}

.tile-value {
  font-size: 21px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
  color: var(--oj-text-primary);

  &.tile-value-sm {
    font-size: 17px;
    padding-top: 3px;
  }

  &.is-disk-low {
    color: var(--oj-color-warning);
  }
}

.tile-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--oj-text-tertiary);
}

.policy-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: var(--oj-radius-md);
  border: 1px solid var(--oj-border-color);
  background: var(--oj-bg-card);
  font-size: 13px;
  color: var(--oj-text-secondary);
  line-height: 1.5;

  .policy-icon {
    flex-shrink: 0;
    color: var(--oj-text-tertiary);
  }
}

.diag-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--oj-radius-sm);
  border: 1px solid var(--oj-border-color);
  background: var(--oj-bg-muted);
  font-size: 13px;
  color: var(--oj-text-secondary);

  &.is-warning {
    border-left: 3px solid var(--oj-color-warning);

    .diag-icon {
      color: var(--oj-color-warning);
    }
  }

  &.is-info {
    border-left: 3px solid var(--oj-color-primary);

    .diag-icon {
      color: var(--oj-color-primary);
    }
  }

  .diag-icon {
    flex-shrink: 0;
    margin-top: 2px;
  }

  .diag-content {
    min-width: 0;
  }

  .diag-title {
    font-weight: 600;
    color: var(--oj-text-primary);
    margin-bottom: 2px;
  }

  .diag-desc {
    color: var(--oj-text-secondary);
    line-height: 1.5;
  }
}

.problem-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--oj-text-tertiary);

  .problem-inline-icon {
    color: var(--oj-color-warning);
    flex-shrink: 0;
  }
}

.version-card {
  &.is-active {
    border-color: var(--oj-color-primary-border);
  }
}

.version-header {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.version-title {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--oj-text-primary);
  overflow-wrap: anywhere;
}

.package-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  background: var(--oj-bg-muted);
  border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-md);
  overflow-wrap: anywhere;
}

.pkg-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.pkg-title-group {
  display: inline-flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}

.pkg-role {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--oj-text-primary);
}

.pkg-name {
  font-size: 13px;
  color: var(--oj-text-secondary);
}

.pkg-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}

.meta-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--oj-border-strong);
  flex-shrink: 0;
}

.checksum-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  background: var(--oj-bg-card);
  border: 1px solid var(--oj-border-subtle);
  border-radius: var(--oj-radius-sm);
}

.checksum-label {
  flex-shrink: 0;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--oj-text-tertiary);
  padding-top: 1px;
}

.checksum-value {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--oj-text-secondary);
  word-break: break-all;
}

.checksum-copy {
  flex-shrink: 0;
  color: var(--oj-text-secondary);

  &:hover {
    color: var(--oj-color-primary);
  }
}

.installed-bar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: auto;
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}

.installed-icon {
  flex-shrink: 0;
  color: var(--oj-text-tertiary);
}

.upload-progress-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.upload-status-text {
  font-size: 12px;
  color: var(--oj-text-secondary);
}

.probe-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 10px 14px;
  border-radius: var(--oj-radius-sm);
  border: 1px solid var(--oj-border-subtle);
  background: var(--oj-bg-muted);
}

.probe-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--oj-text-secondary);
}

.lang-list {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.lang-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 9px;
  border-radius: var(--oj-radius-sm);
  border: 1px solid var(--oj-border-color);
  background: var(--oj-bg-card);
  font-size: 12.5px;
}

.lang-name {
  font-weight: 600;
  color: var(--oj-text-primary);
}

.lang-state {
  color: var(--oj-text-tertiary);
}

.empty-pad {
  padding: 20px 0;
}
</style>
