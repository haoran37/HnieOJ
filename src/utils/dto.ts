export interface TeamMemberBrief {
  id: number
  username: string
  name: string
}

export interface ScopedContestMeta {
  id: number
  title: string
  rule?: string
  start: number
  end: number
  rankPrivate?: boolean
}

export interface User {
  avatar?: string
  emailVerified?:boolean
  restricted?: boolean
  ips?: string[]
  resetRequired?: boolean
  accountType?: 'personal' | 'team'
  contestBatch?: string
  contestId?: number
  scopedContest?: ScopedContestMeta | null
  teamMembers?: TeamMemberBrief[]
  boundClasses?: BoundClass[]
  extra?: { qq?: string; phone?: string; grade?: string; classId?: string; collegeId?: string }
  lastLogin?: number
  created?: number
  awardCount?: number
  id: number
  username: string
  name: string
  role: string
  email?: string
  college?: string
  class?: string
  state?: string
}
export interface Stats {
  users: number
  problems: number
  total: number
  accepted: number
  waiting: number
}
export type ContestAccessMode = 'register' | 'password' | 'private'

export interface ContestModeMeta {
  id: number
  title: string
  rule?: string
  start: number
  end: number
  accessMode: ContestAccessMode
  rankPrivate: boolean
  teamSize: number
  ipRestricted: boolean
}

export interface BoundClass {
  id: string
  collegeId: string
  college: string
  grade: string
  name: string
}

export interface CollegeItem {
  id: string
  name: string
  gradeCount: number
  classCount: number
  studentCount: number
}

export interface GradeItem {
  collegeId: string
  college: string
  grade: string
  classCount: number
  studentCount: number
}

export interface AdminClassItem extends BoundClass {
  studentCount: number
  homeworkCount: number
  teachers: { id: number; username: string; name: string }[]
  assistants: { id: number; username: string; name: string }[]
}

export interface SessionWindow {
  uid: number
  idle: number
  expires: number
  seconds: number
}

export interface Config {
  session?: SessionWindow | null
  accountEmailEnabled?:boolean
  registrationEmailRequired?: boolean
  passwordResetEnabled?: boolean
  contestId?:number
  contestMeta?: ContestModeMeta | null
  serverTime?: number
  maintenanceMode?: boolean
  discussEnabled?: boolean
  discussPostingEnabled?: boolean
  websiteName?: string
  logoUrl?: string
  icpCode?: string
  registration: string
  notice: string
  languages: string[]
}
export interface Row {
  id: string
  title: string
  difficulty: number
  difficultyRating?: number
  tags: string[]
  source: string
  public: boolean
}
export interface ProblemRow extends Row {
  mode: string
  updated: number
  uploader: string
  total: number
  accepted: number
  status: string
}
export interface Sample {
  input: string
  output: string
}
export interface TestPair {
  name: string
  inputSize: number
  outputSize: number
  inputHash: string
  outputHash: string
  draft?: string
}

