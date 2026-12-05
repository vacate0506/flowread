import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface ToastItem {
  id: string
  kind: 'info' | 'success' | 'error'
  message: string
}

export interface ToastViewportProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
  closeLabel: string
}

export function ToastViewport({ toasts, onDismiss, closeLabel }: ToastViewportProps) {
  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="app-safe-top pointer-events-none fixed inset-x-0 top-0 z-[var(--z-toast)] flex flex-col items-center gap-2 px-4 pb-2 pt-3"
    >
      {toasts.map((toast) => {
        const Icon = toast.kind === 'error' ? AlertCircle : toast.kind === 'success' ? CheckCircle2 : Info
        return (
          <div
            key={toast.id}
            role={toast.kind === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex max-w-md items-start gap-2 rounded-lg border px-4 py-2.5 text-sm shadow-md animate-pop-in',
              toast.kind === 'error'
                ? 'border-danger/35 bg-elevated text-danger'
                : 'border-line bg-elevated text-fg',
            )}
          >
            <Icon
              size={16}
              strokeWidth={1.5}
              className={cn(
                'mt-0.5 shrink-0',
                toast.kind === 'error' ? 'text-danger' : toast.kind === 'success' ? 'text-success' : 'text-muted',
              )}
            />
            <span className="leading-relaxed">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="ml-1 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-subtle transition-colors hover:bg-hover hover:text-fg"
              aria-label={closeLabel}
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
