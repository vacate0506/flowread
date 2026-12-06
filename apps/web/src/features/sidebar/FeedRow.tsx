import { Link } from 'react-router-dom'
import { AlertCircle, Globe2, GripVertical, MoreHorizontal } from 'lucide-react'
import { useT } from '../../lib/useT'
import { cn } from '../../lib/utils'
import { FeedIcon } from '../../components/FeedIcon'
import { IconButton, TruncatedTooltip } from '../../design-system'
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
  onPointerDragStart: (event: React.PointerEvent<HTMLButtonElement>) => void
  onKeyboardMove?: (feed: Feed, direction: 'up' | 'down') => void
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
  onKeyboardMove,
}: FeedRowProps) {
  const t = useT()
  const errorLabel = feed.lastError ? t('subs.feed.error', { msg: feed.lastError }) : undefined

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
        aria-current={active ? 'page' : undefined}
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
        {feed.lastError && errorLabel && (
          <span
            role="img"
            aria-label={errorLabel}
            title={errorLabel}
            className="flex shrink-0 items-center text-danger"
          >
            <AlertCircle size={13} strokeWidth={1.5} aria-hidden="true" />
          </span>
        )}
        {(feed.useProxy || unread > 0) && (
          <span className="flex shrink-0 items-center gap-1.5 lg:group-hover/feed:hidden lg:group-focus-within/feed:hidden">
            {feed.useProxy && (
              <span title={t('menu.proxy')} className="flex shrink-0 items-center text-subtle">
                <Globe2 size={14} strokeWidth={1.5} aria-label={t('menu.proxy')} />
              </span>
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
          <button
            type="button"
            aria-label={t('drag.handle')}
            title={t('drag.handle')}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
            }}
            onPointerDown={onPointerDragStart}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                event.stopPropagation()
                onKeyboardMove?.(feed, 'up')
              } else if (event.key === 'ArrowDown') {
                event.preventDefault()
                event.stopPropagation()
                onKeyboardMove?.(feed, 'down')
              }
            }}
            className="flex min-h-[var(--control-height-sm)] min-w-[var(--control-height-sm)] shrink-0 touch-none cursor-grab items-center justify-center rounded-md text-subtle transition-colors hover:bg-active hover:text-fg active:cursor-grabbing"
          >
            <GripVertical size={14} strokeWidth={1.5} />
          </button>
        )}
        <IconButton
          size="sm"
          aria-label={t('reader.more')}
          title={t('reader.more')}
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            const rect = event.currentTarget.getBoundingClientRect()
            onMore(feed.id, rect.left, rect.bottom + 4)
          }}
        >
          <MoreHorizontal size={16} strokeWidth={1.5} />
        </IconButton>
      </div>
    </div>
  )
}
