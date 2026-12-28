import { api } from '@/utils/api'
import type { Profile } from '@/utils/dto'

interface NameLookupEntry {
  userId: string
  fallback: string
}

interface ResolveNameOptions {
  restricted?: boolean
  selfId?: string
  selfName?: string
}

const nameCache = new Map<string, string>()
const inFlight = new Map<string, Promise<string>>()
let rankPrimePromise: Promise<void> | null = null

export function rememberUserName(userId: string | number, name?: string) {
  const key = String(userId || '').trim()
  const value = (name || '').trim()
  if (key && value) {
    nameCache.set(key, value)
  }
}

export function getCachedUserName(userId: string | number): string | undefined {
  const key = String(userId || '').trim()
  return key ? nameCache.get(key) : undefined
}

async function primeFromRank(): Promise<void> {
  if (!rankPrimePromise) {
    rankPrimePromise = api<{ rows: { id: number; name?: string }[] }>(
      '/rank?paged=1&page=1&size=200',
    )
      .then((res) => {
        for (const row of res?.rows || []) {
          rememberUserName(row.id, row.name)
        }
      })
      .catch(() => {
        // Ignore priming failures and fall back to per-user lookup or username.
      })
  }
  await rankPrimePromise
}

function fetchSingleName(userId: string, fallback: string): Promise<string> {
  const existing = inFlight.get(userId)
  if (existing) return existing

  const promise = api<Profile>('/users/' + encodeURIComponent(userId))
    .then((profile) => {
      const resolved = profile?.user?.name?.trim() || fallback
      nameCache.set(userId, resolved)
      return resolved
    })
    .catch(() => {
      nameCache.set(userId, fallback)
      return fallback
    })
    .finally(() => {
      inFlight.delete(userId)
    })

  inFlight.set(userId, promise)
  return promise
}

async function runWithConcurrency<T>(tasks: Array<() => Promise<T>>, limit: number) {
  let cursor = 0
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (cursor < tasks.length) {
      const idx = cursor++
      const task = tasks[idx]
      if (task) await task()
    }
  })
  await Promise.all(workers)
}

export async function resolveUserNames(
  entries: NameLookupEntry[],
  options: ResolveNameOptions = {},
): Promise<Record<string, string>> {
  if (options.selfId && options.selfName) {
    rememberUserName(options.selfId, options.selfName)
  }

  const unique = new Map<string, string>()
  for (const entry of entries) {
    const key = String(entry.userId || '').trim()
    if (!key) continue
    if (!unique.has(key)) {
      unique.set(key, entry.fallback)
    }
  }

  const result: Record<string, string> = {}
  const missing: Array<[string, string]> = []
  for (const [uid, fallback] of unique.entries()) {
    const cached = nameCache.get(uid)
    if (cached) {
      result[uid] = cached
    } else {
      result[uid] = fallback
      missing.push([uid, fallback])
    }
  }

  if (options.restricted || missing.length === 0) {
    return result
  }

  await primeFromRank()

  const stillMissing: Array<[string, string]> = []
  for (const [uid, fallback] of missing) {
    const cached = nameCache.get(uid)
    if (cached) {
      result[uid] = cached
    } else {
      stillMissing.push([uid, fallback])
    }
  }

  if (stillMissing.length > 0) {
    await runWithConcurrency(
      stillMissing.map(([uid, fallback]) => async () => {
        result[uid] = await fetchSingleName(uid, fallback)
      }),
      6,
    )
  }

  return result
}
