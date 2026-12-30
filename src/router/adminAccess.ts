import { UserRole } from '@/stores/userStore'

const adminOnly = new Set([
  'AdminAnnouncement', 'AdminNotice', 'AdminUserList', 'AdminOrganization',
  'AdminUserRegistration', 'AdminUserChange', 'AdminUserAchievement',
  'AdminPermission', 'AdminDiscussList', 'AdminConfig', 'AdminScores', 'AdminContestAchievement',
])

export function canAccessAdmin(name: string, role: UserRole) {
  if (role === UserRole.ROOT || role === UserRole.ADMIN) return true
  if (role === UserRole.TEACHER) return !adminOnly.has(name)
  return role === UserRole.TA && name === 'AdminProblemRejudge'
}
