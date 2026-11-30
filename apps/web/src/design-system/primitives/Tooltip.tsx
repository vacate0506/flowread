import { useEffect, useRef, useState } from 'react'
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
 */
export function TruncatedTooltip({ text, className, onlyWhenTruncated = true }: TruncatedTooltipProps) {
  const { hoverTooltips } = useCapabilities()
  const ref = useRef<HTMLSpanElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ left: 8, top: 0 })

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const show = (): void => {
    if (!hoverTooltips) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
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

  const hide = (): void => {
    window.clearTimeout(timer.current)
    setOpen(false)
  }

  return (
    <>
      <span
        ref={ref}
        className={className}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {text}
      </span>
      {hoverTooltips &&
        open &&
        createPortal(
          <div
            role="tooltip"
            className="pointer-events-none fixed z-[var(--z-tooltip)] max-w-[320px] rounded-md border border-line bg-elevated px-2.5 py-1.5 text-xs font-normal leading-snug text-fg shadow-md"
            style={{ left: position.left, top: position.top }}
          >
            {text}
          </div>,
          document.body,
        )}
    </>
  )
}
