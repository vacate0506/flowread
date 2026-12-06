import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  Download,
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
  X,
} from 'lucide-react'
import type { Feed } from '../types'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { useCapabilities } from '../platform'
import { articleCountByFeed, unreadByFeed } from '../lib/selectors'
import { normalizeProxyUrl } from '../lib/proxy'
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
import { useOpmlImport } from './OpmlImportButton'
import { SubscriptionCard } from '../features/subscriptions/SubscriptionCard'
import { BulkActionBar } from '../features/subscriptions/BulkActionBar'
import { EditFeedModal } from '../features/subscriptions/EditFeedModal'

export function SubscriptionsPage() {
  const t = useT()
  const capabilities = useCapabilities()
  const settings = useAppStore((state) => state.settings)
  const locale = settings.locale
  const sidebarHidden = settings.sidebarHidden
  const feeds = useAppStore((state) => state.feeds)
  const folders = useAppStore((state) => state.folders)
  const articles = useAppStore((state) => state.articles)
  const refreshing = useAppStore((state) => state.refreshing)
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const setAddFeedOpen = useAppStore((state) => state.setAddFeedOpen)
  const refreshAll = useAppStore((state) => state.refreshAll)
  const refreshFeed = useAppStore((state) => state.refreshFeed)
  const setFeedProxy = useAppStore((state) => state.setFeedProxy)
  const editFeed = useAppStore((state) => state.editFeed)
  const removeFeed = useAppStore((state) => state.removeFeed)
  const moveFeed = useAppStore((state) => state.moveFeed)
  const createFolder = useAppStore((state) => state.createFolder)
  const renameFolder = useAppStore((state) => state.renameFolder)
  const deleteFolder = useAppStore((state) => state.deleteFolder)
  const exportOpml = useAppStore((state) => state.exportOpml)
  const toast = useAppStore((state) => state.toast)

  const opml = useOpmlImport()

  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [creating, setCreating] = useState(false)
  const [newFolder, setNewFolder] = useState('')
  const [folderError, setFolderError] = useState<string | null>(null)
  const [editingFolder, setEditingFolder] = useState<{ id: string; name: string } | null>(null)
  const [renameError, setRenameError] = useState<string | null>(null)
  const [editingFeed, setEditingFeed] = useState<Feed | null>(null)
  const [refreshingFeed, setRefreshingFeed] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ feedId: string; x: number; y: number } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [headerMenuAnchor, setHeaderMenuAnchor] = useState<DOMRect | null>(null)
  const [confirm, setConfirm] = useState<{
    title: string
    message: string
    confirmLabel: string
    onConfirm: () => void | Promise<void>
  } | null>(null)

  const closeEditFeed = useCallback(() => setEditingFeed(null), [])

  const unread = useMemo(() => unreadByFeed(articles), [articles])
  const counts = useMemo(() => articleCountByFeed(articles), [articles])

  const trimmedQuery = query.trim()

  const filtered = useMemo(() => {
    const search = trimmedQuery.toLowerCase()
    if (!search) return feeds
    return feeds.filter(
      (feed) => feed.title.toLowerCase().includes(search) || feed.url.toLowerCase().includes(search),
    )
  }, [feeds, trimmedQuery])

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

  const canPerFeedProxy =
    settings.proxy.enabled &&
    settings.proxy.mode === 'selected' &&
    Boolean(normalizeProxyUrl(settings.proxy.url))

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

  const starredWarningFor = (feedIds: Set<string>): string => {
    const starredCount = articles.filter((article) => article.starred && feedIds.has(article.feedId)).length
    return starredCount > 0 ? t('subs.feed.deleteStarredWarning', { n: starredCount }) : ''
  }

  const requestBulkDelete = (): void => {
    const ids = [...selected]
    if (ids.length === 0) return
    const warning = starredWarningFor(new Set(ids))
    setConfirm({
      title: t('subs.bulk.unsubscribe'),
      message: `${t('subs.bulk.deleteConfirm', { n: ids.length })}${warning}`,
      confirmLabel: t('subs.bulk.unsubscribe'),
      onConfirm: () => bulkDelete(ids),
    })
  }

  const submitFolder = async (): Promise<void> => {
    const name = newFolder.trim()
    if (!name) return
    if (folders.some((folder) => folder.name.trim().toLowerCase() === name.toLowerCase())) {
      const msg = t('subs.folder.duplicate')
      setFolderError(msg)
      toast(msg, 'error')
      return
    }
    await createFolder(name)
    setNewFolder('')
    setFolderError(null)
    setCreating(false)
  }

  const submitRenameFolder = async (): Promise<void> => {
    if (!editingFolder) return
    const name = editingFolder.name.trim()
    if (!name) return
    if (
      folders.some(
        (folder) => folder.id !== editingFolder.id && folder.name.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      const msg = t('subs.folder.duplicate')
      setRenameError(msg)
      toast(msg, 'error')
      return
    }
    await renameFolder(editingFolder.id, name)
    setRenameError(null)
    setEditingFolder(null)
  }

  const onRefresh = async (feed: Feed): Promise<void> => {
    setRefreshingFeed(feed.id)
    try {
      await refreshFeed(feed.id)
    } finally {
      setRefreshingFeed(null)
    }
  }

  const onEnableProxy = async (feed: Feed): Promise<void> => {
    await setFeedProxy(feed.id, true)
    await onRefresh(feed)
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
      showProxyAction={canPerFeedProxy}
      onToggleSelect={toggleSelected}
      onRefresh={(candidate) => void onRefresh(candidate)}
      onMove={(id, folderId) => void moveFeed(id, folderId)}
      onEdit={(candidate) => setEditingFeed(candidate)}
      onEnableProxy={(candidate) => void onEnableProxy(candidate)}
      onRequestDelete={(candidate) => {
        const warning = starredWarningFor(new Set([candidate.id]))
        setConfirm({
          title: t('subs.feed.delete'),
          message: `${t('subs.feed.deleteConfirm', { name: candidate.title })}${warning}`,
          confirmLabel: t('subs.feed.delete'),
          onConfirm: () => removeFeed(candidate.id),
        })
      }}
      onOpenMenu={(feedId, anchor) => {
        setMenu({ feedId, x: anchor.right - 220, y: anchor.bottom + 4 })
        setMenuOpen(true)
      }}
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
          disabled: opml.busy,
          onSelect: opml.trigger,
        },
        {
          id: 'export',
          label: t('subs.export'),
          icon: <Download size={16} strokeWidth={1.5} />,
          disabled: feeds.length === 0,
          onSelect: exportOpml,
        },
      ],
    },
  ]

  const isEmptyWorkspace = feeds.length === 0 && folders.length === 0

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
              <Button
                variant="outline"
                size="sm"
                loading={opml.busy}
                leftIcon={<FolderInput size={16} strokeWidth={1.5} />}
                onClick={opml.trigger}
              >
                {opml.busy ? opml.progressLabel : t('subs.import')}
              </Button>
              {opml.busy && (
                <Button variant="ghost" size="sm" onClick={opml.cancel}>
                  {t('common.cancel')}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={exportOpml}
                disabled={feeds.length === 0}
                leftIcon={<Download size={16} strokeWidth={1.5} />}
              >
                {t('subs.export')}
              </Button>
              <Button variant="primary" size="sm" onClick={() => setAddFeedOpen(true)}>
                {t('subs.add')}
              </Button>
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
          </div>

          {opml.busy && (
            <div role="status" className="mt-2 flex items-center gap-2 text-xs text-muted sm:hidden">
              <Spinner size={12} className="text-accent" />
              <span className="min-w-0 flex-1 truncate">{opml.progressLabel}</span>
              <Button variant="ghost" size="sm" onClick={opml.cancel} className="shrink-0 px-2 text-xs">
                {t('common.cancel')}
              </Button>
            </div>
          )}

          <p className="mt-1 hidden text-xs text-subtle sm:block">{t('subs.subtitle')}</p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="mx-auto w-full max-w-[900px] px-4 py-6 pb-28 lg:px-6 lg:pb-12">
          {isEmptyWorkspace ? (
            <EmptyState
              icon={<Rss size={18} strokeWidth={1.5} />}
              title={t('subs.empty.title')}
              description={t('subs.empty.desc')}
              action={
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={opml.busy}
                    leftIcon={<FolderInput size={16} strokeWidth={1.5} />}
                    onClick={opml.trigger}
                  >
                    {opml.busy ? opml.progressLabel : t('subs.import')}
                  </Button>
                  {opml.busy && (
                    <Button variant="ghost" size="sm" onClick={opml.cancel}>
                      {t('common.cancel')}
                    </Button>
                  )}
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
                  aria-label={t('subs.search')}
                  className="min-w-[200px] flex-1"
                />
                {creating ? (
                  <div className="flex flex-col items-start gap-1">
                    <div className="flex items-center gap-1">
                      <Input
                        autoFocus
                        size="sm"
                        value={newFolder}
                        error={Boolean(folderError)}
                        aria-describedby={folderError ? 'new-folder-error' : undefined}
                        onChange={(event) => {
                          setNewFolder(event.target.value)
                          if (folderError) setFolderError(null)
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') void submitFolder()
                          if (event.key === 'Escape') {
                            setCreating(false)
                            setNewFolder('')
                            setFolderError(null)
                          }
                        }}
                        placeholder={t('subs.folder.name')}
                        aria-label={t('subs.folder.name')}
                        className="w-[160px]"
                      />
                      <IconButton
                        size="sm"
                        tone="accent"
                        disabled={!newFolder.trim()}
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
                          setFolderError(null)
                        }}
                        aria-label={t('common.cancel')}
                      >
                        <X size={16} strokeWidth={1.5} />
                      </IconButton>
                    </div>
                    {folderError && (
                      <p id="new-folder-error" role="alert" className="text-xs text-danger">
                        {folderError}
                      </p>
                    )}
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFolderError(null)
                      setCreating(true)
                    }}
                    leftIcon={<FolderPlus size={16} strokeWidth={1.5} />}
                  >
                    {t('subs.folder.new')}
                  </Button>
                )}
              </div>

              {feeds.length > 0 && (
                <div className="mt-4 flex items-center gap-2 rounded-md border border-line bg-surface px-4 py-1.5">
                  <Checkbox
                    id="select-all-feeds"
                    checked={allSelected}
                    indeterminate={someSelected && !allSelected}
                    onChange={toggleAll}
                    disabled={filtered.length === 0}
                    label={<span className="text-xs font-medium text-muted">{t('subs.selectAll')}</span>}
                  />
                  <span className="ml-auto font-mono text-xs tabular-nums text-subtle">{filtered.length}</span>
                </div>
              )}

              {folders.map((folder) => {
                const list = grouped.map.get(folder.id) ?? []
                if (list.length === 0 && trimmedQuery) return null
                return (
                  <section key={folder.id} className="mt-6">
                    <div className="mb-2 flex items-center gap-2">
                      {editingFolder?.id === folder.id ? (
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center gap-1">
                            <Input
                              autoFocus
                              size="sm"
                              value={editingFolder.name}
                              error={Boolean(renameError)}
                              aria-describedby={renameError ? 'rename-folder-error' : undefined}
                              onChange={(event) => {
                                setEditingFolder({ id: folder.id, name: event.target.value })
                                if (renameError) setRenameError(null)
                              }}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') void submitRenameFolder()
                                if (event.key === 'Escape') {
                                  setEditingFolder(null)
                                  setRenameError(null)
                                }
                              }}
                              aria-label={t('subs.folder.name')}
                              className="w-[168px]"
                            />
                            <IconButton
                              size="sm"
                              tone="accent"
                              disabled={!editingFolder.name.trim()}
                              onClick={() => void submitRenameFolder()}
                              aria-label={t('common.save')}
                            >
                              <Check size={16} strokeWidth={1.5} />
                            </IconButton>
                            <IconButton
                              size="sm"
                              onClick={() => {
                                setEditingFolder(null)
                                setRenameError(null)
                              }}
                              aria-label={t('common.cancel')}
                            >
                              <X size={15} strokeWidth={1.5} />
                            </IconButton>
                          </div>
                          {renameError && (
                            <p id="rename-folder-error" role="alert" className="text-xs text-danger">
                              {renameError}
                            </p>
                          )}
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
                              onClick={() => {
                                setRenameError(null)
                                setEditingFolder({ id: folder.id, name: folder.name })
                              }}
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
                    {list.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-line bg-surface/50 px-4 py-3 text-xs text-subtle">
                        {t('subs.folder.empty')}
                      </p>
                    ) : (
                      <div className="space-y-2">{list.map(renderFeed)}</div>
                    )}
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

              {filtered.length === 0 && trimmedQuery && (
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

      {editingFeed && (
        <EditFeedModal
          feed={editingFeed}
          folders={folders}
          settings={settings}
          open
          onClose={closeEditFeed}
          onSave={(patch) => editFeed(editingFeed.id, patch)}
        />
      )}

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

      {opml.dialogs}
    </div>
  )
}
