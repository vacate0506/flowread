import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import { cn } from '../../lib/cn'
import { usePlatform } from '../../platform'
import { useLayoutMode } from '../tokens'
import { useFocusTrap } from './useFocusTrap'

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
  placement?: 'bottom' | 'top'
  sections: ContextMenuSection[]
  onClose: () => void
}

const MENU_ITEM_SELECTOR =
  'button[role="menuitem"]:not(:disabled), button[role="menuitemcheckbox"]:not(:disabled)'

/** Viewport-aware portal menu on desktop/tablet; adapts to a BottomSheet on compact phones (< 640px). */
export function ContextMenu({ open, x, y, placement = 'bottom', sections, onClose }: ContextMenuProps) {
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
    const rect = element.getBoundingClientRect()
    const margin = 8
    const rawTop = placement === 'top' ? y - rect.height : y
    setPosition({
      x: Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin)),
      y: Math.max(margin, Math.min(rawTop, window.innerHeight - rect.height - margin)),
    })
  }, [open, x, y, placement, isSheet])

  useEffect(() => {
    if (!open) return

    const focusItems = (): HTMLButtonElement[] =>
      Array.from(ref.current?.querySelectorAll<HTMLButtonElement>(MENU_ITEM_SELECTOR) ?? [])

    let raf: number | undefined
    if (!isSheet) {
      previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      raf = window.requestAnimationFrame(() => {
        focusItems()[0]?.focus({ preventScroll: true })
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

  const menuSections = sections.map((section, sectionIndex) => (
    <div key={section.label ?? sectionIndex} className={cn(sectionIndex > 0 && 'mt-1 border-t border-line pt-1')}>
      {section.label && (
        <div className="px-2 pb-1 pt-2 text-xs font-medium text-subtle">
          {section.label}
        </div>
      )}
      {section.items.map((item) => {
        const isCheckable = item.checked !== undefined
        return (
          <button
            key={item.id}
            type="button"
            role={isCheckable ? 'menuitemcheckbox' : 'menuitem'}
            aria-checked={isCheckable ? Boolean(item.checked) : undefined}
            disabled={item.disabled}
            onClick={() => {
              onClose()
              item.onSelect()
            }}
            className={cn(
              'flex min-h-[var(--control-height-md)] w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm',
              'transition-colors duration-[var(--duration-fast)]',
              item.danger ? 'text-danger hover:bg-danger-soft' : 'text-fg hover:bg-hover',
              item.disabled && 'cursor-not-allowed text-subtle opacity-50 hover:bg-transparent',
            )}
          >
            <span className={cn('flex w-4 shrink-0 justify-center', item.danger ? 'text-danger' : 'text-subtle')}>
              {item.icon}
            </span>
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.checked && <Check size={16} strokeWidth={1.5} className="shrink-0 text-accent" />}
          </button>
        )
      })}
    </div>
  ))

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
          role="menu"
          tabIndex={-1}
          className="app-safe-bottom relative z-10 flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-line bg-elevated shadow-lg animate-sheet-up focus:outline-none"
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          <div className="flex justify-center pt-2.5" aria-hidden="true">
            <span className="h-1 w-9 rounded-full bg-line-strong" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-2">{menuSections}</div>
        </div>
      </div>,
      document.body,
    )
  }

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
      {menuSections}
    </div>,
    document.body,
  )
}
