import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams, useLocation } from 'react-router-dom'
import {
  AlertCircle,
  CheckCheck,
  Globe2,
  List,
  Menu,
  PanelLeftOpen,
  RefreshCw,
  Rss,
  Search,
  X,
} from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { useCapabilities, usePlatform } from '../platform'
import { cn } from '../lib/utils'
import { normalizeProxyUrl } from '../lib/proxy'
import { filterArticles } from '../lib/selectors'
import {
  Button,
  IconButton,
  ResizeHandle,
  SearchInput,
  SegmentedControl,
  Spinner,
} from '../design-system'
import { LIST_WIDTH_BOUNDS, READER_MIN_WIDTH, SIDEBAR_WIDTH_BOUNDS } from '../types'
import { ArticleList } from './ArticleList'
import { Reader, type ReaderActionsHandle } from './Reader'
import { Welcome } from './Welcome'
import { FeedIcon } from './FeedIcon'
import { useTimelineShortcuts } from '../features/timeline/useTimelineShortcuts'

const PAGE_SIZE = 80

export function TimelinePage() {
  const t = useT()
  const platform = usePlatform()
  const capabilities = useCapabilities()
  const { feedId } = useParams()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get('a')

  const feeds = useAppStore((state) => state.feeds)
  const articles = useAppStore((state) => state.articles)
  const settings = useAppStore((state) => state.settings)
  const query = useAppStore((state) => state.query)
  const setQuery = useAppStore((state) => state.setQuery)
  const refreshing = useAppStore((state) => state.refreshing)
  const online = useAppStore((state) => state.online)
  const refreshAll = useAppStore((state) => state.refreshAll)
  const refreshFeed = useAppStore((state) => state.refreshFeed)
  const setFeedProxy = useAppStore((state) => state.setFeedProxy)
  const markAllRead = useAppStore((state) => state.markAllRead)
  const toggleStar = useAppStore((state) => state.toggleStar)
  const markRead = useAppStore((state) => state.markRead)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen)
  const setAddFeedOpen = useAppStore((state) => state.setAddFeedOpen)
  const setShortcutsOpen = useAppStore((state) => state.setShortcutsOpen)

  const [searchOpen, setSearchOpen] = useState(false)
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [retryingFeed, setRetryingFeed] = useState(false)
  const [dismissedErrorKey, setDismissedErrorKey] = useState<string | null>(null)
  const [sessionReadIds, setSessionReadIds] = useState<Set<string>>(() => new Set())
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const readerActionsRef = useRef<ReaderActionsHandle | null>(null)

  const isStarred = location.pathname === '/starred'
  const feed = useMemo(() => feeds.find((candidate) => candidate.id === feedId), [feeds, feedId])

  const scopedAll = useMemo(
    () =>
      filterArticles(articles, {
        ...(feedId ? { feedId } : {}),
        ...(isStarred ? { starred: true } : {}),
        query,
        unreadOnly: false,
        feeds,
      }),
    [articles, feedId, isStarred, query, feeds],
  )

  const trueUnread = useMemo(
    () => scopedAll.filter((article) => !article.read),
    [scopedAll],
  )

  const scopedUnread = useMemo(
    () =>
      sessionReadIds.size === 0
        ? trueUnread
        : scopedAll.filter((article) => !article.read || sessionReadIds.has(article.id)),
    [scopedAll, trueUnread, sessionReadIds],
  )

  const filtered = settings.unreadOnly ? scopedUnread : scopedAll
  const allCount = scopedAll.length
  const unreadInScope = trueUnread.length

  const visible = useMemo(() => filtered.slice(0, limit), [filtered, limit])
  const selected = useMemo(
    () => articles.find((article) => article.id === selectedId) ?? null,
    [articles, selectedId],
  )
  const selectedIndex = useMemo(
    () => (selectedId ? filtered.findIndex((article) => article.id === selectedId) : -1),
    [filtered, selectedId],
  )
  const prevArticle = selectedIndex > 0 ? filtered[selectedIndex - 1] ?? null : null
  const nextArticle =
    selectedIndex >= 0 && selectedIndex < filtered.length - 1 ? filtered[selectedIndex + 1] ?? null : null
  const selectedFeed = useMemo(
    () => (selected ? feeds.find((candidate) => candidate.id === selected.feedId) : undefined),
    [feeds, selected],
  )
  const hideList = Boolean(selected) && settings.listHidden && capabilities.collapsiblePanes
  const title = isStarred ? t('nav.starred') : feed ? feed.title : t('nav.timeline')
  const showWelcome = feeds.length === 0 && !query && !isStarred && !feedId

  // Clamp --sidebar-width and --list-width dynamically so Reader always retains at least READER_MIN_WIDTH.
  useEffect(() => {
    const clampPanes = (): void => {
      const root = document.documentElement.style
      if (window.innerWidth < 1024) {
        root.setProperty('--sidebar-width', `${settings.sidebarWidth}px`)
        root.setProperty('--list-width', `${settings.listWidth}px`)
        return
      }
      const available = Math.max(0, window.innerWidth - READER_MIN_WIDTH)
      let sw = settings.sidebarHidden ? 0 : settings.sidebarWidth
      let lw = hideList ? 0 : settings.listWidth

      if (!settings.sidebarHidden && !hideList && sw + lw > available) {
        lw = Math.max(LIST_WIDTH_BOUNDS.min, available - sw)
        if (sw + lw > available) {
          sw = Math.max(SIDEBAR_WIDTH_BOUNDS.min, available - lw)
        }
        if (sw + lw > available && sw + lw > 0) {
          const ratio = available / (sw + lw)
          sw = Math.floor(sw * ratio)
          lw = Math.floor(lw * ratio)
        }
      } else if (!settings.sidebarHidden && sw > available) {
        sw = Math.max(SIDEBAR_WIDTH_BOUNDS.min, available)
      } else if (!hideList && lw > available) {
        lw = Math.max(LIST_WIDTH_BOUNDS.min, available)
      }

      if (!settings.sidebarHidden) root.setProperty('--sidebar-width', `${Math.round(sw)}px`)
      if (!hideList) root.setProperty('--list-width', `${Math.round(lw)}px`)
    }

    clampPanes()
    window.addEventListener('resize', clampPanes)
    return () => window.removeEventListener('resize', clampPanes)
  }, [settings.sidebarWidth, settings.listWidth, settings.sidebarHidden, hideList])

  const rememberSessionRead = useCallback((articleId: string): void => {
    if (!useAppStore.getState().settings.unreadOnly) return
    setSessionReadIds((prev) => {
      if (prev.has(articleId)) return prev
      const next = new Set(prev)
      next.add(articleId)
      return next
    })
  }, [])

  useEffect(() => {
    setSessionReadIds(new Set())
  }, [feedId, isStarred, settings.unreadOnly])

  useEffect(() => {
    if (!selectedId) return
    const article = useAppStore.getState().articles.find((candidate) => candidate.id === selectedId)
    if (article && !article.read) {
      rememberSessionRead(article.id)
      if (settings.markReadOnOpen) {
        void markRead(article.id, true)
      }
    }
  }, [selectedId, settings.markReadOnOpen, markRead, rememberSessionRead])

  useEffect(() => {
    if (!selectedId) return
    const escaped =
      typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(selectedId)
        : selectedId.replace(/"/g, '\\"')
    const element = document.querySelector(`[data-article-id="${escaped}"]`)
    element?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])

  useEffect(() => {
    setLimit(PAGE_SIZE)
    listRef.current?.scrollTo({ top: 0 })
  }, [feedId, isStarred, query, settings.unreadOnly])

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus()
  }, [searchOpen])

  const select = useCallback(
    (articleId: string): void => {
      const state = useAppStore.getState()
      const article = state.articles.find((candidate) => candidate.id === articleId)
      if (article && !article.read) {
        rememberSessionRead(article.id)
      }
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.set('a', articleId)
        next.delete('translate')
        return next
      })
      if (article && state.settings.markReadOnOpen && !article.read) void markRead(article.id, true)
    },
    [markRead, rememberSessionRead, setSearchParams],
  )

  const openWithTranslate = useCallback(
    (articleId: string): void => {
      const state = useAppStore.getState()
      const article = state.articles.find((candidate) => candidate.id === articleId)
      if (article && !article.read) {
        rememberSessionRead(article.id)
      }
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.set('a', articleId)
        next.set('translate', '1')
        return next
      })
      if (article && state.settings.markReadOnOpen && !article.read) void markRead(article.id, true)
    },
    [markRead, rememberSessionRead, setSearchParams],
  )

  const clearSelection = useCallback((): void => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('a')
        next.delete('translate')
        return next
      },
      { replace: true },
    )
  }, [setSearchParams])

  const handleMarkAllRead = useCallback(async (): Promise<void> => {
    if (unreadInScope === 0) return
    if (isStarred) {
      await markAllRead(undefined, trueUnread.map((article) => article.id))
    } else {
      await markAllRead(feedId)
    }
  }, [feedId, isStarred, markAllRead, trueUnread, unreadInScope])

  useTimelineShortcuts({
    filtered,
    articles,
    selectedId,
    searchOpen,
    onSelect: select,
    onClearSelection: clearSelection,
    onOpenSearch: () => setSearchOpen(true),
    onCloseSearch: () => {
      setSearchOpen(false)
      setQuery('')
    },
    onToggleStar: (id) => void toggleStar(id),
    onToggleRead: (id, read) => void markRead(id, read),
    onOpenOriginal: (id) => {
      const article = useAppStore.getState().articles.find((candidate) => candidate.id === id)
      if (article?.link) void platform.openExternal(article.link)
    },
    onToggleAi: () => readerActionsRef.current?.toggleAi(),
    onTranslate: () => readerActionsRef.current?.triggerTranslate(),
    onToggleSidebar: () => {
      if (capabilities.collapsiblePanes) void saveSettings({ sidebarHidden: !settings.sidebarHidden })
    },
    onToggleList: () => {
      if (capabilities.collapsiblePanes && selectedId) void saveSettings({ listHidden: !settings.listHidden })
    },
    onToggleShortcuts: () => setShortcutsOpen(true),
    onRefreshAll: () => {
      const state = useAppStore.getState()
      if (!state.refreshing.running && state.online) void refreshAll()
    },
    onToggleUnreadOnly: () => void saveSettings({ unreadOnly: !settings.unreadOnly }),
    onMarkAllRead: () => void handleMarkAllRead(),
  })

  const onListScroll = (event: React.UIEvent<HTMLDivElement>): void => {
    const element = event.currentTarget
    if (element.scrollHeight - element.scrollTop - element.clientHeight < 400) {
      if (limit < filtered.length) setLimit((current) => current + PAGE_SIZE)
    }
  }

  if (!feed && feedId) {
    return (
      <div className="flex flex-1 items-center justify-center px-8 text-center">
        <div>
          <p className="text-base font-medium text-fg">{t('list.feedNotFound.title')}</p>
          <p className="mt-1 text-xs text-muted">{t('list.feedNotFound.desc')}</p>
        </div>
      </div>
    )
  }

  if (showWelcome) {
    return (
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-bg pb-20 sm:pb-0">
        {capabilities.collapsiblePanes && settings.sidebarHidden && (
          <div className="absolute left-4 top-3 hidden lg:block">
            <IconButton
              size="md"
              onClick={() => void saveSettings({ sidebarHidden: false })}
              aria-label={t('layout.showSidebar')}
              title={t('layout.showSidebar')}
            >
              <PanelLeftOpen size={16} strokeWidth={1.5} />
            </IconButton>
          </div>
        )}
        <Welcome standalone />
      </div>
    )
  }

  const errorKey = feed?.lastError ? `${feed.id}:${feed.lastError}` : null
  const showFeedError = Boolean(feed?.lastError && errorKey !== dismissedErrorKey)
  const canToggleProxy = Boolean(
    settings.proxy.enabled && settings.proxy.mode === 'selected' && normalizeProxyUrl(settings.proxy.url),
  )

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <section
        aria-label={t('a11y.articleList')}
        className={cn(
          'relative flex min-h-0 min-w-0 flex-col bg-bg',
          'w-full lg:w-[var(--list-width)] lg:shrink-0 lg:border-r lg:border-line',
          selected && 'hidden lg:flex',
          hideList && 'lg:hidden',
        )}
      >
        <header className="app-safe-top z-[var(--z-header)] shrink-0 border-b border-line bg-bg">
          <div className="mx-auto flex min-h-[var(--header-height)] w-full max-w-[780px] items-center gap-2 px-4 lg:max-w-none">
            {capabilities.collapsiblePanes && settings.sidebarHidden && (
              <IconButton
                size="md"
                onClick={() => void saveSettings({ sidebarHidden: false })}
                className="hidden lg:inline-flex"
                aria-label={t('layout.showSidebar')}
                title={t('layout.showSidebar')}
              >
                <PanelLeftOpen size={16} strokeWidth={1.5} />
              </IconButton>
            )}
            <IconButton
              size="md"
              onClick={() => setSidebarOpen(true)}
              className="sm:hidden"
              aria-label={t('nav.openSidebar')}
            >
              <Menu size={18} strokeWidth={1.5} />
            </IconButton>
            {feed && <FeedIcon feed={feed} size={18} />}
            <h1 className="min-w-0 truncate text-md font-medium text-fg">{title}</h1>
            <div className="ml-auto flex items-center gap-1">
              <IconButton
                size="md"
                onClick={() => {
                  setSearchOpen((value) => !value)
                  if (searchOpen) setQuery('')
                }}
                pressed={searchOpen || Boolean(query)}
                aria-label={t('list.search')}
                title={capabilities.keyboardShortcuts ? `${t('list.search')} (/)` : t('list.search')}
              >
                <Search size={16} strokeWidth={1.5} />
              </IconButton>
              <IconButton
                size="md"
                onClick={() => void refreshAll()}
                disabled={refreshing.running || !online}
                aria-label={t('list.refresh')}
                title={capabilities.keyboardShortcuts ? `${t('list.refresh')} (R)` : t('list.refresh')}
              >
                {refreshing.running ? <Spinner size={16} /> : <RefreshCw size={16} strokeWidth={1.5} />}
              </IconButton>
              <IconButton
                size="md"
                onClick={() => void handleMarkAllRead()}
                aria-label={t('list.markAllRead')}
                title={capabilities.keyboardShortcuts ? `${t('list.markAllRead')} (Shift+A)` : t('list.markAllRead')}
                disabled={unreadInScope === 0}
              >
                <CheckCheck size={16} strokeWidth={1.5} />
              </IconButton>
              <IconButton
                size="md"
                onClick={() => void saveSettings({ view: settings.view === 'card' ? 'compact' : 'card' })}
                className="hidden sm:inline-flex"
                pressed={settings.view === 'compact'}
                aria-label={settings.view === 'card' ? t('list.viewCompact') : t('list.viewCard')}
                title={settings.view === 'card' ? t('list.viewCompact') : t('list.viewCard')}
              >
                <List size={16} strokeWidth={1.5} />
              </IconButton>
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-[780px] items-center gap-2 px-4 pb-3 lg:max-w-none">
            <SegmentedControl<'all' | 'unread'>
              size="sm"
              ariaLabel={t('a11y.filterStatus')}
              value={settings.unreadOnly ? 'unread' : 'all'}
              onChange={(value) => void saveSettings({ unreadOnly: value === 'unread' })}
              options={[
                { value: 'all', label: `${t('list.filter.all')} (${allCount})` },
                { value: 'unread', label: `${t('list.filter.unread')} (${unreadInScope})` },
              ]}
            />
          </div>

          {searchOpen && (
            <div className="mx-auto w-full max-w-[780px] px-4 pb-3 lg:max-w-none">
              <SearchInput
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onClear={() => setQuery('')}
                clearLabel={t('list.clearSearch')}
                placeholder={t('list.search.placeholder')}
                aria-label={t('list.search.placeholder')}
              />
            </div>
          )}
        </header>

        <div ref={listRef} onScroll={onListScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-[780px] lg:max-w-none">
            {showFeedError && feed && (
              <div
                role="alert"
                className="mx-4 mt-3 flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
              >
                <AlertCircle size={15} strokeWidth={1.5} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="break-words leading-relaxed">
                    {t('list.feedErrorBanner', { msg: feed.lastError ?? '' })}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      loading={retryingFeed}
                      onClick={() => {
                        setRetryingFeed(true)
                        void refreshFeed(feed.id).finally(() => setRetryingFeed(false))
                      }}
                    >
                      {t('common.retry')}
                    </Button>
                    {canToggleProxy && (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Globe2 size={14} strokeWidth={1.5} />}
                        onClick={() => void setFeedProxy(feed.id, !feed.useProxy)}
                      >
                        {feed.useProxy ? t('menu.proxy') : t('list.feedErrorProxy')}
                      </Button>
                    )}
                  </div>
                </div>
                <IconButton
                  size="sm"
                  onClick={() => setDismissedErrorKey(errorKey)}
                  aria-label={t('common.close')}
                  className="-mr-1 -mt-1 text-danger/80 hover:bg-danger/10 hover:text-danger"
                >
                  <X size={14} strokeWidth={1.5} />
                </IconButton>
              </div>
            )}

            <ArticleList
              articles={visible}
              feeds={feeds}
              selectedId={selectedId}
              view={settings.view}
              onSelect={select}
              onOpenTranslate={openWithTranslate}
              hasFeeds={feeds.length > 0}
              hasQuery={Boolean(query.trim())}
              unreadOnly={settings.unreadOnly}
              onClearSearch={() => {
                setQuery('')
                setSearchOpen(false)
              }}
              onShowAll={() => void saveSettings({ unreadOnly: false })}
              onAddFeed={() => setAddFeedOpen(true)}
            />
            {limit < filtered.length && (
              <div className="flex justify-center py-4 pb-20 sm:pb-6">
                <Button variant="outline" size="sm" onClick={() => setLimit((current) => current + PAGE_SIZE)}>
                  {t('list.loadMore')}
                </Button>
              </div>
            )}
          </div>
        </div>

        {capabilities.resizablePanes && !hideList && (
          <ResizeHandle
            value={settings.listWidth}
            min={LIST_WIDTH_BOUNDS.min}
            max={LIST_WIDTH_BOUNDS.max}
            defaultValue={LIST_WIDTH_BOUNDS.default}
            cssVar="--list-width"
            getDynamicMax={() => {
              const sidebarSpace = settings.sidebarHidden ? 0 : settings.sidebarWidth
              return window.innerWidth - sidebarSpace - READER_MIN_WIDTH
            }}
            onCommit={(listWidth) => void saveSettings({ listWidth })}
            aria-label={t('layout.resizeList')}
          />
        )}
      </section>

      <section
        aria-label={t('a11y.articleReader')}
        className={cn('min-h-0 min-w-0 flex-1 bg-bg', !selected && 'hidden lg:block')}
      >
        {selected ? (
          <Reader
            article={selected}
            feed={selectedFeed}
            onBack={clearSelection}
            onPrev={prevArticle ? () => select(prevArticle.id) : undefined}
            onNext={nextArticle ? () => select(nextArticle.id) : undefined}
            listHidden={hideList}
            onToggleList={
              capabilities.collapsiblePanes
                ? () => void saveSettings({ listHidden: !settings.listHidden })
                : undefined
            }
            onShowSidebar={
              hideList && settings.sidebarHidden
                ? () => void saveSettings({ sidebarHidden: false })
                : undefined
            }
            actionsRef={readerActionsRef}
          />
        ) : (
          <ReaderPlaceholder />
        )}
      </section>
    </div>
  )
}

