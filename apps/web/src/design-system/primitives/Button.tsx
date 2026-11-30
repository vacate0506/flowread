import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  fullWidth?: boolean
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-fg hover:bg-accent-hover shadow-xs',
  outline: 'border border-line-strong bg-transparent text-fg hover:bg-hover',
  ghost: 'bg-transparent text-fg hover:bg-hover',
  danger: 'bg-danger text-white hover:opacity-90 shadow-xs',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[var(--control-height-sm)] px-2.5 py-1 text-xs gap-1.5 rounded-md',
  md: 'min-h-[var(--control-height-md)] px-3.5 py-1.5 text-sm gap-1.5 rounded-md',
  lg: 'min-h-[var(--control-height-lg)] px-4 py-2 text-base gap-2 rounded-lg',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'outline',
    size = 'md',
    loading = false,
    leftIcon,
    rightIcon,
    fullWidth = false,
    disabled,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  const isDisabled = Boolean(disabled || loading)
  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium',
        'transition-[background-color,color,border-color,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)]',
        'active:not-disabled:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner size={size === 'sm' ? 12 : 14} /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </button>
  )
})
