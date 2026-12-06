import { hashString, type AiConfig, type ParsedFeed } from '@flowread/shared'
import {
  LIST_WIDTH_BOUNDS,
  SIDEBAR_WIDTH_BOUNDS,
  type Article,
  type Feed,
  type Settings,
  type ThemeMode,
} from '../types'
import { getRepository } from '../lib/repository'
import * as api from '../lib/api'
import { proxyForFeed } from '../lib/proxy'
import { t } from '../lib/i18n'
import { getPlatform } from '../platform'

export const MAX_ARTICLES_PER_FEED = 400
export const REFRESH_CONCURRENCY = 4
export const TRANSLATE_BATCH_BLOCKS = 8
export const TRANSLATE_BATCH_CHARS = 1600

export function articleTime(article: Article): number {
  return article.publishedAt ?? article.savedAt
}

export function sortArticles(articles: Article[]): Article[] {
  return [...articles].sort((a, b) => articleTime(b) - articleTime(a))
}

export function mergeArticles(existing: Article[], incoming: Article[]): Article[] {
  if (incoming.length === 0) return existing
  const map = new Map(existing.map((article) => [article.id, article]))
  for (const article of incoming) map.set(article.id, article)
  return sortArticles([...map.values()])
}

export function normalizeLink(link: string): string {
  return link.trim().replace(/#.*$/, '').replace(/\/+$/, '')
}

export function makeArticleId(feedId: string, guid: string): string {
  return `${hashString(`${feedId}|${guid}`)}${hashString(`${guid}|${feedId}|flowread`)}`
}

export function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const map = new Map<string, T>()
  for (const item of items) map.set(item.id, item)
  return [...map.values()]
}

export function mapItems(feedId: string, items: ParsedFeed['items']): Article[] {
  const now = Date.now()
  return items.map((item) => {
    const guid = item.guid || item.link || item.title
    return {
      id: makeArticleId(feedId, guid),
      feedId,
      guid,
      title: item.title,
      link: item.link,
      summary: item.summary,
      contentHtml: item.contentHtml,
      ...(item.author ? { author: item.author } : {}),
      ...(item.publishedAt ? { publishedAt: item.publishedAt } : {}),
      ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
      categories: item.categories,
      ...(item.audioUrl ? { audioUrl: item.audioUrl } : {}),
      read: false,
      starred: false,
      savedAt: now,
      fetchedAt: now,
    } satisfies Article
  })
}

export function feedFromParsed(
  feed: ParsedFeed,
  folderId: string | undefined,
  etag?: string,
  lastModified?: string,
): Feed {
  return {
    id: hashString(feed.url),
    url: feed.url,
    title: feed.title,
    ...(feed.siteUrl ? { siteUrl: feed.siteUrl } : {}),
    ...(feed.iconUrl ? { iconUrl: feed.iconUrl } : {}),
    ...(feed.description ? { description: feed.description } : {}),
    format: feed.format,
    ...(folderId ? { folderId } : {}),
    createdAt: Date.now(),
    lastFetchedAt: Date.now(),
    ...(etag ? { etag } : {}),
    ...(lastModified ? { lastModified } : {}),
  }
}

export async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
  let cursor = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = cursor++
      if (index >= items.length) return
      const item = items[index]
      if (item === undefined) return
      await worker(item)
    }
  })
  await Promise.all(runners)
}

export function applyTheme(mode: ThemeMode): void {
  const dark =
    mode === 'dark' ||
    (mode === 'system' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  const resolved = dark ? 'dark' : 'light'
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved
    document.documentElement.style.colorScheme = resolved
  }
  void getPlatform().syncSystemTheme(resolved)
  try {
    localStorage.setItem('flowread.theme', mode)
  } catch {
    /* ignore */
  }
}

export function clampPaneWidth(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.round(Math.min(max, Math.max(min, value)))
}

export function applyPaneWidths(sidebarWidth: number, listWidth: number): void {
  if (typeof document === 'undefined') return
  const sidebar = clampPaneWidth(sidebarWidth, SIDEBAR_WIDTH_BOUNDS.min, SIDEBAR_WIDTH_BOUNDS.max)
  const list = clampPaneWidth(listWidth, LIST_WIDTH_BOUNDS.min, LIST_WIDTH_BOUNDS.max)
  document.documentElement.style.setProperty('--sidebar-width', `${sidebar}px`)
  document.documentElement.style.setProperty('--list-width', `${list}px`)
}

