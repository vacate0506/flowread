import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { usePlatform } from '../../platform'
import { IconButton } from './IconButton'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export interface ModalProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
  width?: 'sm' | 'md' | 'lg'
  closeLabel?: string
  /** Render edge-to-edge full screen on compact phones (native Android sub-page feel). */
  fullScreenOnMobile?: boolean
  hideHeader?: boolean
  bodyClassName?: string
  className?: string
}

const WIDTH_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
} as const

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'md',
  closeLabel = 'Close',
  fullScreenOnMobile = false,
  hideHeader = false,
  bodyClassName,
  className,
}: ModalProps) {
  const platform = usePlatform()
  const panelRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const subtitleId = useId()

  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const unregisterBack = platform.onBackRequest(() => {
      onClose()
      return true
    })

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
        return
      }
      if (event.key === 'Tab') {
        const panel = panelRef.current
        if (!panel) return
        const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (element) => element.offsetParent !== null,
        )
        if (focusables.length === 0) {
          event.preventDefault()
          panel.focus()
          return
        }
        const first = focusables[0]!
        const last = focusables[focusables.length - 1]!
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      unregisterBack()
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocusRef.current?.focus()
    }
  }, [open, onClose, platform])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      const focusable = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
      if (focusable) focusable.focus()
      else panelRef.current?.focus()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [open])

  if (!open) return null

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[var(--z-modal)] flex justify-center sm:items-center',
        fullScreenOnMobile ? 'items-stretch' : 'items-end',
      )}
    >
      <div
        className="absolute inset-0 bg-overlay backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title && !hideHeader ? titleId : undefined}
        aria-describedby={subtitle && !hideHeader ? subtitleId : undefined}
        tabIndex={-1}
        className={cn(
          'relative z-10 flex w-full flex-col overflow-hidden border-line bg-elevated shadow-lg focus:outline-none',
          fullScreenOnMobile
            ? 'h-dvh max-h-dvh rounded-none border-0 animate-fade-in sm:mx-4 sm:h-[84dvh] sm:max-h-[90dvh] sm:rounded-xl sm:border sm:animate-pop-in'
            : 'max-h-[92dvh] rounded-t-2xl border animate-sheet-up sm:mx-4 sm:rounded-xl sm:animate-pop-in',
          WIDTH_CLASSES[width],
          className,
        )}
      >
        {!fullScreenOnMobile && (
          <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
            <span className="h-1 w-9 rounded-full bg-line-strong" />
          </div>
        )}
        {!hideHeader && (title || subtitle) && (
          <header
            className={cn(
              'flex items-start justify-between gap-4 border-b border-line px-5 py-4',
              fullScreenOnMobile && 'app-safe-top',
            )}
          >
            <div className="min-w-0">
              {title && (
                <h2 id={titleId} className="text-md font-semibold tracking-tight text-fg">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p id={subtitleId} className="mt-0.5 text-xs leading-relaxed text-muted">
                  {subtitle}
                </p>
              )}
            </div>
            <IconButton onClick={onClose} size="md" className="-mr-1 -mt-0.5" aria-label={closeLabel}>
              <X size={16} />
            </IconButton>
          </header>
        )}
        <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 py-4', bodyClassName)}>{children}</div>
        {footer && (
          <footer className="app-safe-bottom flex items-center justify-end gap-2 border-t border-line px-5 py-3.5">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}
