import { api, message } from '@/utils/api'
import type { User, Config, Profile, TeamMemberBrief, ScopedContestMeta } from '@/utils/dto'
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

// 角色枚举
export enum UserRole {
  GUEST = 'GUEST', // 未登录
  STUDENT = 'STUDENT', // 学生
  TA = 'TA', // 助教/志愿者
  TEACHER = 'TEACHER', // 教师
  ADMIN = 'ADMIN', // 系统管理员
  ROOT = 'ROOT', // 超级管理员
}

// 用户信息类型
export interface UserInfo {
  emailVerified?: boolean
  resetRequired?: boolean
  accountType?: 'personal' | 'team'
  contestId?: number
  scopedContest?: ScopedContestMeta | null
  teamMembers?: TeamMemberBrief[]
  id: string
  username: string
  name: string
  email?: string
  role: UserRole
  extra?: User['extra']
  avatar?: string
  college?: string
  class?: string
}

export const useUserStore = defineStore('user', () => {
  const guest = (): UserInfo => ({
    id: '',
    username: '',
    name: '',
    role: UserRole.GUEST,
    avatar: '',
    college: '',
    class: '',
    email: '',
  })
  const userInfo = ref<UserInfo>(guest())
  const acceptedProblems = ref(new Set<string>())
  const wrongProblems = ref(new Set<string>())
  const config = ref<Config>({ registration: 'closed', notice: '', languages: [] })
  const siteName = computed(() => config.value.websiteName?.trim() || 'HNIEOJ')
  const accountActionsEnabled = computed(() => !config.value.maintenanceMode && !config.value.contestId)
  const canRegister = computed(() => accountActionsEnabled.value && config.value.registration !== 'closed')
  const canResetPassword = computed(() => accountActionsEnabled.value && !!config.value.passwordResetEnabled)
  const legacyRating = ref(false)
  const rating = ref<number | null>(null)
  const contribution = ref(0)
  const clockOffsetMs = ref(0)
  const isContestLocked = computed(() => Boolean(config.value.contestId) && !isAdmin.value)
  const scopedContestId = computed(() =>
    !isAdmin.value && userInfo.value.contestId && userInfo.value.contestId > 0
      ? userInfo.value.contestId
      : 0,
  )
  const isAccountContestLocked = computed(() => scopedContestId.value > 0)
  const effectiveContestId = computed(() => config.value.contestId || scopedContestId.value || 0)
  const isNavRestricted = computed(() => isContestLocked.value || isAccountContestLocked.value)
  function getContestPhase(
    nowMs = Date.now() + clockOffsetMs.value,
  ): 'upcoming' | 'running' | 'ended' | null {
    const meta = config.value.contestMeta
    if (!config.value.contestId || !meta) return null
    if (nowMs < meta.start * 1000) return 'upcoming'
    if (meta.end > 0 && nowMs >= meta.end * 1000) return 'ended'
    return 'running'
  }
  function getScopedContestPhase(
    nowMs = Date.now() + clockOffsetMs.value,
  ): 'upcoming' | 'running' | 'ended' | null {
    const meta = userInfo.value.scopedContest
    if (!scopedContestId.value || !meta) return null
    if (nowMs < meta.start * 1000) return 'upcoming'
    if (meta.end > 0 && nowMs >= meta.end * 1000) return 'ended'
    return 'running'
  }

  // 是否已登录
  const isLogin = computed(() => !!userInfo.value.id)

  // 是否绑定邮箱
  const isEmailBound = computed(() => !!userInfo.value.email)

  // 是否是学生及以上
  const isStudent = computed(() => {
    const roles = [UserRole.STUDENT, UserRole.TA, UserRole.TEACHER, UserRole.ADMIN, UserRole.ROOT]
    return roles.includes(userInfo.value.role)
  })

  // 是否是助教及以上（工作人员）
  const isStaff = computed(() => {
    const roles = [UserRole.TA, UserRole.TEACHER, UserRole.ADMIN, UserRole.ROOT]
    return roles.includes(userInfo.value.role)
  })

  // 是否是教师及以上
  const isTeacher = computed(() => {
    const roles = [UserRole.TEACHER, UserRole.ADMIN, UserRole.ROOT]
    return roles.includes(userInfo.value.role)
  })

  // 是否是管理员
  const isAdmin = computed(() => {
    const roles = [UserRole.ADMIN, UserRole.ROOT]
    return roles.includes(userInfo.value.role)
  })

  // 检查题目状态
  const getProblemStatus = (pid: string) => {
    if (acceptedProblems.value.has(pid)) return 'AC'
    if (wrongProblems.value.has(pid)) return 'WA'
    return 'TODO'
  }

  let generation = 0
  let configRequest = 0

  async function syncConfig() {
    const request = ++configRequest
    try {
      const site = await api<Config>('/config')
      if (request !== configRequest) return
      config.value = site
    } catch {
      // A temporary network failure must not end a session.
    }
  }

  function clear() {
    generation++
    userInfo.value = guest()
    acceptedProblems.value.clear()
    wrongProblems.value.clear()
    rating.value = null
    contribution.value = 0
  }

  async function refresh() {
    const request = ++generation
    const siteRequest = ++configRequest
    const [site, meResult] = await Promise.all([
      api<Config>('/config'),
      api<User>('/me').catch(() => null),
    ])
    if (generation !== request) return
    if (siteRequest === configRequest) config.value = site
    if (typeof site.serverTime === 'number' && site.serverTime > 0) {
      clockOffsetMs.value = site.serverTime * 1000 - Date.now()
    }
    clear()
    if (!meResult?.id || (config.value.maintenanceMode && !['ADMIN', 'ROOT'].includes(meResult.role))) return
    const current = generation
    userInfo.value = {
      ...guest(),
      ...meResult,
      id: String(meResult.id),
      role: meResult.role as UserRole,
      accountType: meResult.accountType || 'personal',
      contestId: meResult.contestId || 0,
      scopedContest: meResult.scopedContest || null,
      teamMembers: meResult.teamMembers || [],
    }
    if (isContestLocked.value || isAccountContestLocked.value) return
    try {
      const summary = await api<Profile>('/users/' + meResult.id)
      if (current !== generation) return
      acceptedProblems.value = new Set(summary.solved)
      wrongProblems.value = new Set(summary.wrong)
      legacyRating.value = !!summary.legacy
      rating.value = summary.rating
      contribution.value = summary.contribution
    } catch {
      // ignore non-fatal profile summary failures during restricted modes
    }
  }

  async function logout() {
    try {
      await api('/auth/logout', {})
      clear()
      return true
    } catch (e) {
      message.error((e as Error).message)
      return false
    }
  }

  return {
    userInfo,
    config,
    siteName,
    canRegister,
    canResetPassword,
    syncConfig,
    legacyRating,
    rating,
    contribution,
    acceptedProblems,
    wrongProblems,
    isLogin,
    isEmailBound,
    isStudent,
    isStaff,
    isTeacher,
    isAdmin,
    isContestLocked,
    scopedContestId,
    isAccountContestLocked,
    effectiveContestId,
    isNavRestricted,
    clockOffsetMs,
    getContestPhase,
    getScopedContestPhase,
    UserRole,
    getProblemStatus,
    refresh,
    clear,
    logout,
  }
})
