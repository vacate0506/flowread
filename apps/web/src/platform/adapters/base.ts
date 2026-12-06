import type { BackRequestHandler, PlatformAdapter, PlatformCapabilities, PlatformId, ResolvedTheme } from '../types'

export function createBackStack(): {
  onBackRequest: (handler: BackRequestHandler) => () => void
  dispatchBackRequest: () => boolean
} {
  const stack: BackRequestHandler[] = []
  return {
    onBackRequest(handler: BackRequestHandler) {
      stack.push(handler)
      return () => {
        const index = stack.lastIndexOf(handler)
        if (index >= 0) stack.splice(index, 1)
      }
    },
    dispatchBackRequest() {
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i]?.()) return true
      }
      return false
    },
  }
}

let teardownPointerListener: (() => void) | null = null

export function applyDocumentPlatformAttributes(id: PlatformId, capabilities: PlatformCapabilities): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.platform = id
  root.dataset.pointer = capabilities.pointerMode
  root.dataset.safeArea = capabilities.nativeSafeAreaTop ? 'native-top' : 'css'

  teardownPointerListener?.()
  teardownPointerListener = null

  if (id !== 'android-tauri' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const media = window.matchMedia('(pointer: coarse)')
    const onChange = (event: MediaQueryListEvent): void => {
      root.dataset.pointer = event.matches ? 'coarse' : 'fine'
    }
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onChange)
      teardownPointerListener = () => media.removeEventListener('change', onChange)
    }
  }
}

export function updateThemeColorMeta(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return
  const fallback = resolved === 'dark' ? '#141415' : '#fcfcfb'
  const computed =
    typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
      ? window.getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
      : ''
  const color = computed || fallback
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
  metas.forEach((meta) => {
    if (!meta.media) meta.content = color
  })
}

export async function copyTextBrowser(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  }
}

export function saveFileBrowser(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function openExternalTauri(url: string): Promise<void> {
  if (!url) return
  try {
    const { openUrl } = await import('@tauri-apps/plugin-opener')
    await openUrl(url)
    return
  } catch {
    /* fall through to window.open */
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

export function bindTauriExternalLinks(openExternal: (url: string) => Promise<void>): () => void {
  if (typeof document === 'undefined') return () => undefined
  const onClick = (event: MouseEvent): void => {
    const anchor = (event.target as HTMLElement | null)?.closest('a[href]') as HTMLAnchorElement | null
    if (!anchor) return
    const href = anchor.getAttribute('href') ?? ''
    if (!/^https?:\/\//i.test(href)) return
    event.preventDefault()
    void openExternal(href)
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}

export type BaseAdapterFactory = (
  id: PlatformId,
  capabilities: PlatformCapabilities,
  overrides?: Partial<PlatformAdapter>,
) => PlatformAdapter

export const createBaseAdapter: BaseAdapterFactory = (id, capabilities, overrides = {}) => {
  const backStack = createBackStack()
  return {
    id,
    capabilities,
    bootstrap() {
      applyDocumentPlatformAttributes(id, capabilities)
    },
    async openExternal(url: string) {
      if (!url) return
      window.open(url, '_blank', 'noopener,noreferrer')
    },
    async syncSystemTheme(resolved: ResolvedTheme) {
      updateThemeColorMeta(resolved)
    },
    copyText: copyTextBrowser,
    saveFile: saveFileBrowser,
    bindExternalLinks: () => () => undefined,
    ...backStack,
    ...overrides,
  }
}
