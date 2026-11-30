import { cn } from '../../lib/utils'

export interface ProgressBarProps {
  value: number
  size?: 'thin' | 'sm'
  className?: string
  'aria-label'?: string
}

export function ProgressBar({ value, size = 'sm', className, 'aria-label': ariaLabel }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel}
      className={cn('overflow-hidden rounded-full bg-line', size === 'thin' ? 'h-1' : 'h-1.5', className)}
    >
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-[var(--duration-slow)] ease-[var(--ease-standard)]"
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
