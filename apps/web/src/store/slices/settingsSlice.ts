import { DEFAULT_AI, DEFAULT_SETTINGS, type Settings } from '../../types'
import { getRepository } from '../../lib/repository'
import { normalizeFeedOrder, sortFeeds } from '../../lib/feedOrder'
import { buildBackup, parseBackup } from '../../lib/backup'
import { setLocale, t } from '../../lib/i18n'
import { applyPaneWidths, applyTheme, sortArticles, uniqueById } from '../helpers'
import type { SettingsSlice, StoreSlice } from '../types'

export const createSettingsSlice: StoreSlice<SettingsSlice> = (set, get) => ({
  ready: false,
  settings: DEFAULT_SETTINGS,

  init: async () => {
    const repository = await getRepository()
    await repository.init()
    const snapshot = await repository.loadAll()
    const feeds = uniqueById(snapshot.feeds)
    const folders = uniqueById(snapshot.folders)
    const articles = uniqueById(snapshot.articles)
    const stored = (snapshot.settings ?? {}) as Partial<Settings>
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      ...stored,
      ai: { ...DEFAULT_AI, ...(stored.ai ?? {}) },
      proxy: { ...DEFAULT_SETTINGS.proxy, ...(stored.proxy ?? {}) },
    }
    setLocale(settings.locale)
    applyTheme(settings.theme)
    applyPaneWidths(settings.sidebarWidth, settings.listWidth)
    const needsOrder = feeds.some((feed) => feed.sortIndex == null)
    const orderedFeeds = needsOrder ? normalizeFeedOrder(feeds) : sortFeeds(feeds)
    if (needsOrder) await repository.putFeeds(orderedFeeds)
    set({
      feeds: orderedFeeds,
      folders: folders.sort((a, b) => a.name.localeCompare(b.name)),
      articles: sortArticles(articles),
      settings,
      ready: true,
      online: navigator.onLine,
    })
    const lastFetched = feeds.reduce((latest, feed) => Math.max(latest, feed.lastFetchedAt ?? 0), 0)
    const interval = settings.refreshMinutes * 60_000
    if (feeds.length > 0 && interval > 0 && Date.now() - lastFetched > interval) {
      void get().refreshAll()
    }
  },

  saveSettings: async (patch) => {
    const settings: Settings = { ...get().settings, ...patch }
    if (patch.theme) applyTheme(settings.theme)
    if (patch.locale) setLocale(settings.locale)
    if (patch.sidebarWidth !== undefined || patch.listWidth !== undefined) {
      applyPaneWidths(settings.sidebarWidth, settings.listWidth)
    }
    set({ settings })
    const repository = await getRepository()
    await repository.putSettings(settings)
  },

  exportBackup: (includeKey) => {
    const { settings, folders, feeds } = get()
    return JSON.stringify(buildBackup({ settings, folders, feeds, includeKey }), null, 2)
  },

  importBackup: async (text) => {
    const backup = parseBackup(text)
    const current = get().settings
    const settings: Settings = {
      ...current,
      ...backup.settings,
      ai: {
        ...current.ai,
        ...backup.settings.ai,
        apiKey: backup.settings.ai.apiKey.trim() || current.ai.apiKey,
      },
    }
    setLocale(settings.locale)
    applyTheme(settings.theme)
    applyPaneWidths(settings.sidebarWidth, settings.listWidth)
    const repository = await getRepository()
    await repository.putFolders(backup.folders)
    await repository.putFeeds(backup.feeds)
    await repository.putSettings(settings)

    const foldersById = new Map(get().folders.map((folder) => [folder.id, folder]))
    for (const folder of backup.folders) foldersById.set(folder.id, folder)
    const feedsById = new Map(get().feeds.map((feed) => [feed.id, feed]))
    for (const feed of backup.feeds) feedsById.set(feed.id, feed)
    let feeds = sortFeeds([...feedsById.values()])
    if (feeds.some((feed) => feed.sortIndex == null)) {
      feeds = normalizeFeedOrder(feeds)
      await repository.putFeeds(feeds)
    }

    set({
      settings,
      feeds,
      folders: [...foldersById.values()].sort((a, b) => a.name.localeCompare(b.name)),
    })
    get().toast(t('backup.imported', { feeds: backup.feeds.length, folders: backup.folders.length }), 'success')
    return { feeds: backup.feeds.length, folders: backup.folders.length }
  },

  clearData: async () => {
    await (await getRepository()).clearAll()
    set({ feeds: [], folders: [], articles: [], selectedArticleId: null, query: '' })
    get().toast(t('toast.cleared'), 'success')
  },
})
