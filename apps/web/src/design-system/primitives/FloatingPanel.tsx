import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/cn'
import { usePlatform } from '../../platform'
import { useLayoutMode } from '../tokens'
import { useFocusTrap } from './useFocusTrap'

export interface FloatingPanelProps {
  open: boolean
  x: number
  y: number
  width?: number
  ariaLabel?: string
  onClose: () => void
  children: ReactNode
  className?: string
}

/**
 * Viewport-aware anchored floating card on desktop/tablet.
 * Automatically adapts to a responsive BottomSheet on compact phones so cards never clip off-screen.
 */
export function FloatingPanel({
  open,
  x,
  y,
  width = 380,
  ariaLabel,
  onClose,
  children,
  className,
}: FloatingPanelProps) {
  const platform = usePlatform()
  const layoutMode = useLayoutMode()
  const isSheet = layoutMode === 'compact'
  const ref = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const [position, setPosition] = useState({ x, y })

  useFocusTrap(ref, open && isSheet)

  useLayoutEffect(() => {
    if (!open || isSheet) return
    const element = ref.current
    if (!element) return
    const margin = 12
    const clamp = (): void => {
      const rect = element.getBoundingClientRect()
      const nextX = Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin))
      const nextY = Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin))
      setPosition((prev) => (prev.x === nextX && prev.y === nextY ? prev : { x: nextX, y: nextY }))
    }
    clamp()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(clamp)
    observer.observe(element)
    return () => observer.disconnect()
  }, [open, x, y, isSheet])

  useEffect(() => {
    if (!open) return
    let raf: number | undefined
    if (!isSheet) {
      previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      raf = window.requestAnimationFrame(() => {
        const panel = ref.current
        if (panel && !panel.contains(document.activeElement)) {
          panel.focus({ preventScroll: true })
        }
      })
    }

    const unregisterBack = platform.onBackRequest(() => {
      onCloseRef.current()
      return true
    })
    const onPointerDown = (event: PointerEvent): void => {
      if (!ref.current?.contains(event.target as Node)) onCloseRef.current()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
      }
    }
    const onResize = (): void => onCloseRef.current()
    const onScroll = (event: Event): void => {
      if (ref.current?.contains(event.target as Node)) return
      onCloseRef.current()
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    if (!isSheet) {
      window.addEventListener('resize', onResize)
      document.addEventListener('scroll', onScroll, true)
    }
    return () => {
      if (raf !== undefined) window.cancelAnimationFrame(raf)
      unregisterBack()
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
      if (!isSheet) {
        window.removeEventListener('resize', onResize)
        document.removeEventListener('scroll', onScroll, true)
        previousFocusRef.current?.focus({ preventScroll: true })
      }
    }
  }, [open, isSheet, platform])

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
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          tabIndex={-1}
          className={cn(
            'app-safe-bottom relative z-10 flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-xl border-t border-line bg-elevated shadow-lg animate-sheet-up focus:outline-none',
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
      role="dialog"
      aria-label={ariaLabel}
      tabIndex={-1}
      className={cn(
        'fixed z-[var(--z-popover)] flex max-h-[min(640px,calc(100dvh-24px))] flex-col overflow-hidden rounded-lg border border-line bg-elevated shadow-md animate-pop-in focus:outline-none',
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
