import { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn'

export interface ResizeHandleProps {
  /** Current committed width in pixels. */
  value: number
  min: number
  max: number
  defaultValue: number
  /** CSS custom property updated directly during drag for 60fps zero-rerender resizing. */
  cssVar: string
  /** Optional viewport-aware upper bound computed at drag start/move. */
  getDynamicMax?: () => number
  onCommit: (nextWidth: number) => void
  'aria-label': string
  className?: string
}

function clamp(value: number, min: number, max: number): number {
  const effectiveMax = Math.max(min, max)
  return Math.round(Math.min(effectiveMax, Math.max(min, value)))
}

/**
 * Vertical split-pane resize handle.
 * Mutates a CSS variable directly during pointer drag for 60fps smoothness,
 * commits once on release, and resets to default width on double-click.
 */
export function ResizeHandle({
  value,
  min,
  max,
  defaultValue,
  cssVar,
  getDynamicMax,
  onCommit,
  'aria-label': ariaLabel,
  className,
}: ResizeHandleProps) {
  const [dragging, setDragging] = useState(false)
  const valueRef = useRef(value)
  valueRef.current = value
  const dragState = useRef<{ pointerId: number; startX: number; startWidth: number; latestWidth: number } | null>(
    null,
  )

  const resolveMax = (): number => {
    if (!getDynamicMax) return max
    return Math.min(max, getDynamicMax())
  }

  useEffect(() => {
    if (!dragging) return
    const previousCursor = document.body.style.cursor
    const previousSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const onWindowBlur = (): void => {
      if (!dragState.current) return
      dragState.current = null
      setDragging(false)
      document.documentElement.style.setProperty(cssVar, `${valueRef.current}px`)
    }
    window.addEventListener('blur', onWindowBlur)
    return () => {
      window.removeEventListener('blur', onWindowBlur)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousSelect
    }
  }, [dragging, cssVar])

  const applyLive = (width: number): void => {
    document.documentElement.style.setProperty(cssVar, `${width}px`)
  }

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* jsdom or unsupported pointer capture */
    }
    const clampedStart = clamp(value, min, resolveMax())
    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: clampedStart,
      latestWidth: clampedStart,
    }
    setDragging(true)
  }

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    const state = dragState.current
    if (!state || state.pointerId !== event.pointerId) return
    const next = clamp(state.startWidth + (event.clientX - state.startX), min, resolveMax())
    if (next !== state.latestWidth) {
      state.latestWidth = next
      applyLive(next)
    }
  }

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>, commit: boolean): void => {
    const state = dragState.current
    if (!state || state.pointerId !== event.pointerId) return
    dragState.current = null
    setDragging(false)
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      /* ignore */
    }
    if (commit) {
      applyLive(state.latestWidth)
      if (state.latestWidth !== value) onCommit(state.latestWidth)
    } else {
      applyLive(value)
    }
  }

  const onDoubleClick = (): void => {
    const reset = clamp(defaultValue, min, resolveMax())
    applyLive(reset)
    onCommit(reset)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const step = event.shiftKey ? 32 : 16
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      const next = clamp(value - step, min, resolveMax())
      applyLive(next)
      onCommit(next)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      const next = clamp(value + step, min, resolveMax())
      applyLive(next)
      onCommit(next)
    } else if (event.key === 'Home') {
      event.preventDefault()
      const next = clamp(defaultValue, min, resolveMax())
      applyLive(next)
      onCommit(next)
    }
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      title={ariaLabel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => finishDrag(event, true)}
      onPointerCancel={(event) => finishDrag(event, false)}
      onLostPointerCapture={(event) => finishDrag(event, false)}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      className={cn(
        'group/resize absolute inset-y-0 -right-1 z-[var(--z-nav)] hidden w-2 cursor-col-resize touch-none select-none items-center justify-center focus-visible:outline-none lg:flex',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-full w-[2px] transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)]',
          dragging
            ? 'bg-accent'
            : 'bg-transparent group-hover/resize:bg-[var(--resize-handle-hover)] group-focus-visible/resize:bg-accent',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute h-8 w-[3px] rounded-xs transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)]',
          dragging
            ? 'bg-accent'
            : 'bg-[var(--resize-handle)] group-hover/resize:bg-[var(--resize-handle-hover)] group-focus-visible/resize:bg-accent',
        )}
      />
    </div>
  )
}
