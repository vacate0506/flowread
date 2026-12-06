import { useEffect, useState } from 'react'
import type { LayoutMode } from '../../platform'

export const BREAKPOINTS = {
  medium: 640,
  expanded: 1024,
  wide: 1440,
} as const

export function resolveLayoutMode(width: number): LayoutMode {
  if (width >= BREAKPOINTS.wide) return 'wide'
  if (width >= BREAKPOINTS.expanded) return 'expanded'
  if (width >= BREAKPOINTS.medium) return 'medium'
  return 'compact'
}

export function useLayoutMode(): LayoutMode {
  const [mode, setMode] = useState<LayoutMode>(() =>
    typeof window === 'undefined' ? 'expanded' : resolveLayoutMode(window.innerWidth),
  )

  useEffect(() => {
    const update = (): void => {
      const next = resolveLayoutMode(window.innerWidth)
      setMode((current) => (current === next ? current : next))
      document.documentElement.dataset.layout = next
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  return mode
}
