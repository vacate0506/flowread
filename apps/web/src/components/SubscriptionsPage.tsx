import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  FolderInput,
  FolderPlus,
  Menu,
  MoreHorizontal,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Rss,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { Feed } from '../types'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { useCapabilities } from '../platform'
import { articleCountByFeed, unreadByFeed } from '../lib/selectors'
import {
  Button,
  Checkbox,
  ContextMenu,
  EmptyState,
  IconButton,
  Input,
  SearchInput,
  Spinner,
  type ContextMenuSection,
} from '../design-system'
import { FeedContextMenu } from './FeedContextMenu'
import { ConfirmDialog } from './ConfirmDialog'
import { OpmlImportButton } from './OpmlImportButton'
import { SubscriptionCard } from '../features/subscriptions/SubscriptionCard'
import { BulkActionBar } from '../features/subscriptions/BulkActionBar'

export function SubscriptionsPage() {
  const t = useT()
  const capabilities = useCapabilities()
  const locale = useAppStore((state) => state.settings.locale)
  const feeds = useAppStore((state) => state.feeds)
  const folders = useAppStore((state) => state.folders)
  const articles = useAppStore((state) => state.articles)
  const refreshing = useAppStore((state) => state.refreshing)
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen)
  const sidebarHidden = useAppStore((state) => state.settings.sidebarHidden)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const setAddFeedOpen = useAppStore((state) => state.setAddFeedOpen)
  const refreshAll = useAppStore((state) => state.refreshAll)
  const refreshFeed = useAppStore((state) => state.refreshFeed)
  const removeFeed = useAppStore((state) => state.removeFeed)
  const moveFeed = useAppStore((state) => state.moveFeed)
  const createFolder = useAppStore((state) => state.createFolder)
  const renameFolder = useAppStore((state) => state.renameFolder)
  const deleteFolder = useAppStore((state) => state.deleteFolder)
  const exportOpml = useAppStore((state) => state.exportOpml)
  const toast = useAppStore((state) => state.toast)

  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [creating, setCreating] = useState(false)
  const [newFolder, setNewFolder] = useState('')
  const [editingFolder, setEditingFolder] = useState<{ id: string; name: string } | null>(null)
  const [refreshingFeed, setRefreshingFeed] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ feedId: string; x: number; y: number } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [headerMenuAnchor, setHeaderMenuAnchor] = useState<DOMRect | null>(null)
  const mobileOpmlWrapRef = useRef<HTMLDivElement>(null)
  const [confirm, setConfirm] = useState<{
    title: string
    message: string
    confirmLabel: string
    onConfirm: () => void | Promise<void>
  } | null>(null)

  const unread = useMemo(() => unreadByFeed(articles), [articles])
  const counts = useMemo(() => articleCountByFeed(articles), [articles])

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return feeds
    return feeds.filter(
      (feed) => feed.title.toLowerCase().includes(search) || feed.url.toLowerCase().includes(search),
    )
  }, [feeds, query])

  const grouped = useMemo(() => {
    const map = new Map<string, Feed[]>()
    const ungrouped: Feed[] = []
    for (const feed of filtered) {
      if (feed.folderId && folders.some((folder) => folder.id === feed.folderId)) {
        const list = map.get(feed.folderId) ?? []
        list.push(feed)
        map.set(feed.folderId, list)
      } else {
        ungrouped.push(feed)
      }
    }
    for (const list of map.values()) list.sort((a, b) => a.title.localeCompare(b.title))
    ungrouped.sort((a, b) => a.title.localeCompare(b.title))
    return { map, ungrouped }
  }, [filtered, folders])

  const allSelected = filtered.length > 0 && filtered.every((feed) => selected.has(feed.id))
  const someSelected = filtered.some((feed) => selected.has(feed.id))

  useEffect(() => {
    setSelected((current) => {
      const ids = new Set(feeds.map((feed) => feed.id))
      const next = new Set([...current].filter((id) => ids.has(id)))
      return next.size === current.size ? current : next
    })
  }, [feeds])

  const toggleSelected = (feedId: string): void => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(feedId)) next.delete(feedId)
      else next.add(feedId)
      return next
    })
  }

  const toggleAll = (): void => {
    setSelected((current) => {
      const next = new Set(current)
      if (allSelected) filtered.forEach((feed) => next.delete(feed.id))
      else filtered.forEach((feed) => next.add(feed.id))
      return next
    })
  }

  const bulkMove = async (folderId?: string): Promise<void> => {
    const ids = [...selected]
    if (ids.length === 0) return
    await Promise.all(ids.map((id) => moveFeed(id, folderId)))
    setSelected(new Set())
    toast(t('subs.bulk.moved', { n: ids.length }), 'success')
  }

  const bulkDelete = async (ids: string[]): Promise<void> => {
    await Promise.all(ids.map((id) => removeFeed(id, { silent: true })))
    setSelected(new Set())
    toast(t('subs.bulk.removed', { n: ids.length }), 'success')
  }

  const requestBulkDelete = (): void => {
    const ids = [...selected]
    if (ids.length === 0) return
    setConfirm({
      title: t('subs.bulk.unsubscribe'),
      message: t('subs.bulk.deleteConfirm', { n: ids.length }),
      confirmLabel: t('subs.bulk.unsubscribe'),
      onConfirm: () => bulkDelete(ids),
    })
  }

  const submitFolder = async (): Promise<void> => {
    const name = newFolder.trim()
    if (!name) return
    await createFolder(name)
    setNewFolder('')
    setCreating(false)
  }

  const onRefresh = async (feed: Feed): Promise<void> => {
    setRefreshingFeed(feed.id)
    try {
      await refreshFeed(feed.id)
    } finally {
      setRefreshingFeed(null)
    }
  }

  const renderFeed = (feed: Feed) => (
    <SubscriptionCard
      key={feed.id}
      feed={feed}
      folders={folders}
      locale={locale}
      articleCount={counts.get(feed.id) ?? 0}
      unreadCount={unread.get(feed.id) ?? 0}
      selected={selected.has(feed.id)}
      refreshing={refreshingFeed === feed.id}
      onToggleSelect={toggleSelected}
      onRefresh={(candidate) => void onRefresh(candidate)}
      onMove={(id, folderId) => void moveFeed(id, folderId)}
      onRequestDelete={(candidate) =>
        setConfirm({
          title: t('subs.feed.delete'),
          message: t('subs.feed.deleteConfirm', { name: candidate.title }),
          confirmLabel: t('subs.feed.delete'),
          onConfirm: () => removeFeed(candidate.id),
        })
      }
      onContextMenu={(feedId, x, y) => {
        setMenu({ feedId, x, y })
        setMenuOpen(true)
      }}
    />
  )

  const mobileHeaderMenuSections: ContextMenuSection[] = [
    {
      items: [
        {
          id: 'add',
          label: t('subs.add'),
          icon: <Plus size={16} strokeWidth={1.5} />,
          onSelect: () => setAddFeedOpen(true),
        },
        {
          id: 'import',
          label: t('subs.import'),
          icon: <FolderInput size={16} strokeWidth={1.5} />,
          onSelect: () => {
            mobileOpmlWrapRef.current?.querySelector<HTMLInputElement>('input[type="file"]')?.click()
          },
        },
        {
          id: 'export',
          label: t('subs.export'),
          icon: <Upload size={16} strokeWidth={1.5} />,
          disabled: feeds.length === 0,
          onSelect: exportOpml,
        },
      ],
    },
  ]

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden bg-bg">
      <header className="app-safe-top z-[var(--z-header)] shrink-0 border-b border-line bg-bg">
        <div className="mx-auto w-full max-w-[900px] px-4 py-3 lg:px-6">
          <div className="flex min-h-[var(--control-height-md)] items-center gap-2">
            {capabilities.collapsiblePanes && sidebarHidden && (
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
            <h1 className="shrink-0 whitespace-nowrap text-md font-medium text-fg">
              {t('subs.title')}
            </h1>
            <span className="shrink-0 font-mono text-xs tabular-nums text-subtle">{feeds.length}</span>

            {/* Desktop & tablet inline actions */}
            <div className="ml-auto hidden items-center gap-2 sm:flex">
              <OpmlImportButton size="sm" />
              <Button variant="primary" size="sm" onClick={() => setAddFeedOpen(true)}>
                {t('subs.add')}
              </Button>
              <IconButton
                size="md"
                onClick={exportOpml}
                disabled={feeds.length === 0}
                title={t('subs.export')}
                aria-label={t('subs.export')}
              >
                <Upload size={16} strokeWidth={1.5} />
              </IconButton>
              <IconButton
                size="md"
                onClick={() => void refreshAll()}
                disabled={refreshing.running || feeds.length === 0}
                title={t('subs.refresh')}
                aria-label={t('subs.refresh')}
              >
                {refreshing.running ? <Spinner size={14} /> : <RefreshCw size={16} strokeWidth={1.5} />}
              </IconButton>
            </div>

            {/* Compact mobile top bar: never crowds title or overflows */}
            <div className="ml-auto flex items-center gap-1 sm:hidden">
              <IconButton
                size="md"
                onClick={() => void refreshAll()}
                disabled={refreshing.running || feeds.length === 0}
                title={t('subs.refresh')}
                aria-label={t('subs.refresh')}
              >
                {refreshing.running ? <Spinner size={16} /> : <RefreshCw size={18} strokeWidth={1.5} />}
              </IconButton>
              <IconButton
                size="md"
                onClick={(event) => setHeaderMenuAnchor(event.currentTarget.getBoundingClientRect())}
                aria-label={t('reader.more')}
                aria-expanded={Boolean(headerMenuAnchor)}
              >
                <MoreHorizontal size={18} strokeWidth={1.5} />
              </IconButton>
            </div>
            {/* Hidden OPML importer instance triggered from mobile overflow menu */}
            <div ref={mobileOpmlWrapRef} className="hidden" aria-hidden="true">
              <OpmlImportButton size="sm" />
            </div>
          </div>
          <p className="mt-1 hidden text-xs text-subtle sm:block">{t('subs.subtitle')}</p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="mx-auto w-full max-w-[900px] px-4 py-6 pb-28 lg:px-6 lg:pb-12">
          {feeds.length === 0 ? (
            <EmptyState
              icon={<Rss size={18} strokeWidth={1.5} />}
              title={t('subs.empty.title')}
              description={t('subs.empty.desc')}
              action={
                <>
                  <OpmlImportButton variant="primary" size="sm" />
                  <Button variant="outline" size="sm" onClick={() => setAddFeedOpen(true)}>
                    {t('subs.add')}
                  </Button>
                </>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <SearchInput
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onClear={() => setQuery('')}
                  clearLabel={t('list.clearSearch')}
                  placeholder={t('subs.search')}
                  className="min-w-[200px] flex-1"
                />
                {creating ? (
                  <div className="flex items-center gap-1">
                    <Input
                      autoFocus
                      size="sm"
                      value={newFolder}
                      onChange={(event) => setNewFolder(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void submitFolder()
                        if (event.key === 'Escape') {
                          setCreating(false)
                          setNewFolder('')
                        }
                      }}
                      placeholder={t('subs.folder.name')}
                      className="w-[160px]"
                    />
                    <IconButton
                      size="sm"
                      tone="accent"
                      onClick={() => void submitFolder()}
                      aria-label={t('common.confirm')}
                    >
                      <Check size={16} strokeWidth={1.5} />
                    </IconButton>
                    <IconButton
                      size="sm"
                      onClick={() => {
                        setCreating(false)
                        setNewFolder('')
                      }}
                      aria-label={t('common.cancel')}
                    >
                      <X size={16} strokeWidth={1.5} />
                    </IconButton>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCreating(true)}
                    leftIcon={<FolderPlus size={16} strokeWidth={1.5} />}
                  >
                    {t('subs.folder.new')}
                  </Button>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-md border border-line bg-surface px-4 py-2">
                <Checkbox
                  id="select-all-feeds"
                  checked={allSelected}
                  indeterminate={someSelected && !allSelected}
                  onChange={toggleAll}
                  disabled={filtered.length === 0}
                  aria-label={t('subs.selectAll')}
                />
                <label htmlFor="select-all-feeds" className="cursor-pointer text-xs font-medium text-muted">
                  {t('subs.selectAll')}
                </label>
                <span className="ml-auto font-mono text-xs tabular-nums text-subtle">{filtered.length}</span>
              </div>

              {folders.map((folder) => {
                const list = grouped.map.get(folder.id) ?? []
                if (list.length === 0) return null
                return (
                  <section key={folder.id} className="mt-6">
                    <div className="mb-2 flex items-center gap-2">
                      {editingFolder?.id === folder.id ? (
                        <div className="flex items-center gap-1">
                          <Input
                            autoFocus
                            size="sm"
                            value={editingFolder.name}
                            onChange={(event) => setEditingFolder({ id: folder.id, name: event.target.value })}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                void renameFolder(folder.id, editingFolder.name)
                                setEditingFolder(null)
                              }
                              if (event.key === 'Escape') setEditingFolder(null)
                            }}
                            className="w-[168px]"
                          />
                          <IconButton
                            size="sm"
                            tone="accent"
                            onClick={() => {
                              void renameFolder(folder.id, editingFolder.name)
                              setEditingFolder(null)
                            }}
                            aria-label={t('common.save')}
                          >
                            <Check size={16} strokeWidth={1.5} />
                          </IconButton>
                        </div>
                      ) : (
                        <>
                          <h2 className="text-xs font-medium text-muted">
                            {folder.name}
                          </h2>
                          <span className="text-xs tabular-nums text-subtle">
                            {t('subs.folderCount', { n: list.length })}
                          </span>
                          <div className="ml-auto flex items-center gap-1">
                            <IconButton
                              size="sm"
                              onClick={() => setEditingFolder({ id: folder.id, name: folder.name })}
                              title={t('subs.folder.rename')}
                              aria-label={t('subs.folder.rename')}
                            >
                              <Pencil size={14} strokeWidth={1.5} />
                            </IconButton>
                            <IconButton
                              size="sm"
                              tone="danger"
                              onClick={() => {
                                setConfirm({
                                  title: t('subs.folder.delete'),
                                  message: t('subs.folder.deleteConfirm', { name: folder.name }),
                                  confirmLabel: t('common.delete'),
                                  onConfirm: () => deleteFolder(folder.id),
                                })
                              }}
                              title={t('subs.folder.delete')}
                              aria-label={t('subs.folder.delete')}
                            >
                              <Trash2 size={14} strokeWidth={1.5} />
                            </IconButton>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="space-y-2">{list.map(renderFeed)}</div>
                  </section>
                )
              })}

              {grouped.ungrouped.length > 0 && (
                <section className="mt-6">
                  <div className="mb-2 flex items-center gap-2">
                    <h2 className="text-xs font-medium text-muted">
                      {t('subs.folder.default')}
                    </h2>
                    <span className="text-xs tabular-nums text-subtle">
                      {t('subs.folderCount', { n: grouped.ungrouped.length })}
                    </span>
                  </div>
                  <div className="space-y-2">{grouped.ungrouped.map(renderFeed)}</div>
                </section>
              )}

              {filtered.length === 0 && (
                <p className="py-12 text-center text-sm text-subtle">{t('list.noResult.title')}</p>
              )}
            </>
          )}
        </div>
      </div>

      <BulkActionBar
        selectedCount={selected.size}
        folders={folders}
        onClear={() => setSelected(new Set())}
        onMove={(folderId) => void bulkMove(folderId)}
        onRequestDelete={requestBulkDelete}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        confirmLabel={confirm?.confirmLabel}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          const action = confirm
          setConfirm(null)
          if (action) void action.onConfirm()
        }}
      />

      {menu && (
        <FeedContextMenu
          feedId={menu.feedId}
          x={menu.x}
          y={menu.y}
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
        />
      )}

      {headerMenuAnchor && (
        <ContextMenu
          open
          x={headerMenuAnchor.right - 220}
          y={headerMenuAnchor.bottom + 4}
          sections={mobileHeaderMenuSections}
          onClose={() => setHeaderMenuAnchor(null)}
        />
      )}
    </div>
  )
}
