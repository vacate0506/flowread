import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
}

export interface SegmentedControlProps<T extends string> {
  value: T
  options: SegmentedOption<T>[]
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  fullWidth?: boolean
  className?: string
  ariaLabel?: string
  'aria-label'?: string
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  size = 'md',
  fullWidth = false,
  className,
  ariaLabel,
  'aria-label': ariaLabelAttr,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel ?? ariaLabelAttr}
      className={cn(
        'items-center gap-0.5 rounded-md bg-hover p-0.5',
        fullWidth ? 'grid w-full' : 'inline-flex max-w-full',
        className,
      )}
      style={fullWidth ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
    >
      {options.map((option) => {
        const selected = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={selected}
            className={cn(
              'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-sm font-medium',
              'transition-[background-color,color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)]',
              size === 'sm'
                ? 'min-h-[var(--control-height-sm)] px-2.5 py-1 text-xs'
                : 'min-h-[var(--control-min-hit)] px-3 py-1 text-xs',
              selected ? 'bg-surface text-fg shadow-xs ring-1 ring-line' : 'text-muted hover:text-fg',
            )}
          >
            {option.icon && <span className="shrink-0">{option.icon}</span>}
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
