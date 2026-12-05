import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ChevronRight,
  Inbox,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Rss,
  Settings,
  Star,
  X,
} from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { usePlatform } from '../platform'
import { cn, formatRelativeTime } from '../lib/utils'
import { unreadByFeed, unreadCount } from '../lib/selectors'
import { BrandMark, IconButton, ProgressBar, ResizeHandle, Spinner, TruncatedTooltip } from '../design-system'
import { FeedContextMenu } from './FeedContextMenu'
import { FeedRow } from '../features/sidebar/FeedRow'
import { useFeedDragReorder } from '../features/sidebar/useFeedDragReorder'
import { READER_MIN_WIDTH, SIDEBAR_WIDTH_BOUNDS, type Feed } from '../types'

export function Sidebar() {
  const t = useT()
  const location = useLocation()
  const platform = usePlatform()
  const feeds = useAppStore((state) => state.feeds)
  const folders = useAppStore((state) => state.folders)
  const articles = useAppStore((state) => state.articles)
  const settings = useAppStore((state) => state.settings)
  const sidebarOpen = useAppStore((state) => state.sidebarOpen)
  const refreshing = useAppStore((state) => state.refreshing)
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen)
  const setAddFeedOpen = useAppStore((state) => state.setAddFeedOpen)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const refreshAll = useAppStore((state) => state.refreshAll)

  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set())
  const [menu, setMenu] = useState<{ feedId: string; x: number; y: number } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  const drag = useFeedDragReorder()

  const close = (): void => setSidebarOpen(false)

  useEffect(() => {
    if (!sidebarOpen) return
    return platform.onBackRequest(() => {
      setSidebarOpen(false)
      return true
    })
  }, [sidebarOpen, platform, setSidebarOpen])

  const unread = useMemo(() => unreadCount(articles), [articles])
  const perFeed = useMemo(() => unreadByFeed(articles), [articles])
  const starred = useMemo(() => articles.filter((article) => article.starred).length, [articles])

  const grouped = useMemo(() => {
    const byFolder = new Map<string, Feed[]>()
    const ungrouped: Feed[] = []
    for (const feed of feeds) {
      if (feed.folderId && folders.some((folder) => folder.id === feed.folderId)) {
        const list = byFolder.get(feed.folderId) ?? []
        list.push(feed)
        byFolder.set(feed.folderId, list)
      } else {
        ungrouped.push(feed)
      }
    }
    return { byFolder, ungrouped }
  }, [feeds, folders])

  const lastUpdated = feeds.reduce((latest, feed) => Math.max(latest, feed.lastFetchedAt ?? 0), 0)
  const isFeedActive = (feedId: string): boolean => location.pathname === `/feed/${feedId}`

  const toggleFolder = (folderId: string): void => {
    setCollapsedFolders((current) => {
      const next = new Set(current)
      if (next.has(folderId)) next.delete(folderId)
      else next.add(folderId)
      return next
    })
  }

  const openMenuAt = (feedId: string, x: number, y: number): void => {
    setMenu({ feedId, x, y })
    setMenuOpen(true)
  }

  const openMenu = (feedId: string, event: React.MouseEvent): void => {
    event.preventDefault()
    event.stopPropagation()
    openMenuAt(feedId, event.clientX, event.clientY)
  }

  const renderFeedRow = (feed: Feed) => (
    <FeedRow
      key={feed.id}
      feed={feed}
      unread={perFeed.get(feed.id) ?? 0}
      active={isFeedActive(feed.id)}
      dragging={drag.dragId === feed.id}
      dropPosition={drag.dropTarget?.feedId === feed.id ? drag.dropTarget.position : null}
      onNavigate={close}
      suppressClick={drag.suppressClick}
      reorderEnabled={drag.reorderEnabled}
      onContextMenu={openMenu}
      onMore={openMenuAt}
      onDragStart={drag.handleDragStart(feed.id)}
      onDragEnd={drag.handleDragEnd}
      onDragOver={drag.handleRowDragOver(feed)}
      onDragLeave={() => drag.setDropTarget((current) => (current?.feedId === feed.id ? null : current))}
      onDrop={drag.handleRowDrop(feed)}
      onPointerDragStart={drag.startPointerDrag(feed.id)}
    />
  )

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-[var(--z-backdrop)] bg-overlay lg:hidden"
          onClick={close}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          'app-safe-top fixed inset-y-0 left-0 z-[var(--z-modal)] flex w-[280px] flex-col border-r border-line bg-sidebar transition-[transform,visibility] duration-[var(--duration-normal)] ease-[var(--ease-standard)]',
          'lg:relative lg:z-auto lg:visible lg:w-[var(--sidebar-width)] lg:shrink-0 lg:translate-x-0',
          sidebarOpen ? 'visible translate-x-0' : 'invisible -translate-x-full',
          settings.sidebarHidden && 'lg:hidden',
        )}
      >
        <div className="flex h-[var(--header-height)] shrink-0 items-center gap-2 px-4">
          <BrandMark size={24} />
          <span className="min-w-0 flex-1 truncate text-md font-medium text-fg">FlowRead</span>
          {platform.capabilities.collapsiblePanes && (
            <IconButton
              size="sm"
              onClick={() => void saveSettings({ sidebarHidden: true })}
              className="hidden lg:inline-flex"
              aria-label={t('layout.hideSidebar')}
              title={t('layout.hideSidebar')}
            >
              <PanelLeftClose size={16} strokeWidth={1.5} />
            </IconButton>
          )}
          <IconButton size="sm" onClick={close} className="lg:hidden" aria-label={t('common.close')}>
            <X size={16} strokeWidth={1.5} />
          </IconButton>
        </div>

        <nav className="space-y-1 px-2">
          <NavItem
            to="/"
            icon={<Inbox size={16} strokeWidth={1.5} />}
            label={t('nav.timeline')}
            count={unread}
            active={location.pathname === '/'}
            onNavigate={close}
          />
          <NavItem
            to="/starred"
            icon={<Star size={16} strokeWidth={1.5} />}
            label={t('nav.starred')}
            count={starred}
            active={location.pathname === '/starred'}
            onNavigate={close}
          />
          <NavItem
            to="/subscriptions"
            icon={<Rss size={16} strokeWidth={1.5} />}
            label={t('nav.subscriptions')}
            count={feeds.length}
            active={location.pathname === '/subscriptions'}
            onNavigate={close}
          />
        </nav>

        <div className="mt-6 flex items-center justify-between px-4 pb-2">
          <span className="text-xs font-medium text-subtle">
            {t('sidebar.feeds')}
          </span>
          <IconButton
            size="sm"
            onClick={() => {
              setAddFeedOpen(true)
              close()
            }}
            aria-label={t('nav.addFeed')}
            title={t('nav.addFeed')}
          >
            <Plus size={16} strokeWidth={1.5} />
          </IconButton>
        </div>

        <div data-feed-scroll className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {feeds.length === 0 && (
            <p className="px-2 py-2 text-xs leading-relaxed text-subtle">{t('subs.empty.desc')}</p>
          )}

          {folders.map((folder) => {
            const list = grouped.byFolder.get(folder.id) ?? []
            if (list.length === 0) return null
            const collapsed = collapsedFolders.has(folder.id)
            const isOver = drag.folderOver === folder.id
            return (
              <div key={folder.id} className="mb-2">
                <button
                  type="button"
                  onClick={() => toggleFolder(folder.id)}
                  onDragOver={(event) => {
                    if (!drag.dragId) return
                    event.preventDefault()
                    event.stopPropagation()
                    drag.setFolderOver(folder.id)
                  }}
                  onDragLeave={() => drag.setFolderOver((current) => (current === folder.id ? null : current))}
                  onDrop={drag.handleFolderDrop(folder.id)}
                  data-folder-row={folder.id}
                  aria-expanded={!collapsed}
                  className={cn(
                    'flex h-8 w-full items-center gap-2 rounded-md px-2 text-xs font-medium text-muted transition-colors hover:bg-hover',
                    isOver && 'bg-accent-soft text-accent ring-1 ring-accent/40',
                  )}
                >
                  <span className="flex w-4 shrink-0 justify-center text-subtle">
                    <ChevronRight
                      size={14}
                      strokeWidth={1.5}
                      className={cn('transition-transform duration-[var(--duration-fast)]', !collapsed && 'rotate-90')}
                    />
                  </span>
                  <TruncatedTooltip text={folder.name} className="min-w-0 flex-1 truncate text-left" />
                </button>
                {!collapsed && (
                  <div className="mt-1 space-y-0.5" onDragLeave={() => drag.setDropTarget(null)}>
                    {list.map(renderFeedRow)}
                  </div>
                )}
              </div>
            )
          })}

          {grouped.ungrouped.length > 0 && (
            <div className={cn('space-y-0.5', folders.length > 0 && 'mt-2 border-t border-line pt-2')}>
              {grouped.ungrouped.map(renderFeedRow)}
            </div>
          )}
        </div>

        <footer className="app-safe-bottom space-y-1 border-t border-line p-2">
          {refreshing.running ? (
            <div className="px-2 py-2">
              <div className="flex items-center gap-2 text-xs text-muted">
                <Spinner size={14} className="text-accent" />
                <span className="tabular-nums">
                  {t('refresh.progress', { done: refreshing.done, total: refreshing.total })}
                </span>
              </div>
              <ProgressBar
                size="thin"
                className="mt-2"
                value={refreshing.total ? (refreshing.done / refreshing.total) * 100 : 0}
                aria-label={t('refresh.progress', { done: refreshing.done, total: refreshing.total })}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-xs text-subtle transition-colors hover:bg-hover hover:text-fg disabled:opacity-45"
              disabled={feeds.length === 0}
            >
              <span className="flex w-4 shrink-0 justify-center">
                <RefreshCw size={14} strokeWidth={1.5} />
              </span>
              <span className="truncate">
                {lastUpdated
                  ? t('subs.feed.updated', { time: formatRelativeTime(lastUpdated, settings.locale) })
                  : t('subs.feed.never')}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSettingsOpen(true)
              close()
            }}
            className="flex min-h-[var(--control-height-md)] w-full items-center gap-2 rounded-md px-2 text-sm font-medium text-muted transition-colors hover:bg-hover hover:text-fg"
          >
            <span className="flex w-4 shrink-0 justify-center text-subtle">
              <Settings size={16} strokeWidth={1.5} />
            </span>
            {t('nav.settings')}
          </button>
        </footer>

        {platform.capabilities.resizablePanes && !settings.sidebarHidden && (
          <ResizeHandle
            value={settings.sidebarWidth}
            min={SIDEBAR_WIDTH_BOUNDS.min}
            max={SIDEBAR_WIDTH_BOUNDS.max}
            defaultValue={SIDEBAR_WIDTH_BOUNDS.default}
            cssVar="--sidebar-width"
            getDynamicMax={() => {
              const listSpace = settings.listHidden ? 0 : settings.listWidth
              return window.innerWidth - listSpace - READER_MIN_WIDTH
            }}
            onCommit={(sidebarWidth) => void saveSettings({ sidebarWidth })}
            aria-label={t('layout.resizeSidebar')}
          />
        )}
      </aside>

      {menu && (
        <FeedContextMenu
          feedId={menu.feedId}
          x={menu.x}
          y={menu.y}
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </>
  )
}

function NavItem({
  to,
  icon,
  label,
  count,
  active,
  onNavigate,
}: {
  to: string
  icon: React.ReactNode
  label: string
  count?: number
  active: boolean
  onNavigate: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-[var(--control-height-md)] items-center gap-2 rounded-md px-2 text-sm font-medium transition-colors',
        active ? 'bg-surface text-fg shadow-xs ring-1 ring-line' : 'text-muted hover:bg-hover hover:text-fg',
      )}
    >
      <span className={cn('flex w-4 shrink-0 justify-center', active ? 'text-fg' : 'text-subtle')}>{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count != null && count > 0 && (
        <span className="shrink-0 font-mono text-xs tabular-nums text-subtle">
          {count > 999 ? '999+' : count}
        </span>
      )}
    </Link>
  )
}
