import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'

function hueFromString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) hash = (hash * 31 + input.charCodeAt(i)) | 0
  return Math.abs(hash) % 360
}

export interface FeedAvatarProps {
  src?: string
  seed: string
  letter: string
  size?: number
  className?: string
}

export function FeedAvatar({ src, seed, letter, size = 18, className }: FeedAvatarProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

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
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="14" fill="var(--accent)" />
      <g fill="none" stroke="var(--accent-fg)" strokeLinecap="round" strokeWidth="5">
        <path d="M18 35a14 14 0 0 1 14 14" />
        <path d="M18 23a26 26 0 0 1 26 26" />
      </g>
      <circle cx="19" cy="48" r="4" fill="var(--accent-fg)" />
    </svg>
  )
}
