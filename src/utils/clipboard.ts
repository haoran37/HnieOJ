import { message } from '@/utils/discreteApi'

function getCopyContainer(prevFocused: HTMLElement | null): HTMLElement {
  const fromFocused = prevFocused?.closest<HTMLElement>('.n-modal, [role="dialog"]')
  if (fromFocused) return fromFocused
  const modals = document.querySelectorAll<HTMLElement>('.n-modal, [role="dialog"]')
  if (modals.length > 0) return modals[modals.length - 1]!
  return document.body
}

function fallbackCopy(text: string): boolean {
  const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const container = getCopyContainer(prevFocused)
  const selection = window.getSelection()
  const savedRanges: Range[] = []
  if (selection) {
    for (let i = 0; i < selection.rangeCount; i++) {
      savedRanges.push(selection.getRangeAt(i).cloneRange())
    }
  }

  const textArea = document.createElement('textarea')
  textArea.value = text
  textArea.setAttribute('readonly', '')
  textArea.style.position = 'fixed'
  textArea.style.top = '0'
  textArea.style.left = '0'
  textArea.style.width = '1px'
  textArea.style.height = '1px'
  textArea.style.opacity = '0.01'
  textArea.style.background = 'transparent'
  textArea.style.border = '0'
  textArea.style.outline = 'none'
  textArea.style.padding = '0'
  textArea.style.pointerEvents = 'none'
  container.appendChild(textArea)

  let copied = false
  try {
    textArea.focus({ preventScroll: true })
    textArea.select()
    textArea.setSelectionRange(0, text.length)
    copied = document.execCommand('copy')
  } catch {
    copied = false
  } finally {
    container.removeChild(textArea)
    if (selection) {
      selection.removeAllRanges()
      for (const range of savedRanges) {
        selection.addRange(range)
      }
    }
    prevFocused?.focus({ preventScroll: true })
  }
  return copied
}

export async function copyToClipboard(text: string, successText = '复制成功'): Promise<boolean> {
  if (!text) return false
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      if (successText) message.success(successText)
      return true
    } catch {
      // fall through to textarea fallback
    }
  }
  if (fallbackCopy(text)) {
    if (successText) message.success(successText)
    return true
  }
  message.error('复制失败')
  return false
}
