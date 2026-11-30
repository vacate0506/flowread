import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/utils'
import { usePlatform } from '../../platform'
import { useLayoutMode } from '../tokens'

export interface FloatingPanelProps {
  open: boolean
  x: number
  y: number
  width?: number
  onClose: () => void
  children: ReactNode
  className?: string
}

/**
 * Viewport-aware anchored floating card on desktop/tablet.
 * Automatically adapts to a responsive BottomSheet on compact phones so cards never clip off-screen.
 */
export function FloatingPanel({ open, x, y, width = 380, onClose, children, className }: FloatingPanelProps) {
  const platform = usePlatform()
  const layoutMode = useLayoutMode()
  const isSheet = layoutMode === 'compact'
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ x, y })

  useLayoutEffect(() => {
    if (!open || isSheet) return
    const element = ref.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const margin = 12
    setPosition({
      x: Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin)),
      y: Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin)),
    })
  }, [open, x, y, isSheet])

  useEffect(() => {
    if (!open) return
    const unregisterBack = platform.onBackRequest(() => {
      onClose()
      return true
    })
    const onPointerDown = (event: PointerEvent): void => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    if (!isSheet) {
      window.addEventListener('resize', onClose)
      document.addEventListener('scroll', onClose, true)
    }
    return () => {
      unregisterBack()
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
      if (!isSheet) {
        window.removeEventListener('resize', onClose)
        document.removeEventListener('scroll', onClose, true)
      }
    }
  }, [open, onClose, isSheet, platform])

  if (!open) return null

  if (isSheet) {
    return createPortal(
      <div className="fixed inset-0 z-[var(--z-popover)] flex items-end justify-center">
        <div
          className="absolute inset-0 bg-overlay animate-fade-in"
          onClick={onClose}
          aria-hidden="true"
        />
        <div
          ref={ref}
          className={cn(
            'app-safe-bottom relative z-10 flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-xl border-t border-line bg-elevated shadow-lg animate-sheet-up',
            className,
          )}
          onClick={(event) => event.stopPropagation()}
        >
          {children}
        </div>
      </div>,
      document.body,
    )
  }

  return createPortal(
    <div
      ref={ref}
      className={cn(
        'fixed z-[var(--z-popover)] overflow-hidden rounded-lg border border-line bg-elevated shadow-md animate-pop-in',
        className,
      )}
      style={{ left: position.x, top: position.y, width }}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      {children}
    </div>,
    document.body,
  )
}
