import { createContext, useContext, type ReactNode } from 'react'
import { detectPlatformId, detectPointerMode, type RuntimeEnvironment } from './detect'
import { createWebAdapter } from './adapters/web'
import { createTauriDesktopAdapter } from './adapters/tauriDesktop'
import { createTauriAndroidAdapter } from './adapters/tauriAndroid'
import type { PlatformAdapter, PlatformCapabilities } from './types'

export type {
  BackRequestHandler,
  LayoutMode,
  PlatformAdapter,
  PlatformCapabilities,
  PlatformId,
  PointerMode,
  ResolvedTheme,
} from './types'
export { detectPlatformId, detectPointerMode, readRuntimeEnvironment } from './detect'
export { createWebAdapter } from './adapters/web'
export { createTauriDesktopAdapter } from './adapters/tauriDesktop'
export { createTauriAndroidAdapter } from './adapters/tauriAndroid'

export function createPlatformAdapter(env?: RuntimeEnvironment): PlatformAdapter {
  const id = detectPlatformId(env)
  if (id === 'android-tauri') return createTauriAndroidAdapter()
  if (id === 'windows-tauri' || id === 'desktop-tauri') return createTauriDesktopAdapter(id)
  return createWebAdapter(detectPointerMode(env))
}

let activeAdapter: PlatformAdapter | null = null

export function getPlatform(): PlatformAdapter {
  if (!activeAdapter) {
    activeAdapter = createPlatformAdapter()
  }
  return activeAdapter
}

export function setPlatform(adapter: PlatformAdapter | null): void {
  activeAdapter = adapter
}

const PlatformContext = createContext<PlatformAdapter | null>(null)

export function PlatformProvider({
  adapter,
  children,
}: {
  adapter?: PlatformAdapter
  children: ReactNode
}) {
  return <PlatformContext.Provider value={adapter ?? getPlatform()}>{children}</PlatformContext.Provider>
}

export function usePlatform(): PlatformAdapter {
  return useContext(PlatformContext) ?? getPlatform()
}

export function useCapabilities(): PlatformCapabilities {
  return usePlatform().capabilities
}
