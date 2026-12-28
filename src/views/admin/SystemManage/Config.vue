<template>
  <div class="system-config-page">
    <n-card :bordered="false" title="系统全局配置">
      <n-tabs v-model:value="activeTab" type="segment" animated>
        <!-- 站点基础设置 -->
        <n-tab-pane name="website" tab="网站设置">
          <div class="tab-content">
            <n-form
              label-placement="left"
              label-width="140"
              size="small"
              :model="config"
              require-mark-placement="right-hanging"
              class="config-form"
            >
              <n-divider title-placement="left">基础信息</n-divider>
              <n-form-item label="网站名称" path="websiteName">
                <n-input v-model:value="config.websiteName" placeholder="HnieOJ" />
              </n-form-item>
              <n-form-item label="Logo 链接" path="logoUrl">
                <n-input v-model:value="config.logoUrl" placeholder="https://..." />
              </n-form-item>
              <n-form-item label="ICP 备案号" path="icpCode">
                <n-input v-model:value="config.icpCode" placeholder="例如：湘ICP备..." />
              </n-form-item>

              <n-divider title-placement="left">状态控制</n-divider>
              <n-form-item label="提交间隔限制" path="submissionInterval">
                <n-space align="center" :size="10">
                  <n-input-number v-model:value="config.submissionInterval" :min="0" style="width: 140px">
                    <template #suffix>秒</template>
                  </n-input-number>
                  <span class="tip-text">限制同一用户连续提交代码的最小时间间隔</span>
                </n-space>
              </n-form-item>

              <n-divider title-placement="left">账号注册</n-divider>
              <n-form-item label="注册方式">
                <n-radio-group :value="!config.allowRegister ? 'closed' : config.registrationEmailRequired ? 'email' : 'open'"
                  @update:value="changeRegistration">
                  <n-space>
                    <n-radio value="open">公开注册</n-radio>
                    <n-radio value="email">邮箱验证码注册</n-radio>
                    <n-radio value="closed">禁止注册</n-radio>
                  </n-space>
                </n-radio-group>
              </n-form-item>
              <n-form-item v-if="config.allowRegister" label="注册审核">
                <n-radio-group v-model:value="config.review">
                  <n-radio :value="false">直接通过</n-radio>
                  <n-radio :value="true">管理员审核</n-radio>
                </n-radio-group>
              </n-form-item>
              <n-form-item v-if="config.allowRegister" label="邮箱后缀">
                <n-space vertical>
                  <n-dynamic-tags v-model:value="config.allowedEmailSuffixes" @update:value="onSuffixes" />
                  <span class="tip-text">留空不限。输入 hnie.edu.cn 后按回车添加，限制后缀将启用邮箱验证码注册。</span>
                </n-space>
              </n-form-item>
              <n-form-item v-if="config.allowRegister" label="注册页提示">
                <n-input v-model:value="config.notice" type="textarea" :rows="2" placeholder="可填写注册须知" />
              </n-form-item>

              <n-form-item label="仅内网访问" path="intranetAccessOnly">
                <n-switch :disabled="!isRoot" v-model:value="config.intranetAccessOnly">
                  <template #checked>开启</template>
                  <template #unchecked>关闭</template>
                </n-switch>
              </n-form-item>

              <n-form-item label="全站登录 IP 限制" path="loginIpRestricted">
                <n-space vertical style="width: 100%" :size="8">
                  <n-space align="center">
                    <n-switch v-model:value="config.loginIpRestricted" />
                    <span v-if="clientIp" class="tip-text oj-mono">当前 IP：{{ clientIp }}（管理员豁免）</span>
                  </n-space>
                  <n-input
                    v-if="config.loginIpRestricted"
                    v-model:value="loginIpWhitelistText"
                    type="textarea"
                    :rows="3"
                    style="max-width: 520px"
                    class="oj-mono"
                    placeholder="每行一条规则：&#10;192.168.1.100&#10;10.10.0.0/16&#10;192.168.10.1-192.168.10.120"
                  />
                  <div class="tip-text">
                    个人账号默认限制单设备在线（新登录自动挤掉旧设备）；团队账号允许多地同时在线；管理员不受单设备与登录 IP 限制。
                  </div>
                </n-space>
              </n-form-item>

              <n-form-item label="个人邮箱验证">
                <n-space align="center" :size="10">
                  <n-switch :disabled="!isRoot" v-model:value="config.accountEmailEnabled" />
                  <span class="tip-text">请先配置 SMTP，用户可在个人设置中验证邮箱。</span>
                </n-space>
              </n-form-item>

              <n-form-item label="忘记密码">
                <n-space align="center">
                  <n-switch v-model:value="config.passwordResetEnabled" />
                  <span class="tip-text">仅允许通过已验证的当前邮箱重设密码。</span>
                </n-space>
              </n-form-item>
              <n-form-item label="维护模式" path="maintenanceMode">
                <n-space align="center" :size="10">
                  <n-switch v-model:value="config.maintenanceMode">
                    <template #checked>维护中</template>
                    <template #unchecked>正常运行</template>
                  </n-switch>
                  <span class="tip-text">保存后将立即下线所有非管理员用户，维护期间仅管理员可登录</span>
                </n-space>
              </n-form-item>

              <n-divider title-placement="left">登录有效期</n-divider>
              <n-form-item label="空闲自动退出">
                <n-space align="center">
                  <n-switch v-model:value="config.sessionPolicy.idleEnabled" />
                  <span class="tip-text">轮询不续期。比赛专用账号按比赛结束时间退出。</span>
                </n-space>
              </n-form-item>
              <n-form-item v-for="row in sessionRoles" :key="row.key" :label="row.label">
                <n-space align="center">
                  <n-input-number v-model:value="config.sessionPolicy[row.key].minutes"
                    :disabled="!config.sessionPolicy.idleEnabled" :precision="0" :min="1" :max="1440"
                    :aria-label="row.label + '空闲分钟'" style="width: 195px">
                    <template #prefix>空闲</template><template #suffix>分钟</template>
                  </n-input-number>
                  <n-input-number v-model:value="config.sessionPolicy[row.key].hours"
                    :precision="0" :min="1" :max="720" :aria-label="row.label + '最长小时'" style="width: 195px">
                    <template #prefix>最长</template><template #suffix>小时</template>
                  </n-input-number>
                </n-space>
              </n-form-item>

              <n-divider title-placement="left">比赛模式</n-divider>
              <n-form-item label="开启比赛模式" path="contestMode">
                <n-switch
                  v-model:value="config.contestMode"
                  @update:value="(val: boolean) => !val && (config.contestId = '')"
                />
              </n-form-item>
              <n-collapse-transition :show="config.contestMode">
                <n-form-item
                  label="关联比赛"
                  path="contestId"
                  required
                  :validation-status="contestIdValidation.status"
                  :feedback="contestIdValidation.message"
                >
                  <n-space vertical style="width: 100%; max-width: 560px">
                    <n-select
                      v-model:value="config.contestId"
                      :options="contestOptions"
                      filterable
                      placeholder="搜索并选择已发布的站内比赛"
                      :loading="contestValidationLoading"
                      @update:value="checkContestId"
                    />
                    <n-alert
                      v-if="selectedContestInfo"
                      :type="selectedContestInfo.accessMode === 'private' ? 'warning' : 'info'"
                      :bordered="false"
                    >
                      <strong>{{ selectedContestInfo.title }}</strong> ·
                      {{
                        ({ register: '公开报名', password: '口令报名', private: '私有白名单' } as Record<string, string>)[
                          selectedContestInfo.accessMode
                        ] || selectedContestInfo.accessMode
                      }}<span v-if="selectedContestInfo.accessMode === 'private'">（{{ selectedContestInfo.whitelistCount }} 人）</span> ·
                      IP 限制：{{ selectedContestInfo.ipRestricted ? '已开启' : '未限制' }}
                    </n-alert>
                  </n-space>
                </n-form-item>
              </n-collapse-transition>
            </n-form>
          </div>
        </n-tab-pane>

        <!-- 邮件服务配置 -->
        <n-tab-pane v-if="isRoot" name="smtp" tab="SMTP设置">
          <div class="tab-content">
            <n-alert type="info" show-icon class="mb-4" :bordered="false">
              保存设置后可发送测试邮件。主机和发件人相同且密码留空时，沿用已保存的密码。
            </n-alert>
            <n-form label-placement="left" label-width="120" size="small" :model="config" class="config-form">
              <n-grid :cols="2" :x-gap="24">
                <n-form-item-gi label="SMTP 主机" path="smtpHost">
                  <n-input v-model:value="config.smtpHost" placeholder="smtp.example.com" />
                </n-form-item-gi>
                <n-form-item-gi label="SMTP 端口" path="smtpPort">
                  <n-input-number v-model:value="config.smtpPort" :show-button="false" style="width: 100%" />
                </n-form-item-gi>
                <n-form-item-gi label="发件人邮箱" path="smtpEmail">
                  <n-input v-model:value="config.smtpEmail" placeholder="noreply@example.com" />
                </n-form-item-gi>
                <n-form-item-gi label="发件人昵称" path="smtpNickname">
                  <n-input v-model:value="config.smtpNickname" placeholder="HnieOJ System" />
                </n-form-item-gi>
                <n-form-item-gi label="邮箱密码" path="smtpPassword">
                  <n-input
                    type="password"
                    show-password-on="click"
                    v-model:value="config.smtpPassword"
                    placeholder="密码或授权码"
                    autocomplete="new-password"
                  />
                </n-form-item-gi>
                <n-form-item-gi label="安全协议" path="smtpSecurity">
                  <n-radio-group v-model:value="config.smtpSecurity">
                    <n-space>
                      <n-radio v-for="opt in smtpSecurityOptions" :key="opt.value" :value="opt.value">
                        {{ opt.label }}
                      </n-radio>
                    </n-space>
                  </n-radio-group>
                </n-form-item-gi>
              </n-grid>

              <n-divider />
              <n-form-item label="测试邮件">
                <n-input-group style="max-width: 420px">
                  <n-input v-model:value="testEmailRecipient" placeholder="请输入接收测试邮件的邮箱" />
                  <n-button type="primary" secondary :loading="sendingEmail" @click="sendTestEmail">
                    <template #icon><n-icon><MailOutline /></n-icon></template>
                    发送测试
                  </n-button>
                </n-input-group>
              </n-form-item>
            </n-form>
          </div>
        </n-tab-pane>
      </n-tabs>
    </n-card>
    <div class="save-bar">
      <span :class="{ changed: siteDirty || mailDirty }">{{ siteDirty && mailDirty ? '网站和邮件设置均未保存' : siteDirty ? '网站设置有未保存修改' : mailDirty ? '邮件设置有未保存修改' : '无未保存修改' }}</span>
      <n-button size="small" :disabled="!dirty || busy" @click="discard(activeTab === 'smtp')">取消修改</n-button>
      <n-button size="small" type="primary" :disabled="!dirty" :loading="busy" @click="activeTab === 'smtp' ? saveMail() : saveConfig()">
        <template #icon><n-icon><SaveOutline /></n-icon></template>
        {{ activeTab === 'smtp' ? '保存邮件设置' : '保存配置' }}
      </n-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { SaveOutline, MailOutline } from '@vicons/ionicons5'