export function aiNeedsKey(ai: AiConfig): boolean {
  return ['deepseek', 'openai', 'siliconflow'].includes(ai.provider) && !ai.apiKey.trim()
}

export async function pruneFeed(feedId: string): Promise<string[]> {
  const repository = await getRepository()
  const all = await repository.articlesByFeed(feedId)
  if (all.length <= MAX_ARTICLES_PER_FEED) return []
  const sorted = [...all].sort((a, b) => articleTime(b) - articleTime(a))
  const keep = new Set(sorted.slice(0, MAX_ARTICLES_PER_FEED).map((article) => article.id))
  const remove = all
    .filter(
      (article) =>
        !keep.has(article.id) &&
        !article.starred &&
        !article.aiSummary &&
        !(article.aiSummaries && Object.keys(article.aiSummaries).length > 0),
    )
    .map((article) => article.id)
  if (remove.length > 0) await repository.deleteArticles(remove)
  return remove
}

export async function refreshOne(
  feed: Feed,
  settings: Settings,
): Promise<{ feed: Feed; articles: Article[]; newCount: number; removed: string[] } | null> {
  const proxy = proxyForFeed(settings, feed)
  const result = await api.fetchFeed(feed.url, settings.apiBase, {
    ...(feed.etag ? { etag: feed.etag } : {}),
    ...(feed.lastModified ? { lastModified: feed.lastModified } : {}),
    ...(proxy ? { proxy } : {}),
  })

  const repository = await getRepository()

  if (result.notModified) {
    const updated: Feed = {
      ...feed,
      lastFetchedAt: Date.now(),
      lastError: undefined,
      ...(result.etag ? { etag: result.etag } : {}),
      ...(result.lastModified ? { lastModified: result.lastModified } : {}),
    }
    await repository.putFeed(updated)
    return { feed: updated, articles: [], newCount: 0, removed: [] }
  }
  if (!result.feed) throw new Error(result.error ?? t('add.fail'))

  const parsed = result.feed
  const mapped = mapItems(feed.id, parsed.items)
  const existingRows = await repository.articlesByFeed(feed.id)
  const byId = new Map(existingRows.map((article) => [article.id, article]))
  const byLink = new Map(existingRows.map((article) => [normalizeLink(article.link), article]))
  const seenLinks = new Set<string>()
  let newCount = 0

  const merged: Article[] = []
  for (const article of mapped) {
    const key = normalizeLink(article.link)
    const existing = byId.get(article.id) ?? (key ? byLink.get(key) : undefined)
    if (key) {
      if (seenLinks.has(key)) continue
      seenLinks.add(key)
    }
    if (existing) {
      merged.push({
        ...article,
        id: existing.id,
        read: existing.read,
        starred: existing.starred,
        savedAt: existing.savedAt,
        ...(existing.aiSummary ? { aiSummary: existing.aiSummary } : {}),
        ...(existing.aiSummaries ? { aiSummaries: existing.aiSummaries } : {}),
        ...(existing.translations ? { translations: existing.translations } : {}),
        ...(existing.extractedHtml ? { extractedHtml: existing.extractedHtml } : {}),
        ...(existing.extractedAt ? { extractedAt: existing.extractedAt } : {}),
      })
    } else {
      merged.push(article)
      newCount += 1
    }
  }

  if (merged.length > 0) await repository.putArticles(merged)
  const updatedFeed: Feed = {
    ...feed,
    title: feed.titleLocked ? feed.title : parsed.title || feed.title,
    ...(parsed.iconUrl ? { iconUrl: parsed.iconUrl } : {}),
    ...(parsed.siteUrl ? { siteUrl: parsed.siteUrl } : {}),
    ...(parsed.description ? { description: parsed.description } : {}),
    format: parsed.format,
    lastFetchedAt: Date.now(),
    lastError: undefined,
    ...(result.etag ? { etag: result.etag } : {}),
    ...(result.lastModified ? { lastModified: result.lastModified } : {}),
  }
  await repository.putFeed(updatedFeed)
  const removed = await pruneFeed(feed.id)
  return { feed: updatedFeed, articles: merged, newCount, removed }
}
