/**
 * Low-level Tauri IPC helpers and compatibility bridge to the unified PlatformAdapter.
 * Feature components must consume `usePlatform()` / `useCapabilities()` from `src/platform`.
 */

import { getPlatform } from '../platform'

export function isTauri(): boolean {
  return getPlatform().capabilities.usesLocalTransport
}

export function isTauriAndroid(): boolean {
  return getPlatform().id === 'android-tauri'
}

export async function openExternal(url: string): Promise<void> {
  return getPlatform().openExternal(url)
}

export async function tauriInvoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<T>(command, args)
}

export async function tauriChannel<T>(): Promise<(onMessage: (message: T) => void) => unknown> {
  const { Channel } = await import('@tauri-apps/api/core')
  const channel = new Channel<T>()
  return (onMessage: (message: T) => void) => {
    channel.onmessage = onMessage
    return channel
  }
}