import { useSystemConfig } from '@/composables/admin/useSystemConfig'


const sessionRoles = [
  { key: 'student', label: '学生' },
  { key: 'staff', label: '助教与教师' },
  { key: 'admin', label: '管理员及以上' },
] as const

const activeTab = ref<'website' | 'smtp'>('website')

const {
  config,
  isRoot,
  saveMail,
  siteDirty, mailDirty, discard,
  loading,
  sendingEmail,
  testEmailRecipient,
  contestIdValidation,
  contestValidationLoading,
  contestOptions,
  selectedContestInfo,
  clientIp,
  loginIpWhitelistText,

  smtpSecurityOptions,
  saveConfig,
  checkContestId,
  sendTestEmail,
} = useSystemConfig()
const dirty = computed(() => activeTab.value === 'smtp' ? mailDirty.value : siteDirty.value)
const busy = computed(() => loading.value || sendingEmail.value)
function changeRegistration(value: string) {
  if (value === 'open' && config.allowedEmailSuffixes.length) {
    if (!window.confirm('公开注册将清空邮箱后缀限制，是否继续？')) return
    config.allowedEmailSuffixes = []
  }
  config.allowRegister = value !== 'closed'
  if (config.allowRegister) config.registrationEmailRequired = value === 'email'
}
function onSuffixes(values: string[]) {
  if (values.length) config.registrationEmailRequired = true
}
function beforeUnload(event: BeforeUnloadEvent) {
  if (!siteDirty.value && !mailDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
onBeforeRouteLeave(() => !(siteDirty.value || mailDirty.value) || window.confirm('设置尚未保存，确定离开？'))
</script>

<style scoped lang="less">
.tab-content {
  padding: 16px 0 8px;
}

.config-form {
  max-width: 880px;
}

.tip-text {
  font-size: 12.5px;
  color: var(--oj-text-tertiary);
}

.mb-4 { margin-bottom: 16px; }
.save-bar {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background: var(--n-color, var(--oj-bg-card, var(--n-card-color)));
  border-top: 1px solid var(--oj-border-color);
  box-shadow: 0 -4px 12px rgb(0 0 0 / 4%);
  span { margin-right: auto; color: var(--oj-text-tertiary); font-size: 13px; }
  .changed { color: var(--oj-color-primary); }
}
</style>
