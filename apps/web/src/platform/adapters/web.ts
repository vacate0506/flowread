import type { PlatformAdapter, PointerMode } from '../types'
import { applyDocumentPlatformAttributes, createBaseAdapter } from './base'

export function createWebAdapter(pointerMode: PointerMode = 'fine'): PlatformAdapter {
  const isTouch = pointerMode === 'coarse'
  const capabilities = {
    feedDragReorder: !isTouch,
    hoverTooltips: !isTouch,
    hoverActionBar: !isTouch,
    requiresServerConfig: true,
    keyboardShortcuts: !isTouch,
    collapsiblePanes: true,
    resizablePanes: !isTouch,
    nativeSafeAreaTop: false,
    opmlAcceptMime: isTouch ? '*/*' : '.opml,.xml,text/xml,application/xml',
    requiresMediaProxy: true,
    usesLocalTransport: false,
    usesSqlite: false,
    pointerMode,
  } as const

  return createBaseAdapter('web', capabilities, {
    bootstrap() {
      applyDocumentPlatformAttributes('web', capabilities)
      if (import.meta.env.PROD && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
        })
      }
    },
  })
}
