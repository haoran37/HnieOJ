import type { TagProps } from 'naive-ui'
import { UserRole } from '@/stores/userStore'
import { downloadBlob } from '@/utils/api'

const ROLE_LABEL_MAP: Record<string, string> = {
  [UserRole.ROOT]: '超管',
  [UserRole.ADMIN]: '管理员',
  [UserRole.TEACHER]: '教师',
  [UserRole.TA]: '助教',
  [UserRole.STUDENT]: '学生',
  [UserRole.GUEST]: '游客',
}

export function getRoleLabel(role: UserRole | string): string {
  return ROLE_LABEL_MAP[role] || String(role || '')
}

export function getRoleTagType(role: UserRole | string): TagProps['type'] {
  if (role === UserRole.ROOT) return 'error'
  if (role === UserRole.ADMIN) return 'warning'
  if (role === UserRole.TEACHER) return 'info'
  if (role === UserRole.TA) return 'success'
  return 'default'
}

export const NEUTRAL_TAG_COLOR = {
  color: 'var(--oj-bg-muted)',
  textColor: 'var(--oj-text-secondary)',
  borderColor: 'var(--oj-border-color)',
}

/**
 * Lock list container height ONLY when multiple pages exist (total > pageSize)
 * so pagination controls never jump; never pad blank rows on single-page results.
 */
export function calcTableMinHeight(
  total: number,
  pageSize: number,
  rowHeight = 47,
  headerHeight = 44,
): number {
  return total > pageSize ? headerHeight + pageSize * rowHeight : 0
}

function parseFilenameFromDisposition(disposition: string | null): string {
  if (!disposition) return ''
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      return utf8Match[1].trim()
    }
  }
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i)
  return plainMatch?.[1]?.trim() || ''
}

export async function downloadFromApi(url: string, fallbackName: string): Promise<void> {
  const res = await fetch(url, {
    method: 'GET',
    headers: { 'X-OJ-Request': '1' },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => null)
    throw Object.assign(Error(err?.error || '下载失败'), { status: res.status })
  }
  const filename = parseFilenameFromDisposition(res.headers.get('Content-Disposition')) || fallbackName
  downloadBlob(filename, await res.blob())
}
