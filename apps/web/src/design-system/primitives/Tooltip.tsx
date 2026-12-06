import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useCapabilities } from '../../platform'

export interface TruncatedTooltipProps {
  text: string
  className?: string
  onlyWhenTruncated?: boolean
}

/**
 * Renders text that reveals a floating tooltip on pointer hover when enabled by
 * platform capabilities (disabled automatically on Android / coarse touch devices).
 * Implements WCAG 1.4.13: hoverable, dismissible via Escape, and wired with aria-describedby.
 */
export function TruncatedTooltip({ text, className, onlyWhenTruncated = true }: TruncatedTooltipProps) {
  const { hoverTooltips } = useCapabilities()
  const ref = useRef<HTMLSpanElement>(null)
  const showTimer = useRef<number | undefined>(undefined)
  const hideTimer = useRef<number | undefined>(undefined)
  const tooltipId = useId()
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ left: 8, top: 0 })

  useEffect(
    () => () => {
      window.clearTimeout(showTimer.current)
      window.clearTimeout(hideTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        window.clearTimeout(showTimer.current)
        window.clearTimeout(hideTimer.current)
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  const cancelHide = (): void => {
    window.clearTimeout(hideTimer.current)
  }

  const show = (): void => {
    if (!hoverTooltips) return
    cancelHide()
    window.clearTimeout(showTimer.current)
    showTimer.current = window.setTimeout(() => {
      const element = ref.current
      if (!element) return
      if (onlyWhenTruncated && element.scrollWidth <= element.clientWidth + 1) return
      const rect = element.getBoundingClientRect()
      setPosition({
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 328)),
        top: rect.bottom + 6,
      })
      setOpen(true)
    }, 350)
  }

  const scheduleHide = (): void => {
    window.clearTimeout(showTimer.current)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => {
      setOpen(false)
    }, 120)
  }

  const hideImmediately = (): void => {
    window.clearTimeout(showTimer.current)
    window.clearTimeout(hideTimer.current)
    setOpen(false)
  }

  return (
    <>
      <span
        ref={ref}
        className={className}
        aria-describedby={hoverTooltips && open ? tooltipId : undefined}
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
        onFocus={show}
        onBlur={hideImmediately}
      >
        {text}
      </span>
      {hoverTooltips &&
        open &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            onMouseEnter={cancelHide}
            onMouseLeave={scheduleHide}
            className="fixed z-[var(--z-tooltip)] max-w-[320px] rounded-md border border-line bg-elevated px-2.5 py-1.5 text-xs font-normal leading-snug text-fg shadow-md"
            style={{ left: position.left, top: position.top }}
          >
            {text}
          </div>,
          document.body,
        )}
    </>
  )
}
