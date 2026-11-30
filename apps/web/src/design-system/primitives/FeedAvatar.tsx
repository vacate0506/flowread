import { useState } from 'react'
import { cn, hueFromString } from '../../lib/utils'

export interface FeedAvatarProps {
  src?: string
  seed: string
  letter: string
  size?: number
  className?: string
}

export function FeedAvatar({ src, seed, letter, size = 18, className }: FeedAvatarProps) {
  const [failed, setFailed] = useState(false)
  const hue = hueFromString(seed)
  const radius = Math.max(4, Math.round(size * 0.24))

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={cn('shrink-0 bg-hover object-cover', className)}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn('flex shrink-0 items-center justify-center font-semibold', className)}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        fontSize: Math.max(9, Math.round(size * 0.52)),
        background: `hsl(${hue} var(--feed-badge-bg-s) var(--feed-badge-bg-l))`,
        color: `hsl(${hue} var(--feed-badge-fg-s) var(--feed-badge-fg-l))`,
      }}
    >
      {letter}
    </span>
  )
}

export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="flowread-brand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff7a1a" />
          <stop offset="1" stopColor="#e85300" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#flowread-brand)" />
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="5">
        <path d="M17 46a4 4 0 0 1 0-8" />
        <path d="M17 35a15 15 0 0 1 15 15" />
        <path d="M17 24a26 26 0 0 1 26 26" />
      </g>
      <circle cx="18" cy="46" r="4" fill="#fff" />
    </svg>
  )
}
