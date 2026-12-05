import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '../../lib/utils'

export type InputSize = 'sm' | 'md'

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: InputSize
  error?: boolean
  mono?: boolean
  leading?: ReactNode
  trailing?: ReactNode
}

const SIZE_CLASSES: Record<InputSize, string> = {
  sm: 'min-h-[var(--control-height-sm)] py-1 text-sm',
  md: 'min-h-[var(--control-height-md)] py-1.5 text-base',
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { size = 'md', error = false, mono = false, leading, trailing, className, ...rest },
  ref,
) {
  if (!leading && !trailing) {
    return (
      <input
        ref={ref}
        aria-invalid={error || undefined}
        className={cn(
          'w-full rounded-md border bg-surface px-3 text-fg placeholder:text-subtle',
          'transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)]',
          'focus:outline-none focus:ring-3',
          error
            ? 'border-danger focus:border-danger focus:ring-danger-soft'
            : 'border-line-strong focus:border-accent focus:ring-accent-soft',
          'disabled:cursor-not-allowed disabled:opacity-50',
          SIZE_CLASSES[size],
          mono && 'font-mono',
          className,
        )}
        {...rest}
      />
    )
  }

  return (
    <div className={cn('relative flex items-center', className)}>
      {leading && <span className="pointer-events-none absolute left-2.5 flex items-center text-subtle">{leading}</span>}
      <input
        ref={ref}
        aria-invalid={error || undefined}
        className={cn(
          'w-full rounded-md border bg-surface text-fg placeholder:text-subtle',
          'transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)]',
          'focus:outline-none focus:ring-3',
          error
            ? 'border-danger focus:border-danger focus:ring-danger-soft'
            : 'border-line-strong focus:border-accent focus:ring-accent-soft',
          'disabled:cursor-not-allowed disabled:opacity-50',
          SIZE_CLASSES[size],
          leading ? 'pl-8' : 'pl-3',
          trailing ? 'pr-8' : 'pr-3',
          mono && 'font-mono',
        )}
        {...rest}
      />
      {trailing && <span className="absolute right-2 flex items-center">{trailing}</span>}
    </div>
  )
})

export interface SearchInputProps extends Omit<InputProps, 'leading' | 'trailing'> {
  onClear?: () => void
  clearLabel?: string
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { value, onClear, clearLabel = 'Clear', size = 'sm', ...rest },
  ref,
) {
  const hasValue = typeof value === 'string' ? value.length > 0 : Boolean(value)
  return (
    <Input
      ref={ref}
      size={size}
      value={value}
      leading={<Search size={16} strokeWidth={1.5} aria-hidden="true" />}
      trailing={
        hasValue && onClear ? (
          <button
            type="button"
            onClick={onClear}
            className="flex h-6 w-6 items-center justify-center rounded-sm text-subtle transition-colors hover:bg-hover hover:text-fg"
            aria-label={clearLabel}
          >
            <X size={14} strokeWidth={1.5} />
          </button>
        ) : undefined
      }
      {...rest}
    />
  )
})
