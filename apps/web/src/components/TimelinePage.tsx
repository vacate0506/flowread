import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams, useLocation } from 'react-router-dom'
import {
  CheckCheck,
  List,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Rss,
  Search,
  Star,
} from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { useCapabilities } from '../platform'
import { cn } from '../lib/utils'
import { filterArticles, unreadCount } from '../lib/selectors'
import {
  Button,
  IconButton,
  ResizeHandle,
  SearchInput,
  SegmentedControl,
  Spinner,
} from '../design-system'
import { LIST_WIDTH_BOUNDS, READER_MIN_WIDTH } from '../types'
import { ArticleList } from './ArticleList'
import { Reader } from './Reader'
import { Welcome } from './Welcome'
import { FeedIcon } from './FeedIcon'
import { useTimelineShortcuts } from '../features/timeline/useTimelineShortcuts'

const PAGE_SIZE = 80

export function TimelinePage() {
  const t = useT()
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
  const refreshAll = useAppStore((state) => state.refreshAll)
  const markAllRead = useAppStore((state) => state.markAllRead)
  const toggleStar = useAppStore((state) => state.toggleStar)
  const markRead = useAppStore((state) => state.markRead)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen)
  const setAddFeedOpen = useAppStore((state) => state.setAddFeedOpen)

  const [searchOpen, setSearchOpen] = useState(false)
  const [limit, setLimit] = useState(PAGE_SIZE)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const isStarred = location.pathname === '/starred'
  const feed = useMemo(() => feeds.find((candidate) => candidate.id === feedId), [feeds, feedId])

  const filtered = useMemo(
    () =>
      filterArticles(articles, {
        ...(feedId ? { feedId } : {}),
        ...(isStarred ? { starred: true } : {}),
        query,
        unreadOnly: settings.unreadOnly,
        feeds,
      }),
    [articles, feedId, isStarred, query, settings.unreadOnly, feeds],
  )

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
  const unread = useMemo(() => unreadCount(articles, feedId), [articles, feedId])
  const title = isStarred ? t('nav.starred') : feed ? feed.title : t('nav.timeline')

  useEffect(() => {
    if (!selectedId) return
    const article = articles.find((candidate) => candidate.id === selectedId)
    if (article && settings.markReadOnOpen && !article.read) {
      void markRead(article.id, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, settings.markReadOnOpen, markRead])

  useEffect(() => {
    setLimit(PAGE_SIZE)
    listRef.current?.scrollTo({ top: 0 })
  }, [feedId, isStarred, query, settings.unreadOnly])

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus()
  }, [searchOpen])

  const select = useCallback(
    (articleId: string): void => {
      const next = new URLSearchParams(searchParams)
      next.set('a', articleId)
      setSearchParams(next)
      const article = articles.find((candidate) => candidate.id === articleId)
      if (article && settings.markReadOnOpen && !article.read) void markRead(article.id, true)
    },
    [articles, markRead, searchParams, setSearchParams, settings.markReadOnOpen],
  )

  const clearSelection = useCallback((): void => {
    const next = new URLSearchParams(searchParams)
    next.delete('a')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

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

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <section
        className={cn(
          'relative flex min-h-0 min-w-0 flex-col bg-bg',
          'w-full lg:w-[var(--list-width)] lg:shrink-0 lg:border-r lg:border-line',
          selected && 'hidden lg:flex',
          hideList && 'lg:hidden',
        )}
      >
        <header className="app-safe-top z-[var(--z-header)] shrink-0 border-b border-line bg-bg">
          <div className="mx-auto flex h-[var(--header-height)] w-full max-w-[780px] items-center gap-2 px-4 lg:max-w-none">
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
            {unread > 0 && (
              <span className="shrink-0 font-mono text-xs tabular-nums text-subtle">{unread}</span>
            )}
            <div className="ml-auto flex items-center gap-1">
              {capabilities.collapsiblePanes && selected && !settings.listHidden && (
                <IconButton
                  size="md"
                  onClick={() => void saveSettings({ listHidden: true })}
                  className="hidden lg:inline-flex"
                  aria-label={t('layout.hideList')}
                  title={t('layout.hideList')}
                >
                  <PanelLeftClose size={16} strokeWidth={1.5} />
                </IconButton>
              )}
              <IconButton
                size="md"
                onClick={() => {
                  setSearchOpen((value) => !value)
                  if (searchOpen) setQuery('')
                }}
                active={searchOpen || Boolean(query)}
                aria-label={t('list.search')}
                title={t('list.search')}
              >
                <Search size={16} strokeWidth={1.5} />
              </IconButton>
              <IconButton
                size="md"
                onClick={() => void refreshAll()}
                disabled={refreshing.running}
                aria-label={t('list.refresh')}
                title={t('list.refresh')}
              >
                {refreshing.running ? <Spinner size={16} /> : <RefreshCw size={16} strokeWidth={1.5} />}
              </IconButton>
              <IconButton
                size="md"
                onClick={() => void markAllRead(feedId)}
                aria-label={t('list.markAllRead')}
                title={t('list.markAllRead')}
                disabled={unread === 0}
              >
                <CheckCheck size={16} strokeWidth={1.5} />
              </IconButton>
              <IconButton
                size="md"
                onClick={() => void saveSettings({ view: settings.view === 'card' ? 'compact' : 'card' })}
                className="hidden sm:inline-flex"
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
              value={settings.unreadOnly ? 'unread' : 'all'}
              onChange={(value) => void saveSettings({ unreadOnly: value === 'unread' })}
              options={[
                { value: 'all', label: t('list.filter.all') },
                { value: 'unread', label: t('list.filter.unread') },
              ]}
            />
            <span className="font-mono text-xs tabular-nums text-subtle">{filtered.length}</span>
            {isStarred && (
              <span className="ml-auto flex items-center gap-1 font-mono text-xs tabular-nums text-subtle">
                <Star size={14} strokeWidth={1.5} /> {filtered.length}
              </span>
            )}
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
              />
            </div>
          )}
        </header>

        <div ref={listRef} onScroll={onListScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-[780px] lg:max-w-none">
            {feeds.length === 0 && !query ? (
              <Welcome />
            ) : (
              <>
                <ArticleList
                  articles={visible}
                  feeds={feeds}
                  selectedId={selectedId}
                  view={settings.view}
                  onSelect={select}
                  hasFeeds={feeds.length > 0}
                  onAddFeed={() => setAddFeedOpen(true)}
                />
                {limit < filtered.length && (
                  <div className="flex justify-center py-4 pb-20 sm:pb-6">
                    <Button variant="outline" size="sm" onClick={() => setLimit((current) => current + PAGE_SIZE)}>
                      {t('list.loadMore')}
                    </Button>
                  </div>
                )}
              </>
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

      <section className={cn('min-h-0 min-w-0 flex-1 bg-bg', !selected && 'hidden lg:block')}>
        {selected ? (
          <Reader
            article={selected}
            feed={selectedFeed}
            onBack={clearSelection}
            onPrev={prevArticle ? () => select(prevArticle.id) : undefined}
            onNext={nextArticle ? () => select(nextArticle.id) : undefined}
            onShowList={hideList ? () => void saveSettings({ listHidden: false }) : undefined}
            onShowSidebar={
              hideList && settings.sidebarHidden
                ? () => void saveSettings({ sidebarHidden: false })
                : undefined
            }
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
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-subtle">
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
      )}
    </div>
  )
}
