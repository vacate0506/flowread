import { generateOpml, hashString, normalizeUrl, parseOpml } from '@flowread/shared'
import type { Article, Feed, Folder } from '../../types'
import { getRepository } from '../../lib/repository'
import * as api from '../../lib/api'
import { moveFeedTo, nextSortIndex, sortFeeds } from '../../lib/feedOrder'
import { proxyForFeed } from '../../lib/proxy'
import { downloadBlob, uid } from '../../lib/utils'
import { t } from '../../lib/i18n'
import {
  feedFromParsed,
  mapItems,
  mergeArticles,
  pruneFeed,
  REFRESH_CONCURRENCY,
  refreshOne,
  runPool,
} from '../helpers'
import type { FeedsSlice, StoreSlice } from '../types'

let importInProgress = false

export const createFeedsSlice: StoreSlice<FeedsSlice> = (set, get) => ({
  feeds: [],
  folders: [],
  refreshing: { running: false, done: 0, total: 0, failed: 0, newArticles: 0 },

  addFeed: async (url, folderId, useProxy) => {
    const { settings } = get()
    const proxy = proxyForFeed(settings, { useProxy: Boolean(useProxy) })
    const result = await api.fetchFeed(url, settings.apiBase, { proxy })
    if (!result.feed) throw new Error(result.error ?? t('add.fail'))
    const parsed = result.feed
    const feed = feedFromParsed(parsed, folderId, result.etag, result.lastModified)
    feed.sortIndex = nextSortIndex(get().feeds)
    if (useProxy) feed.useProxy = true
    const existing = get().feeds.find((candidate) => candidate.id === feed.id || candidate.url === feed.url)
    if (existing) {
      const count = await get().refreshFeed(existing.id)
      return { feed: existing, count }
    }
    const articles = mapItems(feed.id, parsed.items)
    const repository = await getRepository()
    await repository.putFeed(feed)
    await repository.putArticles(articles)
    set((state) => ({
      feeds: sortFeeds([...state.feeds, feed]),
      articles: mergeArticles(state.articles, articles),
    }))
    await pruneFeed(feed.id)
    return { feed, count: articles.length }
  },

  setFeedProxy: async (feedId, useProxy) => {
    await (await getRepository()).updateFeed(feedId, useProxy ? { useProxy: true } : { useProxy: undefined })
    set((state) => ({
      feeds: state.feeds.map((feed) => (feed.id === feedId ? { ...feed, useProxy: useProxy || undefined } : feed)),
    }))
    get().toast(t(useProxy ? 'proxy.feedEnabled' : 'proxy.feedDisabled'), 'success')
  },

  importOpml: async (text, options) => {
    if (importInProgress) throw new Error(t('onboarding.importing'))
    importInProgress = true
    try {
      const document = parseOpml(text)
      const settings = get().settings
      const existingUrls = new Set(get().feeds.map((feed) => feed.url))
      const existingIds = new Set(get().feeds.map((feed) => feed.id))
      const folderByName = new Map(get().folders.map((folder) => [folder.name, folder]))
      const newFolders: Folder[] = []
      const candidates: {
        id: string
        url: string
        title: string
        siteUrl?: string
        folderId?: string
        sortIndex: number
      }[] = []
      let sortIndex = nextSortIndex(get().feeds)

      for (const entry of document.feeds) {
        if (existingUrls.has(entry.xmlUrl)) continue
        const id = hashString(entry.xmlUrl)
        if (existingIds.has(id)) continue
        existingUrls.add(entry.xmlUrl)
        existingIds.add(id)
        const folderName = entry.folder
        let folderId: string | undefined
        if (folderName) {
          let folder = folderByName.get(folderName)
          if (!folder) {
            folder = { id: hashString(`folder:${folderName}`), name: folderName, createdAt: Date.now() }
            folderByName.set(folderName, folder)
            newFolders.push(folder)
          }
          folderId = folder.id
        }
        candidates.push({
          id,
          url: entry.xmlUrl,
          title: entry.title || entry.xmlUrl,
          ...(entry.htmlUrl ? { siteUrl: entry.htmlUrl } : {}),
          ...(folderId ? { folderId } : {}),
          sortIndex,
        })
        sortIndex += 100
      }

      const skipped: { title: string; url: string; error: string }[] = []
      const imported: { feed: Feed; articles: Article[] }[] = []
      const signal = options?.signal
      const total = candidates.length
      let done = 0
      set({ opmlImport: { running: true, done: 0, total } })

      if (options?.allowUnverified) {
        for (const candidate of candidates) {
          if (signal?.aborted) break
          imported.push({
            feed: {
              id: candidate.id,
              url: candidate.url,
              title: candidate.title,
              ...(candidate.siteUrl ? { siteUrl: candidate.siteUrl } : {}),
              format: 'rss',
              ...(candidate.folderId ? { folderId: candidate.folderId } : {}),
              createdAt: Date.now(),
              sortIndex: candidate.sortIndex,
              lastError: t('onboarding.unverifiedError'),
            },
            articles: [],
          })
          done += 1
        }
        set({ opmlImport: { running: true, done, total } })
      } else {
        await runPool(candidates, 4, async (candidate) => {
          if (signal?.aborted) return
          try {
            const proxy = proxyForFeed(settings, { useProxy: false })
            const result = await api.fetchFeed(candidate.url, settings.apiBase, {
              autoDiscover: false,
              ...(proxy ? { proxy } : {}),
              ...(signal ? { signal } : {}),
            })
            if (signal?.aborted) return
            if (!result.feed) throw new Error(result.error ?? t('add.fail'))
            const feed = feedFromParsed(result.feed, candidate.folderId, result.etag, result.lastModified)
            feed.id = candidate.id
            feed.sortIndex = candidate.sortIndex
            feed.title = result.feed.title || candidate.title
            imported.push({ feed, articles: mapItems(feed.id, result.feed.items) })
          } catch (error) {
            if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) return
            skipped.push({
              title: candidate.title,
              url: candidate.url,
              error: error instanceof Error ? error.message : String(error),
            })
          } finally {
            if (!signal?.aborted) {
              done += 1
              set({ opmlImport: { running: true, done, total } })
            }
          }
        })
      }

      if (signal?.aborted) {
        return {
          feeds: 0,
          articles: 0,
          skipped: [],
          aborted: true,
        }
      }

      const usedFolderIds = new Set(imported.map(({ feed }) => feed.folderId).filter(Boolean))
      const folders = newFolders.filter((folder) => usedFolderIds.has(folder.id))
      const repository = await getRepository()
      if (folders.length > 0) await repository.putFolders(folders)
      if (imported.length > 0) {
        await repository.putFeeds(imported.map(({ feed }) => feed))
        await repository.putArticles(imported.flatMap(({ articles }) => articles))
      }

      set((state) => {
        const folderMap = new Map(state.folders.map((folder) => [folder.id, folder]))
        for (const folder of folders) folderMap.set(folder.id, folder)
        const feedMap = new Map(state.feeds.map((feed) => [feed.id, feed]))
        for (const { feed } of imported) feedMap.set(feed.id, feed)
        return {
          folders: [...folderMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
          feeds: sortFeeds([...feedMap.values()]),
          articles: mergeArticles(
            state.articles,
            imported.flatMap(({ articles }) => articles),
          ),
        }
      })

      return {
        feeds: imported.length,
        articles: imported.reduce((sum, item) => sum + item.articles.length, 0),
        skipped,
      }
    } finally {
      importInProgress = false
      set({ opmlImport: { running: false, done: 0, total: 0 } })
    }
  },

  exportOpml: () => {
    const { feeds, folders } = get()
    const folderNames = new Map(folders.map((folder) => [folder.id, folder.name]))
    const xml = generateOpml(
      feeds.map((feed) => ({
        title: feed.title,
        url: feed.url,
        ...(feed.siteUrl ? { siteUrl: feed.siteUrl } : {}),
        ...(feed.folderId && folderNames.has(feed.folderId) ? { folder: folderNames.get(feed.folderId)! } : {}),
      })),
    )
    downloadBlob(xml, `flowread-subscriptions-${new Date().toISOString().slice(0, 10)}.opml`, 'text/x-opml')
    get().toast(t('toast.exported'), 'success')
  },

  loadSampleFeeds: async (options) => {
    const response = await fetch('/sample-subscriptions.opml')
    if (!response.ok) throw new Error('sample not found')
    const text = await response.text()
    return get().importOpml(text, options)
  },

  refreshAll: async () => {
    const { feeds, settings } = get()
    if (feeds.length === 0) return
    if (get().refreshing.running) return
    set({
      refreshing: { running: true, done: 0, total: feeds.length, failed: 0, newArticles: 0 },
    })

    let done = 0
    let failed = 0
    let newArticles = 0
    const feedUpdates: Feed[] = []
    const articleUpdates: Article[] = []
    const removed: string[] = []

    await runPool(feeds, REFRESH_CONCURRENCY, async (feed) => {
      try {
        const outcome = await refreshOne(feed, settings)
        if (outcome) {
          feedUpdates.push(outcome.feed)
          articleUpdates.push(...outcome.articles)
          removed.push(...outcome.removed)
          newArticles += outcome.newCount
        }
      } catch (error) {
        failed += 1
        const message = error instanceof Error ? error.message : String(error)
        const updated: Feed = { ...feed, lastError: message }
        feedUpdates.push(updated)
        await (await getRepository()).putFeed(updated)
      } finally {
        done += 1
        set((state) => ({ refreshing: { ...state.refreshing, done, failed, newArticles } }))
      }
    })

    set((state) => {
      const feedMap = new Map(state.feeds.map((feed) => [feed.id, feed]))
      for (const feed of feedUpdates) feedMap.set(feed.id, feed)
      const removedSet = new Set(removed)
      const kept = state.articles.filter((article) => !removedSet.has(article.id))
      return {
        feeds: sortFeeds([...feedMap.values()]),
        articles: mergeArticles(kept, articleUpdates),
        refreshing: { running: false, done, total: feeds.length, failed, newArticles },
      }
    })

    if (newArticles > 0 && failed > 0) {
      get().toast(
        `${t('toast.refreshed', { n: newArticles })} · ${t('toast.refreshFailed', { n: failed })}`,
        'info',
      )
    } else if (newArticles > 0) {
      get().toast(t('toast.refreshed', { n: newArticles }), 'success')
    } else if (failed > 0) {
      get().toast(t('toast.refreshFailed', { n: failed }), 'error')
    } else {
      get().toast(t('toast.noNew'))
    }
  },

  refreshFeed: async (feedId) => {
    const { feeds, settings } = get()
    const feed = feeds.find((candidate) => candidate.id === feedId)
    if (!feed) return 0
    try {
      const outcome = await refreshOne(feed, settings)
      if (!outcome) return 0
      set((state) => {
        const removedSet = new Set(outcome.removed)
        return {
          feeds: state.feeds.map((candidate) => (candidate.id === feedId ? outcome.feed : candidate)),
          articles: mergeArticles(
            state.articles.filter((article) => !removedSet.has(article.id)),
            outcome.articles,
          ),
        }
      })
      return outcome.newCount
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const updated: Feed = { ...feed, lastError: message }
      await (await getRepository()).putFeed(updated)
      set((state) => ({
        feeds: state.feeds.map((candidate) => (candidate.id === feedId ? updated : candidate)),
      }))
      get().toast(`${t('subs.feed.error', { msg: message })}`, 'error')
      return 0
    }
  },

  removeFeed: async (feedId, options) => {
    const repository = await getRepository()
    await repository.deleteFeed(feedId)
    set((state) => ({
      feeds: state.feeds.filter((feed) => feed.id !== feedId),
      articles: state.articles.filter((article) => article.feedId !== feedId),
    }))
    if (!options?.silent) get().toast(t('toast.feedDeleted'))
  },

  createFolder: async (name) => {
    const folder: Folder = { id: uid(), name: name.trim(), createdAt: Date.now() }
    await (await getRepository()).putFolder(folder)
    set((state) => ({ folders: [...state.folders, folder].sort((a, b) => a.name.localeCompare(b.name)) }))
    get().toast(t('toast.folderCreated'), 'success')
    return folder
  },

  renameFolder: async (folderId, name) => {
    const trimmed = name.trim()
    if (!trimmed) return
    await (await getRepository()).updateFolder(folderId, { name: trimmed })
    set((state) => ({
      folders: state.folders
        .map((folder) => (folder.id === folderId ? { ...folder, name: trimmed } : folder))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }))
  },

  deleteFolder: async (folderId) => {
    const affected = get().feeds.filter((feed) => feed.folderId === folderId)
    const repository = await getRepository()
    await repository.deleteFolder(folderId)
    for (const feed of affected) await repository.updateFeed(feed.id, { folderId: undefined })
    set((state) => ({
      folders: state.folders.filter((folder) => folder.id !== folderId),
      feeds: state.feeds.map((feed) => (feed.folderId === folderId ? { ...feed, folderId: undefined } : feed)),
    }))
    get().toast(t('toast.folderDeleted'))
  },

  moveFeed: async (feedId, folderId) => {
    await (await getRepository()).updateFeed(feedId, { folderId })
    set((state) => ({
      feeds: state.feeds.map((feed) => (feed.id === feedId ? { ...feed, folderId } : feed)),
    }))
  },

  editFeed: async (feedId, patch) => {
    const state = get()
    const feed = state.feeds.find((candidate) => candidate.id === feedId)
    if (!feed) throw new Error(t('edit.notFound'))

    const target = normalizeUrl((patch.url ?? feed.url).trim())
    if (!target) throw new Error(t('edit.invalidUrl'))
    if (target !== feed.url && state.feeds.some((other) => other.id !== feedId && other.url === target)) {
      throw new Error(t('edit.duplicate'))
    }

    const useProxy = patch.useProxy ?? feed.useProxy
    const folderId = patch.folderId === undefined ? feed.folderId : patch.folderId ?? undefined
    let updated: Feed
    let newArticles: Article[] = []

    if (target !== feed.url) {
      const proxy = proxyForFeed(state.settings, { useProxy })
      const result = await api.fetchFeed(target, state.settings.apiBase, {
        ...(proxy ? { proxy } : {}),
      })
      if (!result.feed) throw new Error(result.error ?? t('edit.fetchFailed'))
      const parsed = result.feed
      if (parsed.url !== target && state.feeds.some((other) => other.id !== feedId && other.url === parsed.url)) {
        throw new Error(t('edit.duplicate'))
      }
      const title = patch.title?.trim() || parsed.title || feed.title
      updated = {
        ...feed,
        url: parsed.url,
        title,
        titleLocked: Boolean(patch.title?.trim()) && patch.title!.trim() !== (parsed.title ?? ''),
        siteUrl: parsed.siteUrl ?? feed.siteUrl,
        iconUrl: parsed.iconUrl ?? feed.iconUrl,
        description: parsed.description ?? feed.description,
        format: parsed.format,
        folderId,
        useProxy: useProxy || undefined,
        etag: result.etag,
        lastModified: result.lastModified,
        lastFetchedAt: Date.now(),
        lastError: undefined,
      }
      newArticles = mapItems(feed.id, parsed.items)
    } else {
      const title = patch.title?.trim() || feed.title
      updated = {
        ...feed,
        title,
        titleLocked: title !== feed.title ? true : feed.titleLocked,
        folderId,
        useProxy: useProxy || undefined,
      }
    }

    const repository = await getRepository()
    await repository.updateFeed(feedId, updated)
    if (newArticles.length > 0) await repository.putArticles(newArticles)
    set((current) => ({
      feeds: current.feeds.map((candidate) => (candidate.id === feedId ? updated : candidate)),
      articles: mergeArticles(current.articles, newArticles),
    }))
    get().toast(t('edit.saved'), 'success')
  },

  dropFeed: async (feedId, target) => {
    const previous = new Map(get().feeds.map((feed) => [feed.id, feed]))
    const next = moveFeedTo(get().feeds, feedId, target)
    const changed = next.filter((feed) => {
      const old = previous.get(feed.id)
      return !old || old.sortIndex !== feed.sortIndex || old.folderId !== feed.folderId
    })
    await (await getRepository()).putFeeds(changed)
    set({ feeds: next })
  },
})
