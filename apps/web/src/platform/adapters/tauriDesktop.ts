import type { PlatformAdapter, PlatformId, ResolvedTheme } from '../types'
import { bindTauriExternalLinks, createBaseAdapter, openExternalTauri, updateThemeColorMeta } from './base'

async function syncDesktopWindowTheme(resolved: ResolvedTheme): Promise<void> {
  updateThemeColorMeta(resolved)
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().setTheme(resolved)
  } catch {
    /* graceful fallback if window capability is unavailable */
  }
}

export function createTauriDesktopAdapter(id: Extract<PlatformId, 'windows-tauri' | 'desktop-tauri'> = 'windows-tauri'): PlatformAdapter {
  const capabilities = {
    feedDragReorder: true,
    hoverTooltips: true,
    hoverActionBar: true,
    requiresServerConfig: false,
    // Per user architecture requirement: disable reading keyboard shortcuts on Windows desktop.
    keyboardShortcuts: id !== 'windows-tauri',
    collapsiblePanes: true,
    resizablePanes: true,
    nativeSafeAreaTop: false,
    opmlAcceptMime: '.opml,.xml,text/xml,application/xml',
    requiresMediaProxy: false,
    usesLocalTransport: true,
    usesSqlite: true,
    pointerMode: 'fine' as const,
  }

  return createBaseAdapter(id, capabilities, {
    openExternal: openExternalTauri,
    syncSystemTheme: syncDesktopWindowTheme,
    bindExternalLinks: () => bindTauriExternalLinks(openExternalTauri),
  })
}
