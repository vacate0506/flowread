import type { PlatformId, PointerMode } from './types'

export interface RuntimeEnvironment {
  hasTauri: boolean
  userAgent: string
  maxTouchPoints: number
  coarsePointer: boolean
}

export function readRuntimeEnvironment(): RuntimeEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      hasTauri: false,
      userAgent: '',
      maxTouchPoints: 0,
      coarsePointer: false,
    }
  }
  const candidate = window as { __TAURI_INTERNALS__?: unknown; __TAURI__?: unknown }
  const hasTauri = Boolean(candidate.__TAURI_INTERNALS__ ?? candidate.__TAURI__)
  const coarsePointer =
    typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false
  return {
    hasTauri,
    userAgent: navigator.userAgent ?? '',
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    coarsePointer,
  }
}

export function isAndroidEnv(env: RuntimeEnvironment): boolean {
  return /Android/i.test(env.userAgent)
}

export function isWindowsEnv(env: RuntimeEnvironment): boolean {
  return /Windows/i.test(env.userAgent)
}

export function detectPlatformId(env: RuntimeEnvironment = readRuntimeEnvironment()): PlatformId {
  if (!env.hasTauri) return 'web'
  if (isAndroidEnv(env)) return 'android-tauri'
  if (isWindowsEnv(env)) return 'windows-tauri'
  return 'desktop-tauri'
}

export function detectPointerMode(env: RuntimeEnvironment = readRuntimeEnvironment()): PointerMode {
  if (isAndroidEnv(env)) return 'coarse'
  if (env.coarsePointer && env.maxTouchPoints > 0) return 'coarse'
  return 'fine'
}
