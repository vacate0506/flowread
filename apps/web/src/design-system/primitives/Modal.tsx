import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { usePlatform } from '../../platform'
import { IconButton } from './IconButton'
import { useFocusTrap } from './useFocusTrap'

/** LIFO stack of currently open modals so only the topmost handles Escape/Tab and body scroll lock. */
const modalStack: string[] = []
let savedBodyOverflow: string | null = null

export interface ModalProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  subtitle?: ReactNode
  /** Accessible name used when `hideHeader` is true or `title` is omitted. */
  ariaLabel?: string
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
  ariaLabel,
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
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const modalId = useId()
  const titleId = useId()
  const subtitleId = useId()

  useFocusTrap(panelRef, open, {
    isTopmost: () => modalStack[modalStack.length - 1] === modalId,
    initialFocusDelayMs: 30,
  })

  useEffect(() => {
    if (!open) return

    if (modalStack.length === 0) {
      savedBodyOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    modalStack.push(modalId)

    const unregisterBack = platform.onBackRequest(() => {
      onCloseRef.current()
      return true
    })

    const onKeyDown = (event: KeyboardEvent): void => {
      if (modalStack[modalStack.length - 1] !== modalId) return
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      unregisterBack()
      document.removeEventListener('keydown', onKeyDown)
      const index = modalStack.lastIndexOf(modalId)
      if (index >= 0) modalStack.splice(index, 1)
      if (modalStack.length === 0 && savedBodyOverflow !== null) {
        document.body.style.overflow = savedBodyOverflow
        savedBodyOverflow = null
      }
    }
  }, [open, platform, modalId])

  if (!open) return null

  const hasVisibleTitle = Boolean(title && !hideHeader)

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[var(--z-modal)] flex justify-center sm:items-center',
        fullScreenOnMobile ? 'items-stretch' : 'items-end',
      )}
    >
      <div
        className="absolute inset-0 bg-overlay animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={hasVisibleTitle ? titleId : undefined}
        aria-label={!hasVisibleTitle ? ariaLabel : undefined}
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
          <header className={cn('border-b border-line', fullScreenOnMobile && 'app-safe-top')}>
            <div className="flex items-start justify-between gap-4 px-6 py-4">
              <div className="min-w-0">
                {title && (
                  <h2 id={titleId} className="text-md font-medium text-fg">
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p id={subtitleId} className="mt-1 text-xs leading-relaxed text-muted">
                    {subtitle}
                  </p>
                )}
              </div>
              <IconButton onClick={onClose} size="md" className="-mr-1 -mt-0.5" aria-label={closeLabel}>
                <X size={16} strokeWidth={1.5} />
              </IconButton>
            </div>
          </header>
        )}
        <div data-focus-body className={cn('min-h-0 flex-1 overflow-y-auto px-6 py-4', bodyClassName)}>
          {children}
        </div>
        {footer && (
          <footer className="app-safe-bottom border-t border-line">
            <div className="flex items-center justify-end gap-2 px-6 py-4">{footer}</div>
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}
