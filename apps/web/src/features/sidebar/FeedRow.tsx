import { Link } from 'react-router-dom'
import { Globe2, GripVertical, MoreHorizontal } from 'lucide-react'
import { useT } from '../../lib/useT'
import { cn } from '../../lib/utils'
import { FeedIcon } from '../../components/FeedIcon'
import { TruncatedTooltip } from '../../design-system'
import type { Feed } from '../../types'

export interface FeedRowProps {
  feed: Feed
  unread: number
  active: boolean
  dragging: boolean
  dropPosition: 'before' | 'after' | null
  onNavigate: () => void
  suppressClick: React.RefObject<boolean>
  reorderEnabled: boolean
  onContextMenu: (feedId: string, event: React.MouseEvent) => void
  onMore: (feedId: string, x: number, y: number) => void
  onDragStart: (event: React.DragEvent) => void
  onDragEnd: () => void
  onDragOver: (event: React.DragEvent) => void
  onDragLeave: () => void
  onDrop: (event: React.DragEvent) => void
  onPointerDragStart: (event: React.PointerEvent<HTMLSpanElement>) => void
}

export function FeedRow({
  feed,
  unread,
  active,
  dragging,
  dropPosition,
  onNavigate,
  suppressClick,
  reorderEnabled,
  onContextMenu,
  onMore,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onPointerDragStart,
}: FeedRowProps) {
  const t = useT()
  return (
    <div
      data-feed-row={feed.id}
      className={cn(
        'group/feed relative',
        dropPosition === 'before' &&
          'before:absolute before:inset-x-2 before:-top-px before:z-10 before:h-0.5 before:rounded-full before:bg-accent',
        dropPosition === 'after' &&
          'after:absolute after:inset-x-2 after:-bottom-px after:z-10 after:h-0.5 after:rounded-full after:bg-accent',
      )}
      onContextMenu={(event) => onContextMenu(feed.id, event)}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <Link
        to={`/feed/${feed.id}`}
        onClick={(event) => {
          if (suppressClick.current) {
            event.preventDefault()
            return
          }
          onNavigate()
        }}
        draggable={reorderEnabled}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className={cn(
          'relative flex min-h-[var(--control-height-md)] items-center gap-2 rounded-md py-1.5 pl-2.5 pr-8 text-sm transition-colors',
          reorderEnabled && 'cursor-grab active:cursor-grabbing',
          active ? 'bg-active font-medium text-fg' : 'text-muted hover:bg-hover hover:text-fg',
          dragging && 'opacity-40',
        )}
      >
        <FeedIcon feed={feed} size={16} />
        {reorderEnabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label={t('drag.handle')}
            title={t('drag.handle')}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
            }}
            onPointerDown={onPointerDragStart}
            className="flex h-6 w-5 shrink-0 touch-none items-center justify-center rounded-xs text-subtle opacity-100 transition-opacity lg:opacity-0 lg:group-hover/feed:opacity-100 lg:focus-visible:opacity-100"
          >
            <GripVertical size={12} />
          </span>
        )}
        <TruncatedTooltip text={feed.title} className="min-w-0 flex-1 truncate" />
        {feed.useProxy && <Globe2 size={12} className="shrink-0 text-accent" aria-label={t('menu.proxy')} />}
        {feed.lastError && (
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger" title={feed.lastError} />
        )}
        {unread > 0 && (
          <span className={cn('shrink-0 text-xs tabular-nums', active ? 'font-medium text-fg' : 'text-subtle')}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Link>
      <button
        type="button"
        aria-label={t('reader.more')}
        title={t('reader.more')}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          const rect = event.currentTarget.getBoundingClientRect()
          onMore(feed.id, rect.left, rect.bottom + 4)
        }}
        className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-sm text-subtle opacity-100 transition-opacity hover:bg-hover hover:text-fg lg:opacity-0 lg:group-hover/feed:opacity-100 lg:focus-visible:opacity-100"
      >
        <MoreHorizontal size={14} />
      </button>
    </div>
  )
}
