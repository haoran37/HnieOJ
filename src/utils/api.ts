import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import { dialog, message } from '@/utils/discreteApi'
export { message }
export async function api<T>(
  path: string,
  body?: unknown,
  method = body === undefined ? 'GET' : 'POST',
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch('/api' + path, {
    method,
    headers:
      body instanceof Blob
        ? { 'X-OJ-Request': '1' }
        : { 'X-OJ-Request': '1', 'Content-Type': 'application/json' },
    body: body instanceof Blob ? body : body === undefined ? undefined : JSON.stringify(body),
    signal,
  })
  const result = await res.json().catch(() => {
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('session-ended', { detail: { code: '', message: '' } }))
    }
    throw Error('无法连接到评测服务')
  })
  if (res.status === 401) {
    window.dispatchEvent(
      new CustomEvent('session-ended', {
        detail: {
          code: typeof result?.code === 'string' ? result.code : '',
          message: typeof result?.error === 'string' ? result.error : '',
        },
      }),
    )
  }
  if (!res.ok) throw Object.assign(Error(result.error || '请求失败'), { status: res.status })
  return result
}
type QueryParams = Record<string, string | number | string[] | undefined>

export function query(params: QueryParams) {
  const q = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const entry of value) q.append(key, entry)
    } else if (value !== undefined && value !== '') {
      q.set(key, String(value))
    }
  }
  return '?' + q
}
export function useData<T>(
  path: () => string,
  interval?: (v: T) => number,
  options?: { keepPrevious?: boolean },
) {
  const data = shallowRef<T>(),
    loading = ref(true),
    error = ref('')
  let controller: AbortController | undefined,
    timer: number | undefined,
    disposed = false
  function stop() {
    controller?.abort()
    clearTimeout(timer)
  }
  async function load(reset = false) {
    if (disposed) return
    stop()
    if (reset) data.value = undefined
    loading.value = true
    error.value = ''
    const endpoint = path()
    if (!endpoint) {
      loading.value = false
      return
    }
    const current = new AbortController()
    controller = current
    try {
      const v = await api<T>(endpoint, undefined, 'GET', current.signal)
      if (current.signal.aborted) return
      data.value = v
      const delay = interval?.(v)
      if (delay) timer = window.setTimeout(() => load(), delay)
    } catch (e) {
      if (!current.signal.aborted) error.value = (e as Error).message
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }
  watch(path, () => load(!options?.keepPrevious), { immediate: true })
  onScopeDispose(() => {
    disposed = true
    stop()
  })
  return { data, loading, error, reload: () => load() }
}
export function useAction() {
  const busy = ref(false)
  async function run(fn: () => Promise<unknown>, success?: string) {
    if (busy.value) return
    busy.value = true
    try {
      await fn()
      if (success) message.success(success)
    } catch (e) {
      message.error((e as Error).message)
    } finally {
      busy.value = false
    }
  }
  return { busy, run }
}
export function confirmAction(title: string, content: string, action: () => Promise<unknown>) {
  dialog.warning({
    title,
    content,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: action,
  })
}

export function pageData<T>(path: string, params: QueryParams) {
  return api<{ rows: T[]; total: number }>(path + query({ ...params, paged: 1 }))
}
export async function loadData(loading: { value: boolean }, fn: () => Promise<unknown>) {
  loading.value = true
  try {
    await fn()
  } catch (err) {
    message.error((err as Error).message)
  } finally {
    loading.value = false
  }
}
export function download(name: string, data: unknown) {
  downloadBlob(name,new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
}
export function downloadBlob(name: string, blob: Blob) {
  const url=URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function allPages<T>(path: string, params: Record<string, string | number> = {}) {
  const result: T[] = []
  for (let page = 1; ; page++) {
    const data = await pageData<T>(path, { ...params, page, size: 200 })
    result.push(...data.rows)
    if (!data.rows.length || result.length >= data.total) return result
  }
}

export async function importSheet(kind: 'users' | 'registrations', file: File) {
  const response = await fetch('/api/admin/import/' + kind, {
    method: 'POST',
    headers: { 'X-OJ-Request': '1' },
    body: file,
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.error || '导入失败')
  if (data.failed || data.rows.some((r: { initialPassword?: string }) => r.initialPassword)) {
    download(kind + '-result.json', data)
    message.warning('已下载逐行结果，可能含一次性初始密码，请妥善保管')
  }
  message.info('成功 ' + data.success + ' 行，失败 ' + data.failed + ' 行')
}
