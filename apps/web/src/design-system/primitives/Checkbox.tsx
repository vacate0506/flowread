import { useEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/utils'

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
      className={cn(
        'h-4 w-4 shrink-0 cursor-pointer rounded-xs accent-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45',
        !label && className,
      )}
      {...rest}
    />
  )

  if (!label && !description) return input

  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex cursor-pointer items-start gap-2.5 text-sm text-fg',
        rest.disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <span className="mt-0.5 flex items-center">{input}</span>
      <span className="min-w-0">
        {label && <span className="block font-medium text-fg">{label}</span>}
        {description && <span className="mt-0.5 block text-xs leading-relaxed text-subtle">{description}</span>}
      </span>
    </label>
  )
}
