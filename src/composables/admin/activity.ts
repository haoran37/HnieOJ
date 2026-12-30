import { api, confirmAction, loadData as load, pageData } from '@/utils/api'
import { date, levels, type Activity, type ProblemRow } from '@/utils/dto'
import { h, ref, watch, type Ref } from 'vue'
import { NButton, NPopconfirm, useMessage } from 'naive-ui'

export async function listActivities(
  kind: string,
  q: string,
  pagination: { page: number; pageSize: number; itemCount: number },
  extraParams?: Record<string, string | number | undefined>,
) {
  const data = await pageData<Activity>('/activities', {
    kind,
    manage: 1,
    q,
    page: pagination.page,
    size: pagination.pageSize,
    ...extraParams,
  })
  pagination.itemCount = data.total
  return data.rows.map((a) => ({
    ...a,
    [kind + 'Id']: a.id,
    author: a.author,
    status: a.public,
    problemCount: a.count,
    startTime: date(a.start),
    endTime: date(a.end),
    createTime: date(a.created),
    type: a.rule === 'OI' ? 'IOI' : a.rule,
    auth: a.scope === 'EXTERNAL' ? 'External' : 'Internal',
    permission:
      a.kind === 'contest'
        ? a.accessMode === 'private' || a.accessMode === 'password'
          ? 'Private'
          : 'Public'
        : a.restricted || a.locked
          ? 'Private'
          : 'Public',
    accessMode:
      a.accessMode === 'private' || a.accessMode === 'password'
        ? a.accessMode
        : a.restricted
          ? 'private'
          : a.locked
            ? 'password'
            : 'register',
    tags: a.tags.map((name) => ({ name })),
  }))
}
export function indexToContestLabel(index: number): string {
  let n = index
  let label = ''
  do {
    label = String.fromCharCode(65 + (n % 26)) + label
    n = Math.floor(n / 26) - 1
  } while (n >= 0)
  return label
}

export function nextContestLabel(problems: { displayId?: string }[]): string {
  const used = new Set(problems.map((p) => (p.displayId || '').trim().toUpperCase()).filter(Boolean))
  let i = 0
  while (used.has(indexToContestLabel(i))) {
    i++
  }
  return indexToContestLabel(i)
}

