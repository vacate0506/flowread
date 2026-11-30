import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import { cn } from '../../lib/utils'
import { usePlatform } from '../../platform'

export interface ContextMenuItem {
  id: string
  label: string
  icon?: ReactNode
  danger?: boolean
  disabled?: boolean
  checked?: boolean
  onSelect: () => void
}

export interface ContextMenuSection {
  label?: string
  items: ContextMenuItem[]
}

export interface ContextMenuProps {
  open: boolean
  x: number
  y: number
  sections: ContextMenuSection[]
  onClose: () => void
}

/** Viewport-aware portal menu with full keyboard navigation (Arrow/Home/End/Esc). */
export function ContextMenu({ open, x, y, sections, onClose }: ContextMenuProps) {
  const platform = usePlatform()
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ x, y })

  useLayoutEffect(() => {
    if (!open) return
    const element = ref.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const margin = 8
    setPosition({
      x: Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin)),
      y: Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin)),
    })
  }, [open, x, y])

  useEffect(() => {
    if (!open) return
    const unregisterBack = platform.onBackRequest(() => {
      onClose()
      return true
    })

    const focusItems = (): HTMLButtonElement[] =>
      Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)') ?? [])

    const onPointerDown = (event: PointerEvent): void => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
        return
      }
      const items = focusItems()
      if (items.length === 0) return
      const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement)
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        items[(currentIndex + 1) % items.length]?.focus()
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        items[(currentIndex - 1 + items.length) % items.length]?.focus()
      } else if (event.key === 'Home') {
        event.preventDefault()
        items[0]?.focus()
      } else if (event.key === 'End') {
        event.preventDefault()
        items[items.length - 1]?.focus()
      }
    }
    const onViewportChange = (): void => onClose()

    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('resize', onViewportChange)
    document.addEventListener('scroll', onViewportChange, true)
    return () => {
      unregisterBack()
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('resize', onViewportChange)
      document.removeEventListener('scroll', onViewportChange, true)
    }
  }, [open, onClose, platform])

  if (!open) return null

  return createPortal(
    <div
      ref={ref}
      role="menu"
      className="fixed z-[var(--z-popover)] max-h-[calc(100dvh-16px)] w-[240px] overflow-y-auto rounded-lg border border-line bg-elevated p-1 shadow-md animate-pop-in"
      style={{ left: position.x, top: position.y }}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      {sections.map((section, sectionIndex) => (
        <div key={section.label ?? sectionIndex} className={cn(sectionIndex > 0 && 'mt-1 border-t border-line pt-1')}>
          {section.label && (
            <div className="px-2.5 pb-1 pt-1.5 text-2xs font-semibold uppercase tracking-[0.06em] text-subtle">
              {section.label}
            </div>
          )}
          {section.items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                onClose()
                item.onSelect()
              }}
              className={cn(
                'flex min-h-[var(--control-height-md)] w-full items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-left text-sm',
                'transition-colors duration-[var(--duration-fast)]',
                item.danger ? 'text-danger hover:bg-danger-soft' : 'text-fg hover:bg-hover',
                item.disabled && 'cursor-not-allowed text-subtle opacity-50 hover:bg-transparent',
              )}
            >
              <span className={cn('flex w-4 shrink-0 justify-center', item.danger ? 'text-danger' : 'text-subtle')}>
                {item.icon}
              </span>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.checked && <Check size={14} className="shrink-0 text-accent" />}
            </button>
          ))}
        </div>
      ))}
    </div>,
    document.body,
  )
}
