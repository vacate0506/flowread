import { useEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  indeterminate?: boolean
  label?: ReactNode
  description?: ReactNode
}

export function Checkbox({
  indeterminate = false,
  label,
  description,
  className,
  id,
  ...rest
}: CheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate
    }
  }, [indeterminate])

  const input = (
    <input
      ref={inputRef}
      id={id}
      type="checkbox"
      className="h-4 w-4 shrink-0 cursor-pointer rounded-xs accent-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
      {...rest}
    />
  )

  if (!label && !description) {
    return (
      <label
        onClick={(event) => event.stopPropagation()}
        className={cn(
          'inline-flex min-h-[var(--control-min-hit)] min-w-[var(--control-min-hit)] -m-2 shrink-0 cursor-pointer items-center justify-center',
          rest.disabled && 'cursor-not-allowed',
          className,
        )}
      >
        {input}
      </label>
    )
  }

  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex min-h-[var(--control-min-hit)] cursor-pointer gap-2.5 py-1.5 text-sm text-fg',
        description ? 'items-start' : 'items-center',
        rest.disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <span className={cn('flex items-center', description && 'mt-0.5')}>{input}</span>
      <span className="min-w-0">
        {label && <span className="block font-medium text-fg">{label}</span>}
        {description && <span className="mt-0.5 block text-xs leading-relaxed text-subtle">{description}</span>}
      </span>
    </label>
  )
}
