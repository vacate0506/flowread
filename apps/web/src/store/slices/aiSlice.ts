import { parseTranslationLine, stripHtml, type SummaryMode } from '@flowread/shared'
import type { AiSummary, ArticleTranslation } from '../../types'
import { getRepository } from '../../lib/repository'
import * as api from '../../lib/api'
import { ApiError } from '../../lib/api'
import { proxyForAi } from '../../lib/proxy'
import { chunkBy, prepareArticleHtml } from '../../lib/utils'
import { t } from '../../lib/i18n'
import { aiNeedsKey, TRANSLATE_BATCH_BLOCKS, TRANSLATE_BATCH_CHARS } from '../helpers'
import type { AiSlice, StoreSlice } from '../types'

let aiAbort: AbortController | undefined
let translateAbort: AbortController | undefined

export const createAiSlice: StoreSlice<AiSlice> = (set, get) => ({
  ai: { status: 'idle', mode: 'key-points', text: '' },
  translate: { targetLanguage: 'zh-CN', mode: 'bilingual', status: 'idle', doneBlocks: 0, totalBlocks: 0 },

  summarize: async (articleId, mode) => {
    const { settings } = get()
    const article = get().articles.find((candidate) => candidate.id === articleId)
    if (!article) return
    if (!settings.ai.baseUrl.trim() || !settings.ai.model.trim() || aiNeedsKey(settings.ai)) {
      get().toast(t('ai.needConfig'), 'error')
      get().setSettingsOpen(true, 'settings-ai')
      return
    }
    aiAbort?.abort()
    const controller = new AbortController()
    aiAbort = controller
    set({ ai: { articleId, status: 'running', mode, text: '', model: settings.ai.model } })

    try {
      const html = await get().ensureFullText(articleId)
      if (controller.signal.aborted) {
        set((state) => (state.ai.articleId === articleId && aiAbort === controller ? { ai: { ...state.ai, status: 'idle' } } : state))
        return
      }
      const content = stripHtml(html)
      await api.summarizeStream(
        {
          title: article.title,
          content,
          mode,
          language: settings.aiLanguage,
          url: article.link,
        },
        {
          apiBase: settings.apiBase,
          ai: settings.ai,
          proxy: proxyForAi(settings),
          signal: controller.signal,
          onDelta: (chunk) =>
            set((state) =>
              state.ai.articleId === articleId ? { ai: { ...state.ai, text: state.ai.text + chunk } } : state,
            ),
        },
      )
      if (controller.signal.aborted) {
        set((state) => (state.ai.articleId === articleId && aiAbort === controller ? { ai: { ...state.ai, status: 'idle' } } : state))
        return
      }
      const text = get().ai.articleId === articleId ? get().ai.text.trim() : ''
      if (!text) return
      const summary: AiSummary = {
        text,
        mode,
        model: settings.ai.model,
        language: settings.aiLanguage,
        createdAt: Date.now(),
      }
      const latest = get().articles.find((candidate) => candidate.id === articleId)
      const existingSummaries: Partial<Record<SummaryMode, AiSummary>> = {
        ...(latest?.aiSummary ? { [latest.aiSummary.mode]: latest.aiSummary } : {}),
        ...(latest?.aiSummaries ?? {}),
      }
      const aiSummaries: Partial<Record<SummaryMode, AiSummary>> = {
        ...existingSummaries,
        [mode]: summary,
      }
      await (await getRepository()).updateArticle(articleId, { aiSummary: summary, aiSummaries })
      set((state) => ({
        articles: state.articles.map((candidate) =>
          candidate.id === articleId ? { ...candidate, aiSummary: summary, aiSummaries } : candidate,
        ),
        ...(state.ai.articleId === articleId ? { ai: { ...state.ai, status: 'done' as const } } : {}),
      }))
    } catch (error) {
      if ((error as Error).name === 'AbortError' || controller.signal.aborted) {
        set((state) =>
          state.ai.articleId === articleId && aiAbort === controller ? { ai: { ...state.ai, status: 'idle' } } : state,
        )
        return
      }
      const message = error instanceof ApiError ? error.message : (error as Error).message
      set((state) =>
        state.ai.articleId === articleId ? { ai: { ...state.ai, status: 'error', error: message } } : state,
      )
      get().toast(`${t('ai.error')}: ${message}`, 'error')
    }
  },

  stopSummary: () => {
    aiAbort?.abort()
  },

  translateArticle: async (articleId, targetLanguage, mode = 'bilingual') => {
    const { settings } = get()
    const article = get().articles.find((candidate) => candidate.id === articleId)
    if (!article) return
    if (!settings.ai.baseUrl.trim() || !settings.ai.model.trim() || aiNeedsKey(settings.ai)) {
      get().toast(t('translate.needConfig'), 'error')
      get().setSettingsOpen(true, 'settings-ai')
      return
    }
    const fullHtml = article.extractedHtml ?? article.contentHtml
    const prepared = prepareArticleHtml(fullHtml)
    if (prepared.blocks.length === 0) {
      get().toast(t('translate.noBlocks'), 'error')
      return
    }

    translateAbort?.abort()
    const controller = new AbortController()
    translateAbort = controller
    const existing = article.translations?.[targetLanguage]
    const map: Record<string, string> = { ...(existing?.blocks ?? {}) }
    const initialCount = Object.keys(map).length
    const total = prepared.blocks.length + 1
    set({
      translate: {
        articleId,
        targetLanguage,
        mode,
        status: 'running',
        doneBlocks: initialCount,
        totalBlocks: total,
        streamingBlocks: { ...map },
      },
    })

    const allBlocks = [{ index: -1, text: article.title }, ...prepared.blocks]
    const batches = chunkBy(
      allBlocks.filter((block) => !map[String(block.index)]),
      TRANSLATE_BATCH_BLOCKS,
    ).flatMap((batch) => {
      const groups: (typeof batch)[] = []
      let current: typeof batch = []
      let chars = 0
      for (const block of batch) {
        if (chars + block.text.length > TRANSLATE_BATCH_CHARS && current.length > 0) {
          groups.push(current)
          current = []
          chars = 0
        }
        current.push(block)
        chars += block.text.length
      }
      if (current.length > 0) groups.push(current)
      return groups
    })

    const persistRepositoryOnly = async (): Promise<void> => {
      if (Object.keys(map).length === 0) return
      const translation: ArticleTranslation = {
        blocks: { ...map },
        model: settings.ai.model,
        targetLanguage,
        createdAt: Date.now(),
      }
      const latest = get().articles.find((candidate) => candidate.id === articleId)
      await (await getRepository()).updateArticle(articleId, {
        translations: { ...(latest?.translations ?? {}), [targetLanguage]: translation },
      })
    }

    const commitToStore = async (): Promise<void> => {
      if (Object.keys(map).length === 0) return
      const translation: ArticleTranslation = {
        blocks: { ...map },
        model: settings.ai.model,
        targetLanguage,
        createdAt: Date.now(),
      }
      const latest = get().articles.find((candidate) => candidate.id === articleId)
      await (await getRepository()).updateArticle(articleId, {
        translations: { ...(latest?.translations ?? {}), [targetLanguage]: translation },
      })
      set((state) => ({
        articles: state.articles.map((candidate) =>
          candidate.id === articleId
            ? { ...candidate, translations: { ...(candidate.translations ?? {}), [targetLanguage]: translation } }
            : candidate,
        ),
      }))
    }

    try {
      for (const batch of batches) {
        if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError')
        let buffer = ''
        await api.translateStream(
          { blocks: batch, targetLanguage, title: article.title },
          {
            apiBase: settings.apiBase,
            ai: settings.ai,
            proxy: proxyForAi(settings),
            signal: controller.signal,
            onDelta: (chunk) => {
              buffer += chunk.replace(/\r/g, '')
              const lines = buffer.split('\n')
              buffer = lines.pop() ?? ''
              let changed = false
              for (const line of lines) {
                const parsed = parseTranslationLine(line)
                if (!parsed) continue
                map[String(parsed.index)] = parsed.text
                changed = true
              }
              if (!changed) return
              set((state) =>
                state.translate.articleId === articleId && translateAbort === controller
                  ? {
                      translate: {
                        ...state.translate,
                        doneBlocks: Object.keys(map).length,
                        status: 'running',
                        streamingBlocks: { ...map },
                      },
                    }
                  : state,
              )
            },
          },
        )
        const lastLine = parseTranslationLine(buffer)
        if (lastLine) {
          map[String(lastLine.index)] = lastLine.text
          set((state) =>
            state.translate.articleId === articleId && translateAbort === controller
              ? {
                  translate: {
                    ...state.translate,
                    doneBlocks: Object.keys(map).length,
                    streamingBlocks: { ...map },
                  },
                }
              : state,
          )
        }
        if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError')
        await persistRepositoryOnly()
      }

      if (Object.keys(map).length > initialCount) {
        await commitToStore()
      }
      set((state) =>
        state.translate.articleId === articleId && translateAbort === controller
          ? {
              translate: {
                ...state.translate,
                status: 'done',
                doneBlocks: Object.keys(map).length,
                streamingBlocks: undefined,
              },
            }
          : state,
      )
    } catch (error) {
      if (Object.keys(map).length > initialCount) {
        await commitToStore()
      }
      if ((error as Error).name === 'AbortError' || controller.signal.aborted) {
        set((state) =>
          state.translate.articleId === articleId && translateAbort === controller
            ? {
                translate: {
                  ...state.translate,
                  status: 'idle',
                  doneBlocks: Object.keys(map).length,
                  streamingBlocks: undefined,
                },
              }
            : state,
        )
        return
      }
      const message = error instanceof ApiError ? error.message : (error as Error).message
      set((state) =>
        state.translate.articleId === articleId && translateAbort === controller
          ? {
              translate: {
                ...state.translate,
                status: 'error',
                error: message,
                doneBlocks: Object.keys(map).length,
                streamingBlocks: undefined,
              },
            }
          : state,
      )
      get().toast(`${t('translate.error')}: ${message}`, 'error')
    }
  },

  clearTranslation: async (articleId, targetLanguage) => {
    const article = get().articles.find((candidate) => candidate.id === articleId)
    if (!article?.translations) return
    const translations = { ...article.translations }
    delete translations[targetLanguage]
    await (await getRepository()).updateArticle(articleId, { translations })
    set((state) => ({
      articles: state.articles.map((candidate) =>
        candidate.id === articleId ? { ...candidate, translations } : candidate,
      ),
      translate: { ...state.translate, status: 'idle', doneBlocks: 0, totalBlocks: 0, streamingBlocks: undefined },
    }))
  },

  stopTranslation: () => {
    const { translate } = get()
    const wasRunning = translate.status === 'running'
    translateAbort?.abort()
    if (wasRunning) {
      get().toast(t('translate.stopped'))
    }
  },

  setTranslateMode: (mode) => set((state) => ({ translate: { ...state.translate, mode } })),
})
