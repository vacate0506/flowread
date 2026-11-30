import type { PlatformAdapter, ResolvedTheme } from '../types'
import { bindTauriExternalLinks, createBaseAdapter, openExternalTauri, updateThemeColorMeta } from './base'

async function syncAndroidSystemTheme(resolved: ResolvedTheme): Promise<void> {
  updateThemeColorMeta(resolved)
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().setTheme(resolved)
  } catch {
    /* Android WebView may not expose desktop setTheme */
  }
}

export function createTauriAndroidAdapter(): PlatformAdapter {
  const capabilities = {
    feedDragReorder: false,
    hoverTooltips: false,
    hoverActionBar: false,
    requiresServerConfig: false,
    keyboardShortcuts: false,
    collapsiblePanes: false,
    resizablePanes: false,
    nativeSafeAreaTop: true,
    // Android's document picker often reports .opml as application/octet-stream.
    opmlAcceptMime: '*/*',
    requiresMediaProxy: false,
    usesLocalTransport: true,
    usesSqlite: true,
    pointerMode: 'coarse' as const,
  }

  return createBaseAdapter('android-tauri', capabilities, {
    openExternal: openExternalTauri,
    syncSystemTheme: syncAndroidSystemTheme,
    bindExternalLinks: () => bindTauriExternalLinks(openExternalTauri),
  })
}
