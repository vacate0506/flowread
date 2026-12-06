import { forwardRef, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/cn'

export type SelectSize = 'sm' | 'md'

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: SelectSize
  mono?: boolean
  error?: boolean
  wrapperClassName?: string
}

const SIZE_CLASSES: Record<SelectSize, string> = {
  sm: 'min-h-[var(--control-height-sm)] py-1 pl-2.5 pr-7 text-xs',
  md: 'min-h-[var(--control-height-md)] py-1.5 pl-3 pr-8 text-sm',
}

/**
 * Unified styled native <select>.
 * Keeps native OS wheel/picker ergonomics on Android and full accessibility &
 * Playwright selectOption compatibility while enforcing Design Token surfaces.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { size = 'md', mono = false, error = false, className, wrapperClassName, children, ...rest },
  ref,
) {
  return (
    <div className={cn('relative inline-flex items-center', wrapperClassName)}>
      <select
        ref={ref}
        aria-invalid={error || undefined}
        className={cn(
          'w-full appearance-none rounded-md border bg-surface text-fg',
          'transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)]',
          'focus:outline-none focus:ring-3',
          error
            ? 'border-danger focus:border-danger focus:ring-danger-soft'
            : 'border-control-border focus:border-accent focus:ring-accent-soft',
          'disabled:cursor-not-allowed disabled:opacity-45',
          SIZE_CLASSES[size],
          mono && 'font-mono',
          className,
        )}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown
        size={14}
        strokeWidth={1.5}
        aria-hidden="true"
        className="pointer-events-none absolute right-2 text-subtle"
      />
    </div>
  )
})
