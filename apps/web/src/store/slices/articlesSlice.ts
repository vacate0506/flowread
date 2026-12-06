import { stripHtml } from '@flowread/shared'
import { getRepository } from '../../lib/repository'
import * as api from '../../lib/api'
import { proxyForFeed } from '../../lib/proxy'
import { sanitizeArticleHtml } from '../../lib/utils'
import { t } from '../../lib/i18n'
import type { ArticlesSlice, StoreSlice } from '../types'

export const createArticlesSlice: StoreSlice<ArticlesSlice> = (set, get) => ({
  articles: [],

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

  markAllRead: async (feedId, articleIds) => {
    const scope = articleIds ? new Set(articleIds) : null
    const ids = get()
      .articles.filter((article) => {
        if (article.read) return false
        if (scope) return scope.has(article.id)
        return !feedId || article.feedId === feedId
      })
      .map((article) => article.id)
    if (ids.length === 0) return []
    await (await getRepository()).updateArticles(ids, { read: true })
    const idSet = new Set(ids)
    set((state) => ({
      articles: state.articles.map((article) => (idSet.has(article.id) ? { ...article, read: true } : article)),
    }))
    get().toast(t('list.markedAllReadUndo', { n: ids.length }), 'success', {
      label: t('common.undo'),
      onClick: () => {
        void get().restoreUnread(ids)
      },
    })
    return ids
  },

  restoreUnread: async (articleIds) => {
    if (articleIds.length === 0) return
    await (await getRepository()).updateArticles(articleIds, { read: false })
    const idSet = new Set(articleIds)
    set((state) => ({
      articles: state.articles.map((article) => (idSet.has(article.id) ? { ...article, read: false } : article)),
    }))
    get().toast(t('list.restoredUnread'), 'success')
  },

  ensureFullText: async (articleId, options) => {
    const article = get().articles.find((candidate) => candidate.id === articleId)
    if (!article) return ''
    if (article.extractedHtml && !options?.force) return article.extractedHtml
    if (!article.link) return article.contentHtml
    if (!options?.force) {
      const plain = stripHtml(article.contentHtml)
      if (!get().settings.autoExtract || plain.length > 1200) return article.contentHtml
    }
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