type Question = { id: string; title: string; difficulty: number }
function question(p: Question) {
  return { id: p.id, problemId: p.id, title: p.title, difficulty: levels[p.difficulty] }
}
export function addProblems(
  rows: Question[],
  problems: { problemId: string; displayId?: string }[],
  autoLabel = false,
): number {
  const existing = new Set(problems.map((x) => x.problemId))
  let added = 0
  for (const p of rows) {
    if (!p?.id || existing.has(p.id)) continue
    const nextItem: { id: string; problemId: string; title: string; difficulty: string; displayId?: string } =
      question(p)
    if (autoLabel) {
      nextItem.displayId = nextContestLabel(problems)
    }
    problems.push(nextItem)
    existing.add(p.id)
    added++
  }
  return added
}
export async function addProblem(
  input: Ref<string>,
  problems: { problemId: string; displayId?: string }[],
  loading: Ref<boolean>,
  autoLabel = false,
) {
  const id = input.value.trim()
  if (!id || loading.value) return
  await load(loading, async () => {
    if (problems.some((x) => x.problemId === id)) {
      throw Error('题目已在列表中')
    }
    let p: ProblemRow
    try {
      p = await api<ProblemRow>('/admin/problems/' + encodeURIComponent(id))
    } catch {
      throw Error(`未找到编号为 "${id}" 的题目（请填写完整 Display ID，如 P1001、H1000，或点击「从题库选择」）`)
    }
    if (problems.some((x) => x.problemId === p.id)) {
      throw Error('题目已在列表中')
    }
    const nextItem: { id: string; problemId: string; title: string; difficulty: string; displayId?: string } =
      question(p)
    if (autoLabel) {
      nextItem.displayId = nextContestLabel(problems)
    }
    problems.push(nextItem)
    input.value = ''
  })
}
export async function readActivity(id: string) {
  const { activity: a, problems, accounts } = await api<{
    activity: Activity
    problems: (Question & { displayId: string; displayTitle: string; color: string })[]
    accounts: {
      uid: number
      username: string
      name?: string
      accountType?: 'personal' | 'team'
      type?: 'Personal' | 'Team'
      contestId?: number
      state?: string
      contestBatch?: string
      teamMembers?: { id: number; username: string; name: string }[]
    }[]
  }>('/admin/activities/' + id)
  return {
    title: a.title,
    description: a.body,
    status: a.public,
    rule: a.rule,
    source: a.source,
    timeRange: [a.start * 1000, a.end * 1000],
    targetClassIds: a.classIds || [],
    legacyClass: a.class,
    teamSize: a.teamSize,
    freeze: a.freeze,
    rankPrivate: a.rankPrivate,
    rankName: a.rankName,
    problems: problems.map((p) => ({
      ...question(p),
      displayId: p.displayId,
      displayTitle: p.displayTitle,
      color: p.color,
    })),
    ...(a.kind === 'training'
      ? {
          type: a.scope === 'USER' ? 'User' : 'Official',
          tags:a.tags,
          trainingOrder:a.trainingOrder,
          locked: a.locked,
          permission: a.locked || a.restricted ? 'Private' : 'Public',
          accountList: accounts,
        }
      : {}),
    ...(a.kind === 'homework'
      ? {
          tags: a.tags,
          accountNames: accounts.map((account) => account.username).join('\n'),
        }
      : {}),
    ...(a.kind === 'contest'
      ? {
          auth: a.scope === 'EXTERNAL' ? 'External' : a.scope === 'USER' ? 'User' : 'Internal',
          autoSimilarityCheck: Boolean(a.autoSimilarityCheck),
          ratingEnabled: Boolean(a.ratingEnabled),
          ratingLocked: Boolean(a.ratingLocked),
          ratingMaterials: a.ratingMaterials || '',
          type: a.rule === 'OI' ? 'IOI' : 'ACM',
          accessMode:
            a.accessMode === 'private' || a.accessMode === 'password'
              ? a.accessMode
              : a.restricted
                ? 'private'
                : a.locked
                  ? 'password'
                  : 'register',
          permission:
            a.accessMode === 'private' || a.accessMode === 'password' || a.locked || a.restricted
              ? 'Private'
              : 'Public',
          ipRestricted: Boolean(a.ipRestricted),
          ipWhitelistText: (a.ipWhitelist || []).join('\n'),
          locked: a.locked,
          freezeEnabled: (a.freeze || 0) > 0,
          teamMode: (a.teamSize || 1) > 1 ? 'team' : 'single',
          accountList: accounts,
          customTags: a.tags,
          link: a.link,
        }
      : {}),
  }
}
interface Form {
  autoSimilarityCheck?: boolean
  ratingEnabled?: boolean
  ratingMaterials?: string
  title: string
  description: string
  status: boolean
  problems: { problemId: string; displayId?: string; displayTitle?: string; color?: string }[]
  rankPrivate?: boolean
  rankName?: string
  legacyClass?: string
  type?: string
  rule?: string
  timeRange?: [number, number] | null
  targetClassIds?: string[]
  auth?: string
  permission?: string
  accessMode?: 'register' | 'password' | 'private'
  ipRestricted?: boolean
  ipWhitelistText?: string
  freezeEnabled?: boolean
  teamMode?: 'single' | 'team'
  locked?: boolean
  key?: string
  accountList?: {
    uid: number | string
    username?: string
    name?: string
    pending?: boolean
    password?: string
    members?: string[]
    ips?: string[]
    resetRequired?: boolean
    contestBatch?: string
  }[]
  accountNames?: string
  trainingOrder?:number
  tags?: string[]
  customTags?: string[]
  teamSize?: number
  freeze?: number
  link?: string
  source?: string
}
export async function saveActivity(kind: string, f: Form, id?: string) {
  if (kind === 'contest' && f.auth === 'User') throw Error('自主创建赛暂未开放')
  const external = f.auth === 'External'
  const isContest = kind === 'contest' && !external
  const accessMode = isContest ? f.accessMode || 'register' : undefined
  const restricted = isContest
    ? accessMode === 'private' || accessMode === 'password'
    : !external && f.permission === 'Private'
  const ipWhitelist = (f.ipWhitelistText || '')
    .split(/[\s,，]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (kind !== 'training' && !f.timeRange) throw Error('请选择起止时间')
  if (isContest) {
    if (accessMode === 'password' && !f.locked && !f.key?.trim()) {
      throw Error('口令报名模式必须设置报名口令')
    }
    if (accessMode === 'private' && f.status && !f.accountList?.length) {
      throw Error('发布私有白名单比赛前请至少添加一个白名单账号')
    }
    if (f.ipRestricted && !ipWhitelist.length) {
      throw Error('启用 IP 范围限制时请填写至少一条 IP 或网段')
    }
  } else if (restricted && !f.locked && !f.key && !f.accountList?.length) {
    throw Error('受限活动需要设置口令或限定账号')
  }
  const effectiveTeamSize = isContest ? (f.teamMode === 'team' ? 2 : 1) : f.teamSize || 1
  const effectiveFreeze =
    kind === 'contest' && f.freezeEnabled === false ? 0 : f.freeze || 0
  const existingAccounts =
    kind === 'homework'
      ? undefined
      : isContest
        ? accessMode === 'private'
          ? (f.accountList || []).filter((a) => !a.pending).map((a) => Number(a.uid))
          : []
        : restricted
          ? f.accountList?.filter((a) => !a.pending).map((a) => Number(a.uid))
          : []
  const pendingAccounts =
    isContest && !id && accessMode === 'private'
      ? (f.accountList || [])
          .filter((a) => a.pending)
          .map((a) => ({
            name: a.name || '',
            password: a.password || '',
            members: a.members || [],
            ips: a.ips || [],
            resetRequired: Boolean(a.resetRequired),
            batchTag: a.contestBatch || '',
          }))
      : []
  const body = {
    kind,
    title: f.title,
    body: f.description,
    rule: kind === 'contest' ? (f.type === 'IOI' ? 'OI' : 'ACM') : f.rule || (kind === 'homework' ? 'OI' : 'ACM'),
    public: f.status,
    accessMode: isContest ? accessMode : undefined,
    ...(kind === 'contest' ? {
      autoSimilarityCheck: !external && Boolean(f.autoSimilarityCheck),
      ratingEnabled: !external && Boolean(f.ratingEnabled),
      ratingMaterials: !external && f.ratingEnabled ? f.ratingMaterials?.trim() : '',
    } : {}),
    ipRestricted: !external && Boolean(f.ipRestricted),
    ipWhitelist: !external && f.ipRestricted ? ipWhitelist : [],
    teamSize: effectiveTeamSize,
    trainingOrder:f.trainingOrder || 0,
    freeze: effectiveFreeze,
    class: f.targetClassIds?.length ? '' : f.legacyClass || '',
    classIds: f.targetClassIds || [],
    rankPrivate: f.rankPrivate || false,
    rankName: f.rankName || 'username',
    itemSettings: external
      ? []
      : f.problems.map((p) => ({
          problem: p.problemId,
          displayId: p.displayId || '',
          displayTitle: p.displayTitle || '',
          color: p.color || '',
        })),
    start: Math.floor((f.timeRange?.[0] || 0) / 1000),
    end: Math.floor((f.timeRange?.[1] || 0) / 1000),
    scope: kind === 'contest' ? f.auth?.toUpperCase() : f.type?.toUpperCase(),
    tags: f.customTags || f.tags || [],
    link: external ? f.link : '',
    source: f.source || '',
    key: isContest ? (accessMode === 'password' ? f.key || '' : '') : restricted ? f.key : '',
    clearKey: isContest ? accessMode !== 'password' : !restricted,
    items: external ? [] : f.problems.map((p) => p.problemId),
    accounts: existingAccounts,
    ...(pendingAccounts.length ? { pendingAccounts } : {}),
    accountNames: kind === 'homework'
      ? Array.from(new Set((f.accountNames ?? '').split(/[\s,，、]+/).filter(Boolean)))
      : undefined,
  }
  return await api<{
    id: number
    batchTag?: string
    createdAccounts?: Array<{
      uid: number
      username: string
      name: string
      password: string
      accountType: 'personal' | 'team'
      type: 'Personal' | 'Team'
      teamMembers?: { id: number; username: string; name: string }[]
    }>
  }>('/admin/activities' + (id ? '/' + id : ''), body, id ? 'PUT' : 'POST')
}

export function useActivityPublication(label: string, loading: Ref<boolean>, refresh: () => Promise<unknown>) {
  const message = useMessage()
  return (row: { id: number; status: boolean }) => {
    const action = row.status ? '撤下' : '发布'
    return h(NPopconfirm, {
      onPositiveClick: () => load(loading, async () => {
        await api('/admin/activities/' + row.id + '/publication', { public: !row.status }, 'PUT')
        message.success('已' + action + label)
        await refresh()
      }),
    }, {
      trigger: () => h(NButton, { size: 'tiny', secondary: true, disabled: loading.value }, { default: () => action }),
      default: () => '确定' + action + '该' + label + '吗？',
    })
  }
}

export function useBulkActivityPublication(
  label: string,
  records: Ref<unknown[]>,
  loading: Ref<boolean>,
  refresh: () => Promise<unknown>,
) {
  const message = useMessage()
  const selected = ref<(string | number)[]>([])
  watch(records, () => { selected.value = [] })

  function publishSelected(published: boolean) {
    const ids = selected.value.map(Number)
    if (!ids.length || loading.value) return
    const action = published ? '发布' : '撤下'
    confirmAction('批量' + action, `确认${action}选中的 ${ids.length} 个${label}？`, () =>
      load(loading, async () => {
        const { count } = await api<{ count: number }>('/admin/activities/publication', { ids, public: published }, 'PUT')
        await refresh()
        message.success('已更新 ' + count + ' 个' + label)
      }),
    )
  }

  return { selected, publishSelected }
}
