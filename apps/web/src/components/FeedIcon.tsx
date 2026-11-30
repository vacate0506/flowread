import { useMemo } from 'react'
import type { Feed } from '../types'
import { hostnameOf, iconUrlFor } from '../lib/utils'
import { useAppStore } from '../lib/store'
import { BrandMark, FeedAvatar } from '../design-system'

export { BrandMark }

interface FeedIconProps {
  feed: Pick<Feed, 'id' | 'title' | 'iconUrl' | 'siteUrl'>
  size?: number
  className?: string
}

export function FeedIcon({ feed, size = 18, className }: FeedIconProps) {
  const apiBase = useAppStore((state) => state.settings.apiBase)
  const src = useMemo(() => iconUrlFor(feed.siteUrl, feed.iconUrl, apiBase), [feed.siteUrl, feed.iconUrl, apiBase])
  const letter = (feed.title || hostnameOf(feed.siteUrl) || hostnameOf(feed.id) || '?').trim().charAt(0).toUpperCase()

  return <FeedAvatar src={src} seed={feed.title || feed.id} letter={letter} size={size} className={className} />
}
