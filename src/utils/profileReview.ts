import type { Review, User } from './dto'

const fields: Array<[string, (user?: User) => string | undefined]> = [
  ['姓名', (user) => user?.name],
  ['邮箱', (user) => user?.email],
  ['学院', (user) => user?.college],
  ['班级', (user) => user?.class],
  ['年级', (user) => user?.extra?.grade],
  ['手机号', (user) => user?.extra?.phone],
  ['QQ', (user) => user?.extra?.qq],
]

export function profileDifferences(review: Review) {
  return fields.flatMap(([label, read]) => {
    const before = read(review.previous) || ''
    const after = read(review.proposed) || ''
    return before === after ? [] : [{ label, before, after }]
  })
}

const statuses: Record<string, string> = {
  pending: '待审核', approved: '已通过', rejected: '已打回', withdrawn: '已撤回', revoked: '已撤销',
}
export const profileReviewStatus = (state: string) => statuses[state] || state
