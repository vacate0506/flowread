import type { InputHTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> {
  min: number
  max: number
  value: number
  step?: number
  onChange: (value: number) => void
}

export function Slider({ min, max, value, step = 1, onChange, className, style, ...rest }: SliderProps) {
  const span = Math.max(1, max - min)
  const percent = Math.max(0, Math.min(100, ((value - min) / span) * 100))

  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className={cn('flowread-slider', className)}
      style={{
        ...style,
        ['--slider-percent' as string]: `${percent}%`,
      }}
      {...rest}
    />
  )
}
