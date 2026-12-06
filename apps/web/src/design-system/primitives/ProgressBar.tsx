import { cn } from '../../lib/cn'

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
        className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-200 ease-[var(--ease-standard)]"
        style={{ transform: `scaleX(${clamped / 100})` }}
      />
    </div>
  )
}
