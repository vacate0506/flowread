import { Link } from 'react-router-dom'
import { AlertCircle, RefreshCw, Trash2 } from 'lucide-react'
import type { Feed, Folder } from '../../types'
import { useT } from '../../lib/useT'
import { cn, formatRelativeTime } from '../../lib/utils'
import { Checkbox, IconButton, Select, Spinner } from '../../design-system'
import { FeedIcon } from '../../components/FeedIcon'

export interface SubscriptionCardProps {
  feed: Feed
  folders: Folder[]
  locale: string
  articleCount: number
  unreadCount: number
  selected: boolean
  refreshing: boolean
  onToggleSelect: (feedId: string) => void
  onRefresh: (feed: Feed) => void
  onMove: (feedId: string, folderId: string | undefined) => void
  onRequestDelete: (feed: Feed) => void
  onContextMenu: (feedId: string, x: number, y: number) => void
}

export function SubscriptionCard({
  feed,
  folders,
  locale,
  articleCount,
  unreadCount,
  selected,
  refreshing,
  onToggleSelect,
  onRefresh,
  onMove,
  onRequestDelete,
  onContextMenu,
}: SubscriptionCardProps) {
  const t = useT()

  return (
    <div
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('a, button, select, input, label')) return
        onToggleSelect(feed.id)
      }}
      onContextMenu={(event) => {
        if ((event.target as HTMLElement).closest('select, button, a')) return
        event.preventDefault()
        onContextMenu(feed.id, event.clientX, event.clientY)
      }}
      className={cn(
        'group flex flex-wrap items-center gap-3 rounded-lg border bg-surface px-4 py-3 transition-colors sm:flex-nowrap',
        selected ? 'border-line-strong bg-selected' : 'border-line hover:border-line-strong',
      )}
    >
      <Checkbox
        checked={selected}
        onChange={() => onToggleSelect(feed.id)}
        onClick={(event) => event.stopPropagation()}
        aria-label={t('subs.selectFeed', { name: feed.title })}
      />
      <FeedIcon feed={feed} size={24} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <Link
            to={`/feed/${feed.id}`}
            className="truncate text-sm font-medium text-fg transition-colors hover:text-accent"
          >
            {feed.title}
          </Link>
          {feed.lastError && (
            <span title={t('subs.feed.error', { msg: feed.lastError })} className="shrink-0 text-danger">
              <AlertCircle size={14} strokeWidth={1.5} />
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-subtle">
          <span className="max-w-[240px] truncate">{feed.siteUrl ?? feed.url}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{t('subs.feed.count', { n: articleCount })}</span>
          {unreadCount > 0 && (
            <span className="font-medium tabular-nums text-fg">{t('subs.feed.unread', { n: unreadCount })}</span>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {feed.lastFetchedAt
              ? t('subs.feed.updated', { time: formatRelativeTime(feed.lastFetchedAt, locale) })
              : t('subs.feed.never')}
          </span>
        </div>
      </div>
      <div className="flex w-full items-center justify-end gap-2 border-t border-line pt-2 sm:w-auto sm:border-0 sm:pt-0">
        <IconButton
          size="sm"
          onClick={() => onRefresh(feed)}
          disabled={refreshing}
          title={t('list.refresh')}
          aria-label={t('list.refresh')}
        >
          {refreshing ? <Spinner size={12} /> : <RefreshCw size={14} strokeWidth={1.5} />}
        </IconButton>
        <Select
          size="sm"
          value={feed.folderId ?? ''}
          onChange={(event) => onMove(feed.id, event.target.value || undefined)}
          wrapperClassName="min-w-0 flex-1 sm:max-w-[128px] sm:flex-initial"
          title={t('subs.feed.move')}
          aria-label={t('subs.feed.move')}
        >
          <option value="">{t('subs.folder.default')}</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </Select>
        <IconButton
          size="sm"
          tone="danger"
          onClick={() => onRequestDelete(feed)}
          title={t('subs.feed.delete')}
          aria-label={t('subs.feed.delete')}
        >
          <Trash2 size={14} strokeWidth={1.5} />
        </IconButton>
      </div>
    </div>
  )
}