function ReaderPlaceholder() {
  const t = useT()
  const capabilities = useCapabilities()
  const feeds = useAppStore((state) => state.feeds)
  const setShortcutsOpen = useAppStore((state) => state.setShortcutsOpen)

  const shortcuts = [
    { keys: ['J', 'K'], label: t('reader.shortcut.move') },
    { keys: ['S'], label: t('reader.star') },
    { keys: ['M'], label: t('reader.markRead') },
    { keys: ['/'], label: t('list.search') },
  ]

  return (
    <div className="flex h-full flex-col items-center justify-center px-10 text-center">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface text-muted">
        <Rss size={18} strokeWidth={1.5} />
      </div>
      <p className="text-md font-medium text-fg">{t('reader.empty.title')}</p>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">{t('reader.empty.desc')}</p>
      {feeds.length > 0 && capabilities.keyboardShortcuts && (
        <div className="mt-8 flex flex-col items-center gap-3">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-subtle">
            {shortcuts.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1">
                  {item.keys.map((key) => (
                    <kbd
                      key={key}
                      className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-xs border border-line bg-surface px-1.5 font-mono text-2xs text-muted shadow-xs"
                    >
                      {key}
                    </kbd>
                  ))}
                </span>
                <span>{item.label}</span>
              </span>
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShortcutsOpen(true)}
            className="text-xs text-subtle hover:text-fg"
          >
            <kbd className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-xs border border-line bg-surface px-1.5 font-mono text-2xs text-muted shadow-xs">
              ?
            </kbd>
            <span>{t('shortcuts.help')}</span>
          </Button>
        </div>
      )}
    </div>
  )
}
