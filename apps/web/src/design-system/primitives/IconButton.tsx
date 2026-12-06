import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type IconButtonSize = 'sm' | 'md' | 'lg'
export type IconButtonTone = 'default' | 'accent' | 'danger'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string
  size?: IconButtonSize
  tone?: IconButtonTone
  active?: boolean
  /** Explicit toggle state; when provided, always renders `aria-pressed={pressed}` (including `false`). */
  pressed?: boolean
  bordered?: boolean
}

const SIZE_CLASSES: Record<IconButtonSize, string> = {
  sm: 'min-h-[var(--control-min-hit-sm)] min-w-[var(--control-min-hit-sm)] h-7 w-7',
  md: 'min-h-[var(--control-min-hit)] min-w-[var(--control-min-hit)] h-8 w-8',
  lg: 'min-h-[var(--control-min-hit)] min-w-[var(--control-min-hit)] h-9 w-9',
}

const TONE_CLASSES: Record<IconButtonTone, string> = {
  default: 'text-muted hover:bg-hover hover:text-fg',
  accent: 'text-accent hover:bg-accent-soft',
  danger: 'text-muted hover:bg-danger-soft hover:text-danger',
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    size = 'md',
    tone = 'default',
    active = false,
    pressed,
    bordered = false,
    className,
    type = 'button',
    children,
    ...rest
  },
  ref,
) {
  const isActive = active || Boolean(pressed)
  const ariaPressed = pressed !== undefined ? pressed : active ? true : undefined
  return (
    <button
      ref={ref}
      type={type}
      data-active={isActive || undefined}
      aria-pressed={ariaPressed}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md',
        'transition-[background-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)]',
        'active:not-disabled:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45',
        SIZE_CLASSES[size],
        isActive
          ? tone === 'accent'
            ? 'bg-accent-soft text-accent'
            : 'bg-active text-fg'
          : TONE_CLASSES[tone],
        bordered && 'border border-line bg-surface',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})
