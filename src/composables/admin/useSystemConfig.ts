import { api, loadData } from '@/utils/api'
import { useUserStore, UserRole } from '@/stores/userStore'
import type { Config } from '@/utils/dto'
import { ref, reactive, onMounted, computed } from 'vue'
import { useMessage } from 'naive-ui'

export interface SystemConfig {
  // Website Settings
  websiteName: string
  logoUrl: string
  icpCode: string
  allowRegister: boolean
  notice: string
  registrationEmailRequired: boolean
  passwordResetEnabled: boolean
  review: boolean
  allowedEmailSuffixes: string[]
  sessionPolicy: {
    idleEnabled: boolean
    student: { minutes: number; hours: number }
    staff: { minutes: number; hours: number }
    admin: { minutes: number; hours: number }
  }
  maintenanceMode: boolean
  intranetAccessOnly: boolean
  loginIpRestricted: boolean
  loginIpWhitelist: string[]
  accountEmailEnabled:boolean
  contestMode: boolean
  contestId: string

  // SMTP Settings
  smtpHost: string
  smtpPort: number
  smtpEmail: string
  smtpNickname: string
  smtpPassword: string
  smtpSecurity: 'NONE' | 'SSL' | 'TLS'

  submissionInterval: number
}

export function useSystemConfig() {
  const message = useMessage()
  const userStore = useUserStore()
  const isRoot = computed(() => userStore.userInfo.role === UserRole.ROOT)

  const loading = ref(false)
  const sendingEmail = ref(false)

  // Test Email State
  const testEmailRecipient = ref('')

  // Contest ID Validation State
  const contestValidationLoading=ref(false)
  const contestOptions = ref<Array<{ label: string; value: string; accessMode: string; ended: boolean }>>([])
  const clientIp = ref('')
  const loginIpWhitelistText = ref('')
  const selectedContestInfo = ref<{
    id: number
    title: string
    accessMode: string
    start: number
    end: number
    ended: boolean
    ipRestricted: boolean
    whitelistCount: number
  } | null>(null)
  const contestIdValidation = reactive({
    status: undefined as 'success' | 'error' | 'warning' | undefined,
    message: '',
    loading: false,
  })

  // Config State
  const config = reactive<SystemConfig>({
    websiteName: 'HNIEOJ',
    logoUrl: '',
    icpCode: '',
    allowRegister: true,
    notice:'',
    registrationEmailRequired: false,
    passwordResetEnabled: false,
    review: false,
    allowedEmailSuffixes: [],
    sessionPolicy: {
      idleEnabled: true,
      student: { minutes: 60, hours: 168 },
      staff: { minutes: 60, hours: 72 },
      admin: { minutes: 30, hours: 24 },
    },
    maintenanceMode: false,
    intranetAccessOnly: false,
    loginIpRestricted: false,
    loginIpWhitelist: [],
    accountEmailEnabled:false,
    contestMode: false,
    contestId: '',

    smtpHost: '',
    smtpPort: 465,
    smtpEmail: '',
    smtpNickname: 'HnieOJ',
    smtpPassword: '',
    smtpSecurity: 'SSL',


    submissionInterval: 5,
  })

  const savedSite = ref('')
  const savedMail = ref('')
  const snapshot = (mail: boolean) => JSON.stringify(Object.fromEntries(
    Object.entries({ ...config, loginIpWhitelistText: loginIpWhitelistText.value })
      .filter(([key]) => key.startsWith('smtp') === mail),
  ))
  const siteDirty = computed(() => !!savedSite.value && savedSite.value !== snapshot(false))
  const mailDirty = computed(() => !!savedMail.value && savedMail.value !== snapshot(true))
  function discard(mail: boolean) {
    const saved = mail ? savedMail.value : savedSite.value
    if (!saved) return
    const { loginIpWhitelistText: rules, ...values } = JSON.parse(saved)
    Object.assign(config, values)
    if (!mail) loginIpWhitelistText.value = rules
  }

  const smtpSecurityOptions = [
    { label: 'SSL', value: 'SSL' },
    { label: 'TLS', value: 'TLS' },
  ]

  const accessModeLabels: Record<string, string> = {
    register: '公开报名',
    password: '口令报名',
    private: '私有白名单',
  }

  const loadContestOptions = async () => {
    try {
      const rows = await api<{ rows: Array<{ id: number; title: string; scope: string; public: boolean; accessMode?: string; end: number }> }>(
        '/activities?kind=contest&manage=1&paged=1&page=1&size=200',
      )
      const nowSec = Math.floor(Date.now() / 1000)
      contestOptions.value = (rows.rows || [])
        .filter((r) => r.public && r.scope !== 'EXTERNAL')
        .map((r) => {
          const ended = r.end > 0 && nowSec >= r.end
          const modeLabel = accessModeLabels[r.accessMode || 'register'] || '公开报名'
          return {
            value: String(r.id),
            label: `#${r.id} · ${r.title} [${modeLabel}]${ended ? '（已结束）' : ''}`,
            accessMode: r.accessMode || 'register',
            ended,
          }
        })
    } catch {
      // ignore contest list fetch failure
    }
  }

  const fetchConfig = () =>
    loadData(loading, async () => {
      const site = await api<Omit<Config & SystemConfig,'contestId'> & {contestId?:number; clientIp?: string}>('/admin/config')
      const { websiteName, logoUrl, icpCode, submissionInterval, allowedEmailSuffixes } = site
      Object.assign(config, {
        sessionPolicy: site.sessionPolicy ?? config.sessionPolicy,
        maintenanceMode: site.maintenanceMode,
        notice:site.notice,
        accountEmailEnabled:site.accountEmailEnabled,
        intranetAccessOnly:site.intranetAccessOnly,
        loginIpRestricted: Boolean(site.loginIpRestricted),
        loginIpWhitelist: site.loginIpWhitelist || [],
        contestMode:site.contestMode,
        contestId:site.contestId?String(site.contestId):"",
        websiteName,
        logoUrl,
        icpCode,
        submissionInterval,
        allowedEmailSuffixes: allowedEmailSuffixes || [],
      })
      clientIp.value = site.clientIp || ''
      loginIpWhitelistText.value = (site.loginIpWhitelist || []).join('\n')
      await loadContestOptions()
      if (config.contestMode && config.contestId) {
        await checkContestId()
      }
      config.allowRegister = site.registration !== 'closed'
      config.review = site.registration === 'review'
      config.registrationEmailRequired = !!site.registrationEmailRequired
      config.passwordResetEnabled = !!site.passwordResetEnabled
      savedSite.value = snapshot(false)
      if (isRoot.value) {
        Object.assign(config, await api('/admin/smtp'), { smtpPassword: '' })
        savedMail.value = snapshot(true)
      }
    })
  const saveConfig = () =>
    loadData(loading, async () => {
      const { websiteName, logoUrl, icpCode, submissionInterval } = config
      const allowedEmailSuffixes = config.allowedEmailSuffixes.map(v => v.trim().replace(/^@/, '').toLowerCase())
      if (config.maintenanceMode && !JSON.parse(savedSite.value).maintenanceMode &&
          !window.confirm('开启维护将立即下线所有非管理员用户，确定保存？')) return
      const registration = !config.allowRegister ? 'closed' : config.review ? 'review' : 'open'
      const submitted = snapshot(false)
      await api(
        '/admin/config',
        {
          registration,
          registrationEmailRequired: config.registrationEmailRequired || allowedEmailSuffixes.length > 0,
          passwordResetEnabled: config.passwordResetEnabled,
          notice:config.notice,
          websiteName,
          logoUrl,
          icpCode,
          submissionInterval,
          allowedEmailSuffixes,
          sessionPolicy: config.sessionPolicy,
          maintenanceMode: config.maintenanceMode,
          accountEmailEnabled:config.accountEmailEnabled,
          intranetAccessOnly:config.intranetAccessOnly,
          loginIpRestricted: config.loginIpRestricted,
          loginIpWhitelist: loginIpWhitelistText.value.split(/[\s,，]+/).map((s) => s.trim()).filter(Boolean),
          contestMode:config.contestMode,
          contestId:Number(config.contestId)||0,
        },
        'PUT',
      )
      savedSite.value = submitted
      await userStore.refresh()
      message.success('网站设置已保存')
    })
  const saveMail = () =>
    loadData(sendingEmail, async () => {
      const { smtpHost, smtpPort, smtpEmail, smtpNickname, smtpPassword, smtpSecurity } = config
      await api(
        '/admin/smtp',
        { smtpHost, smtpPort, smtpEmail, smtpNickname, smtpPassword, smtpSecurity },
        'PUT',
      )
      config.smtpPassword = ''
      savedMail.value = snapshot(true)
      message.success('邮件设置已保存')
    })
  const sendTestEmail = () =>
    loadData(sendingEmail, async () => {
      await api('/admin/smtp/test', { recipient: testEmailRecipient.value })
      message.success('测试邮件已发送')
    })
  const checkContestId=()=>loadData(contestValidationLoading,async()=>{
    selectedContestInfo.value = null
    if(!config.contestId.trim())return
    try{
      const selected=await api<{
        id: number
        title:string
        accessMode: string
        start: number
        end: number
        ended: boolean
        ipRestricted: boolean
        whitelistCount: number
      }>('/admin/contest-mode/check?id='+encodeURIComponent(config.contestId))
      selectedContestInfo.value = selected
      contestIdValidation.status = selected.ended ? 'warning' : 'success'
      contestIdValidation.message = selected.ended
        ? `${selected.title}（比赛已结束，当前仅开放榜单）`
        : selected.title
    }catch(e){
      contestIdValidation.status="error"
      contestIdValidation.message=(e as Error).message
    }
  })
  onMounted(() => {
    fetchConfig()
  })

  return {
    config,
    isRoot,
    saveMail,
    siteDirty, mailDirty, discard,
    loading,
    sendingEmail,
    testEmailRecipient,
    contestIdValidation,contestValidationLoading,
    contestOptions,
    selectedContestInfo,
    clientIp,
    loginIpWhitelistText,

    smtpSecurityOptions,
    fetchConfig,
    saveConfig,
    checkContestId,
    sendTestEmail,
  }
}