export interface Problem extends Row {
  body: string
  input: string
  output: string
  hint: string
  time: number
  memory: number
  type: number
  points: number
  hideCases: boolean
  strict: boolean
  languages: string[]
  examples: Sample[]
  testData?: { version: string; pairs: TestPair[] }
  mode: string
  checker?: { language: string; source: string }
}
export interface Verdict {
  status: string
  time: number
  memory: number
  score: number
}
export interface Submission extends Verdict {
  id: number
  userId: number
  username: string
  accountType?: 'personal' | 'team'
  problem: string
  title: string
  activity: number
  created: number
  language: string
  size: number
  judged: number
  revision: number
  code?: string
  message?: string
  cases?: Verdict[]
}
export interface Ranking {
  accepted: number
  class: string
  duplicate: number
  id: number
  username: string
  name: string
  solved: number
  total: number
}
export interface Activity {
  autoSimilarityCheck?: boolean
  ratingEnabled?: boolean
  ratingMaterials?: string
  ratingLocked?: boolean
  trainingOrder: number
  classIds: string[]
  classNames?: string[]
  classAllowed: boolean
  rankPrivate: boolean
  rankName: string
  itemSettings?: { problem: string; displayId: string; displayTitle: string; color: string }[]
  scope: string
  author: string
  created: number
  source: string
  tags: string[]
  link: string
  restricted: boolean
  eligible?: boolean
  participants: number
  count: number
  solved: number
  favorite: boolean
  favorites: number
  rating?: number
  ratingCount?: number
  myRating?: number
  id: number
  kind: string
  title: string
  body: string
  rule: string
  start: number
  end: number
  public: boolean
  accessMode?: ContestAccessMode
  ipRestricted?: boolean
  ipWhitelist?: string[]
  locked: boolean
  class: string
  teamSize: number
  freeze: number
  items: string[] | null
  joined: boolean
}
export interface ActivityDetail {
  activity: Activity
  myRankKey?: string
  ipDenied?: boolean
  stats?: {studentCount:number;submittedCount:number;averageScore:number}
  problems?: {
    id: string
    title: string
    displayId: string
    color: string
    score: number
    tags: string[]
    difficulty: number
    difficultyRating?: number
    accepted: number
    submitted: number
    solved: boolean
  }[]
  board?: {
    key?: string
    isTeam?: boolean
    members?: string[]
    studentName?: string
    username?: string
    name: string
    score: number
    penalty: number
    times: Record<string, number>
    wrong: Record<string, number>
    first: Record<string, boolean>
    solved: Record<string, boolean>
    results: Record<string, number>
  }[]
}
export interface Post {
  avatar?: string
  readAt?: number
  category: string
  starts: number
  ends: number
  requireRead: boolean
  problem: string
  views: number
  direction: number
  id: number
  kind: string
  title: string
  body: string
  author: string
  user: number
  recipient: number
  parent: number
  created: number
  modified: number
  pinned: boolean
  published: boolean
  votes: number
  voted: boolean
  replies: number
  delivered?: number
  link?: string
  ackCount?: number
  readCount?: number
}
export interface Review {
  previous?: User
  proposed?: User
  justification?: string
  file: number
  mime: string
  created: number
  reason: string
  college: string
  class: string
  email: string
  id: number
  uid: number
  username: string
  kind: string
  title: string
  body: string
  state: string
}
export interface JudgeRelease {
  version: string
  filename: string
  sha256: string
  downloadUrl: string
  installed: boolean
}

export interface JudgeInstalledVersion {
  version: string
  filename: string
  sha256: string
  size: number
  source: 'remote' | 'upload' | 'legacy'
  verified: boolean
  installedAt: number
  active: boolean
}

export interface JudgeInfo {
  version: string
  activeVersion?: string
  latestVersion?: string
  hasUpdate?: boolean
  installed: boolean
  running: string
  platform: string
  managed: boolean
  external: boolean
  controlMode?: boolean
  allowCustomUpload?: boolean
  supported: boolean
  availableReleases?: JudgeRelease[]
  installedVersions?: JudgeInstalledVersion[]
}
export const languages: Record<string, string> = {
  cpp: 'C++17',
  c: 'C11',
  python: 'Python 3',
  go: 'Go',
  java: 'Java',
}
export const levels = ['', '入门', '简单', '中等', '困难', '挑战']
export const kinds: Record<string, string> = {
  training: '题单',
  contest: '竞赛',
  homework: '作业',
  announcement: '公告',
  notice: '通知',
  discuss: '讨论',
}
export const states: Record<string, string> = {
  active: '正常',
  pending: '待审核',
  disabled: '已停用',
  approved: '已通过',
  rejected: '已驳回',
}
export const roles: Record<string, string> = {
  ROOT: '超级管理员',
  ADMIN: '管理员',
  TEACHER: '教师',
  TA: '助教',
  STUDENT: '学生',
}
export const options = (map: Record<string, string>) =>
  Object.entries(map).map(([value, label]) => ({ value, label }))
export const date = (n: number) =>
  n
    ? new Date(n * 1000).toLocaleString('zh-CN', {
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '不限'
export const phase = (a: Activity) =>
  Date.now() < a.start * 1000 ? '未开始' : a.end && Date.now() >= a.end * 1000 ? '已结束' : '进行中'
export const pending = (s: string) => ['Pending', 'Compiling', 'Running'].includes(s)

export interface Award {
  id: number
  title: string
  awarded: number
}

export interface Profile {
  distribution: { name: string; value: number }[]
  points: { day: string; points: number; reason?: string }[]
  votes: { day: string; points: number }[]
  user: User
  solved: string[]
  wrong: string[]
  awards: string[]
  awardDetails: Award[]
  rating: number | null
  release?: number
  updated?: number
  legacy?: boolean
  peak?: number | null
  practice?: number
  confirmed?: number | null
  contests?: number
  families?: number
  hold?: number
  likes?: number
  monthContribution?: number
  legacyVotes?: number
  contribution: number
  history: Record<string, number>
}
