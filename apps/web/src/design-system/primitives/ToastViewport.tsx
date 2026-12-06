import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { IconButton } from './IconButton'

export interface ToastItemAction {
  label: string
  onClick: () => void
}

export interface ToastItem {
  id: string
  kind: 'info' | 'success' | 'error'
  message: string
  action?: ToastItemAction
}

export interface ToastViewportProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
  closeLabel: string
}

export function ToastViewport({ toasts, onDismiss, closeLabel }: ToastViewportProps) {
  return (
    <div
      data-toast-viewport
      className="app-safe-top pointer-events-none fixed inset-x-0 top-0 z-[var(--z-toast)]"
    >
      <div className="flex flex-col items-center gap-2 px-4 pb-2 pt-3">
        {toasts.map((toast) => {
          const Icon = toast.kind === 'error' ? AlertCircle : toast.kind === 'success' ? CheckCircle2 : Info
          return (
            <div
              key={toast.id}
              role={toast.kind === 'error' ? 'alert' : 'status'}
              className={cn(
                'pointer-events-auto flex max-w-md items-center gap-2 rounded-lg border px-4 py-2 text-sm shadow-md animate-pop-in',
                toast.kind === 'error'
                  ? 'border-danger/35 bg-elevated text-danger'
                  : 'border-line bg-elevated text-fg',
              )}
            >
              <Icon
                size={16}
                strokeWidth={1.5}
                className={cn(
                  'shrink-0',
                  toast.kind === 'error' ? 'text-danger' : toast.kind === 'success' ? 'text-success' : 'text-muted',
                )}
              />
              <span className="leading-relaxed">{toast.message}</span>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick()
                    onDismiss(toast.id)
                  }}
                  className="ml-1 inline-flex min-h-[var(--control-height-sm)] shrink-0 items-center rounded-sm px-2 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
                >
                  {toast.action.label}
                </button>
              )}
              <IconButton
                size="sm"
                onClick={() => onDismiss(toast.id)}
                className="-mr-1 ml-1"
                aria-label={closeLabel}
              >
                <X size={14} strokeWidth={1.5} />
              </IconButton>
            </div>
          )
        })}
      </div>
    </div>
  )
}
