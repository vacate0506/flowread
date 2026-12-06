import { describe, expect, it } from 'vitest'
import {
  createPlatformAdapter,
  createTauriAndroidAdapter,
  createTauriDesktopAdapter,
  createWebAdapter,
  detectPlatformId,
  detectPointerMode,
} from '../index'
import { updateThemeColorMeta } from '../adapters/base'

describe('platform detection & capabilities', () => {
  it('detects web, windows-tauri, desktop-tauri and android-tauri accurately', () => {
    expect(
      detectPlatformId({
        hasTauri: false,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        maxTouchPoints: 0,
        coarsePointer: false,
      }),
    ).toBe('web')

    expect(
      detectPlatformId({
        hasTauri: true,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        maxTouchPoints: 0,
        coarsePointer: false,
      }),
    ).toBe('windows-tauri')

    expect(
      detectPlatformId({
        hasTauri: true,
        userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9)',
        maxTouchPoints: 5,
        coarsePointer: true,
      }),
    ).toBe('android-tauri')

    expect(
      detectPlatformId({
        hasTauri: true,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)',
        maxTouchPoints: 0,
        coarsePointer: false,
      }),
    ).toBe('desktop-tauri')
  })

  it('enables keyboard shortcuts, drag & hover and disables server config on Windows Tauri', () => {
    const win = createTauriDesktopAdapter('windows-tauri')
    expect(win.id).toBe('windows-tauri')
    expect(win.capabilities.keyboardShortcuts).toBe(true)
    expect(win.capabilities.requiresServerConfig).toBe(false)
    expect(win.capabilities.usesLocalTransport).toBe(true)
    expect(win.capabilities.usesSqlite).toBe(true)
    expect(win.capabilities.feedDragReorder).toBe(true)
    expect(win.capabilities.resizablePanes).toBe(true)
    expect(win.capabilities.hoverTooltips).toBe(true)
    expect(win.capabilities.hoverActionBar).toBe(true)
    expect(win.capabilities.pointerMode).toBe('fine')
  })

  it('configures Android Tauri for Material 3 touch ergonomics and native safe areas', () => {
    const android = createTauriAndroidAdapter()
    expect(android.id).toBe('android-tauri')
    expect(android.capabilities.pointerMode).toBe('coarse')
    expect(android.capabilities.feedDragReorder).toBe(false)
    expect(android.capabilities.resizablePanes).toBe(false)
    expect(android.capabilities.hoverTooltips).toBe(false)
    expect(android.capabilities.hoverActionBar).toBe(false)
    expect(android.capabilities.keyboardShortcuts).toBe(false)
    expect(android.capabilities.nativeSafeAreaTop).toBe(true)
    expect(android.capabilities.opmlAcceptMime).toBe('*/*')
    expect(android.capabilities.usesLocalTransport).toBe(true)
    expect(android.capabilities.usesSqlite).toBe(true)
  })

  it('configures Web adapter with server proxy & fine/coarse pointer detection', () => {
    const webFine = createWebAdapter('fine')
    expect(webFine.capabilities.requiresServerConfig).toBe(true)
    expect(webFine.capabilities.requiresMediaProxy).toBe(true)
    expect(webFine.capabilities.keyboardShortcuts).toBe(true)
    expect(webFine.capabilities.feedDragReorder).toBe(true)
    expect(webFine.capabilities.resizablePanes).toBe(true)

    const webTouch = createWebAdapter('coarse')
    expect(webTouch.capabilities.feedDragReorder).toBe(false)
    expect(webTouch.capabilities.resizablePanes).toBe(false)
    expect(webTouch.capabilities.hoverActionBar).toBe(false)
    expect(webTouch.capabilities.opmlAcceptMime).toBe('*/*')

    expect(
      detectPointerMode({
        hasTauri: false,
        userAgent: 'Mozilla/5.0 (Linux; Android 14)',
        maxTouchPoints: 5,
        coarsePointer: true,
      }),
    ).toBe('coarse')
  })

  it('dispatches back-navigation handlers in LIFO order until consumed', () => {
    const adapter = createPlatformAdapter({
      hasTauri: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 15)',
      maxTouchPoints: 5,
      coarsePointer: true,
    })
    const order: string[] = []
    const offA = adapter.onBackRequest(() => {
      order.push('A')
      return true
    })
    const offB = adapter.onBackRequest(() => {
      order.push('B')
      return false
    })
    const offC = adapter.onBackRequest(() => {
      order.push('C')
      return true
    })

    expect(adapter.dispatchBackRequest()).toBe(true)
    expect(order).toEqual(['C'])

    offC()
    order.length = 0
    expect(adapter.dispatchBackRequest()).toBe(true)
    expect(order).toEqual(['B', 'A'])

    offB()
    offA()
    expect(adapter.dispatchBackRequest()).toBe(false)
  })

  it('syncs theme-color meta tags to computed --bg token or semantic paper/dark fallback', () => {
    if (typeof document === 'undefined') return
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.content = '#000000'
    document.head.appendChild(meta)
    try {
      updateThemeColorMeta('light')
      expect(meta.content).toBe('#fcfcfb')
      updateThemeColorMeta('dark')
      expect(meta.content).toBe('#141415')

      document.documentElement.style.setProperty('--bg', '#123456')
      updateThemeColorMeta('dark')
      expect(meta.content).toBe('#123456')
    } finally {
      document.documentElement.style.removeProperty('--bg')
      meta.remove()
    }
  })
})
