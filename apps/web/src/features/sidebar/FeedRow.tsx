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
        'group/feed relative flex min-h-[var(--control-height-md)] items-center rounded-md transition-colors',
        active ? 'bg-active font-medium text-fg' : 'text-muted hover:bg-hover hover:text-fg',
        dragging && 'opacity-40',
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
          'flex min-h-[var(--control-height-md)] min-w-0 flex-1 items-center gap-2 px-2 text-sm',
          reorderEnabled && 'cursor-grab active:cursor-grabbing',
        )}
      >
        <span className="flex w-4 shrink-0 items-center justify-center">
          <FeedIcon feed={feed} size={16} />
        </span>
        <TruncatedTooltip text={feed.title} className="min-w-0 flex-1 truncate" />
        {(feed.useProxy || feed.lastError || unread > 0) && (
          <span className="flex shrink-0 items-center gap-1.5 lg:group-hover/feed:hidden lg:group-focus-within/feed:hidden">
            {feed.useProxy && (
              <span title={t('menu.proxy')} className="flex shrink-0 items-center text-subtle">
                <Globe2 size={14} strokeWidth={1.5} aria-label={t('menu.proxy')} />
              </span>
            )}
            {feed.lastError && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger" title={feed.lastError} />
            )}
            {unread > 0 && (
              <span className={cn('font-mono text-xs tabular-nums', active ? 'text-fg' : 'text-subtle')}>
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </span>
        )}
      </Link>
      <div className="flex shrink-0 items-center gap-0.5 pr-1 lg:hidden lg:group-hover/feed:flex lg:group-focus-within/feed:flex">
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
            className="flex h-7 w-6 shrink-0 touch-none items-center justify-center rounded-xs text-subtle transition-colors hover:bg-active hover:text-fg"
          >
            <GripVertical size={14} strokeWidth={1.5} />
          </span>
        )}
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
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xs text-subtle transition-colors hover:bg-active hover:text-fg"
        >
          <MoreHorizontal size={16} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  )
}
