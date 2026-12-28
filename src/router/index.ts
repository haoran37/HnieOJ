import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './routers'
import { useUserStore, UserRole } from '@/stores/userStore'
import { canAccessAdmin } from './adminAccess'
import { loadingBar, message } from '@/utils/discreteApi'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(_, __, savedPosition) {
    if (savedPosition) {
      return savedPosition
    }
    return { top: 0 }
  },
})

/**
 * 全局前置守卫
 */
router.beforeEach((to, _, next) => {
  loadingBar.start()
  const userStore = useUserStore()

  const selectedContest = userStore.config.contestId
  if (!selectedContest && to.name === 'ContestMode') {
    next({ name: 'Home' })
    return
  }
  if (selectedContest && !userStore.isAdmin) {
    const cidStr = String(selectedContest)
    const phase = userStore.getContestPhase()
    const meta = userStore.config.contestMeta
    const sameContest = String(to.params.contestId) === cidStr
    const isScoreboard = sameContest && to.name === 'ContestScoreboard'
    const canGuestBoard = Boolean(isScoreboard && meta && !meta.rankPrivate)
    const passwordChange =
      to.name === 'UserSetting' &&
      userStore.userInfo.resetRequired &&
      String(to.params.uid) === userStore.userInfo.id

    if (passwordChange) {
      next()
      return
    }

    if (phase === 'upcoming') {
      if (['ContestMode', 'Login', 'Forbidden'].includes(String(to.name))) {
        next()
        return
      }
      next({ name: 'ContestMode' })
      return
    }

    if (phase === 'ended') {
      if (['ContestMode', 'Login', 'Forbidden'].includes(String(to.name)) || canGuestBoard) {
        next()
        return
      }
      next({ name: 'ContestMode' })
      return
    }

    // phase === 'running' (or fallback while meta is loading)
    if (!userStore.isLogin) {
      if (['ContestMode', 'Login', 'Forbidden'].includes(String(to.name)) || canGuestBoard) {
        next()
        return
      }
      next({ name: 'ContestMode' })
      return
    }

    // Logged-in non-admin during running contest: redirect ContestMode/non-contest routes directly to the contest
    const activityParam = String(to.query.activity || to.query.cid || '')
    const scopedProblem = to.name === 'ProblemDetail' && activityParam === cidStr
    const scopedStatus = to.name === 'StatusList' && activityParam === cidStr
    const contestTab =
      sameContest && ['ContestDetail', 'ContestDescription', 'ContestProblems', 'ContestScoreboard'].includes(String(to.name))
    const allowed = ['Login', 'StatusDetail', 'StatusCode', 'StatusInfo', 'Forbidden'].includes(
      String(to.name),
    )
    if (!contestTab && !scopedProblem && !scopedStatus && !allowed) {
      next({ name: 'ContestDetail', params: { contestId: cidStr } })
      return
    }
  }

  // Account-level weakened contest mode for contest-scoped accounts (team & batch-generated personal)
  if (!selectedContest && userStore.scopedContestId > 0) {
    const cidStr = String(userStore.scopedContestId)
    const passwordChange =
      to.name === 'UserSetting' &&
      userStore.userInfo.resetRequired &&
      String(to.params.uid) === userStore.userInfo.id
    if (passwordChange) {
      next()
      return
    }
    const sameContest = String(to.params.contestId) === cidStr
    const activityParam = String(to.query.activity || to.query.cid || '')
    const scopedProblem = to.name === 'ProblemDetail' && activityParam === cidStr
    const scopedStatus = to.name === 'StatusList' && activityParam === cidStr
    const contestTab =
      sameContest && ['ContestDetail', 'ContestDescription', 'ContestProblems', 'ContestScoreboard'].includes(String(to.name))
    const allowed = ['Login', 'StatusDetail', 'StatusCode', 'StatusInfo', 'Forbidden'].includes(
      String(to.name),
    )
    if (!contestTab && !scopedProblem && !scopedStatus && !allowed) {
      next({ name: 'ContestDetail', params: { contestId: cidStr } })
      return
    }
  }

  // 讨论模块开关拦截
  if (userStore.config.discussEnabled === false) {
    const rName = String(to.name)
    const isAdminPreview = rName === 'DiscussDetail' && userStore.isAdmin && to.query.manage === '1'
    if (['DiscussList', 'DiscussAdd', 'UserDiscuss'].includes(rName) || (rName === 'DiscussDetail' && !isAdminPreview)) {
      message.warning('讨论功能暂未开放')
      next(rName === 'UserDiscuss' ? { name: 'UserHome', params: { uid: to.params.uid } } : { name: 'Home' })
      loadingBar.finish()
      return
    }
  }
  if (
    to.name === 'DiscussAdd' &&
    userStore.config.discussPostingEnabled === false &&
    !userStore.isAdmin
  ) {
    message.warning('当前暂停发布新讨论')
    next({ name: 'DiscussList' })
    loadingBar.finish()
    return
  }

  // 常量路由直接放行
  if (to.meta.constant === true) {
    next()
    return
  }

  // 登录拦截
  if (!userStore.isLogin) {
    message.warning('请先登录')
    next({ name: 'Login', query: { redirect: to.fullPath } })
    loadingBar.error()
    return
  }

  const { requireAdmin, roles } = to.meta

  if (
    ['UserSetting', 'UserMessage'].includes(String(to.name)) &&
    String(to.params.uid) !== userStore.userInfo.id
  ) {
    next({ name: 'Forbidden' })
    return
  }

  if (requireAdmin && to.name === 'AdminDashboard' && userStore.userInfo.role === UserRole.TA) {
    next({ name: 'AdminProblemRejudge' })
    return
  }

  // 后台权限检查
  if (requireAdmin && !canAccessAdmin(String(to.name), userStore.userInfo.role)) {
    message.error('权限不足，无法访问后台管理系统')
    next({ name: 'Forbidden' })
    loadingBar.error()
    return
  }

  // 角色检查
  if (roles && roles.length > 0) {
    const userRole = userStore.userInfo.role
    if (!roles.includes(userRole)) {
      message.error('当前账号权限不足以访问此功能')
      next({ name: 'NotFound' })
      loadingBar.error()
      return
    }
  }

  next()
})

router.afterEach(() => {
  loadingBar.finish()
})

router.onError((error) => {
  loadingBar.error()
  console.error('路由导航出错:', error)
})

export default router
