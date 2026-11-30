import { describe, expect, it } from 'vitest'
import {
  createPlatformAdapter,
  createTauriAndroidAdapter,
  createTauriDesktopAdapter,
  createWebAdapter,
  detectPlatformId,
  detectPointerMode,
} from '../index'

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

  it('disables keyboard shortcuts and server config on Windows Tauri while keeping drag & hover', () => {
    const win = createTauriDesktopAdapter('windows-tauri')
    expect(win.id).toBe('windows-tauri')
    expect(win.capabilities.keyboardShortcuts).toBe(false)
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
})
