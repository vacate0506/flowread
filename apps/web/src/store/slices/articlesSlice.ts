import { stripHtml } from '@flowread/shared'
import { getRepository } from '../../lib/repository'
import * as api from '../../lib/api'
import { proxyForFeed } from '../../lib/proxy'
import { sanitizeArticleHtml } from '../../lib/utils'
import { t } from '../../lib/i18n'
import type { ArticlesSlice, StoreSlice } from '../types'

export const createArticlesSlice: StoreSlice<ArticlesSlice> = (set, get) => ({
  articles: [],
  selectedArticleId: null,

  selectArticle: (articleId) => {
    set({ selectedArticleId: articleId })
    const { settings } = get()
    if (articleId && settings.markReadOnOpen) {
      const article = get().articles.find((candidate) => candidate.id === articleId)
      if (article && !article.read) void get().markRead(articleId, true)
    }
  },

  markRead: async (articleId, read) => {
    await (await getRepository()).updateArticle(articleId, { read })
    set((state) => ({
      articles: state.articles.map((article) => (article.id === articleId ? { ...article, read } : article)),
    }))
  },

  toggleStar: async (articleId) => {
    const article = get().articles.find((candidate) => candidate.id === articleId)
    if (!article) return
    const starred = !article.starred
    await (await getRepository()).updateArticle(articleId, { starred })
    set((state) => ({
      articles: state.articles.map((candidate) =>
        candidate.id === articleId ? { ...candidate, starred } : candidate,
      ),
    }))
  },

  markAllRead: async (feedId) => {
    const ids = get()
      .articles.filter((article) => !article.read && (!feedId || article.feedId === feedId))
      .map((article) => article.id)
    if (ids.length === 0) return
    await (await getRepository()).updateArticles(ids, { read: true })
    const idSet = new Set(ids)
    set((state) => ({
      articles: state.articles.map((article) => (idSet.has(article.id) ? { ...article, read: true } : article)),
    }))
    get().toast(t('list.markedAllRead'), 'success')
  },

  ensureFullText: async (articleId) => {
    const article = get().articles.find((candidate) => candidate.id === articleId)
    if (!article) return ''
    if (article.extractedHtml) return article.extractedHtml
    const plain = stripHtml(article.contentHtml)
    if (!get().settings.autoExtract || plain.length > 1200 || !article.link) return article.contentHtml
    try {
      const feed = get().feeds.find((candidate) => candidate.id === article.feedId)
      const extracted = await api.extractArticle(
        article.link,
        get().settings.apiBase,
        proxyForFeed(get().settings, feed),
      )
      const html = sanitizeArticleHtml(extracted.html)
      const extractedAt = Date.now()
      await (await getRepository()).updateArticle(articleId, { extractedHtml: html, extractedAt })
      set((state) => ({
        articles: state.articles.map((candidate) =>
          candidate.id === articleId ? { ...candidate, extractedHtml: html, extractedAt } : candidate,
        ),
      }))
      return html
    } catch {
      return article.contentHtml
    }
  },
})
