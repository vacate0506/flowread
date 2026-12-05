import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowUp, ExternalLink, FileText } from 'lucide-react'
import type { Article, Feed } from '../types'
import { useAppStore, aiNeedsKey } from '../lib/store'
import { useT } from '../lib/useT'
import { usePlatform } from '../platform'
import { hostnameOf, plainText, prepareArticleHtml, readingMinutes } from '../lib/utils'
import { Button, IconButton, Spinner } from '../design-system'
import { ArticleContent } from './ArticleContent'
import { AiSummaryPanel, TranslationBar } from './AiSummaryPanel'
import { ReaderHeader } from '../features/reader/ReaderHeader'
import { ReaderMobileBar } from '../features/reader/ReaderMobileBar'

interface ReaderProps {
  article: Article
  feed?: Feed
  onBack: () => void
  onPrev?: () => void
  onNext?: () => void
  onShowSidebar?: () => void
  onShowList?: () => void
}

export function Reader({ article, feed, onBack, onPrev, onNext, onShowSidebar, onShowList }: ReaderProps) {
  const t = useT()
  const platform = usePlatform()
  const [searchParams] = useSearchParams()
  const translateFlag = searchParams.get('translate') === '1'
  const locale = useAppStore((state) => state.settings.locale)
  const settings = useAppStore((state) => state.settings)
  const translate = useAppStore((state) => state.translate)
  const markRead = useAppStore((state) => state.markRead)
  const toggleStar = useAppStore((state) => state.toggleStar)
  const ensureFullText = useAppStore((state) => state.ensureFullText)
  const translateArticle = useAppStore((state) => state.translateArticle)
  const clearTranslation = useAppStore((state) => state.clearTranslation)
  const toast = useAppStore((state) => state.toast)

  const [aiOpen, setAiOpen] = useState(Boolean(article.aiSummary))
  const [translateOpen, setTranslateOpen] = useState(translateFlag)
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState(false)
  const [showBackToTop, setShowBackToTop] = useState(false)
  const [showSource, setShowSource] = useState<'html' | 'extract'>('html')

  const scrollRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const attempted = useRef<Set<string>>(new Set())
  const loadRef = useRef<() => Promise<void>>(async () => {})

  const language = translate.targetLanguage
  const translation = article.translations?.[language]
  const html = showSource === 'extract' && article.extractedHtml ? article.extractedHtml : article.contentHtml
  const text = useMemo(() => plainText(html), [html])
  const minutes = useMemo(() => readingMinutes(text), [text])
  const translatable = useMemo(() => prepareArticleHtml(html).blocks.length > 0, [html])
  const heroImage =
    article.imageUrl && !html.includes(article.imageUrl) && article.imageUrl !== feed?.iconUrl
      ? article.imageUrl
      : undefined

  useEffect(() => {
    setAiOpen(Boolean(article.aiSummary))
    setTranslateOpen(translateFlag)
    setExtractError(false)
    setShowSource(article.extractedHtml ? 'extract' : 'html')
    scrollRef.current?.scrollTo({ top: 0 })
    if (progressBarRef.current) progressBarRef.current.style.transform = 'scaleX(0)'
    setShowBackToTop(false)
  }, [article.id, article.extractedHtml, translateFlag])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  // Participate in Android/mobile back stack to return cleanly to the article list.
  useEffect(() => {
    return platform.onBackRequest(() => {
      if (window.innerWidth < 1024) {
        onBack()
        return true
      }
      return false
    })
  }, [platform, onBack])

  useEffect(() => {
    if (!translateFlag) return
    if (article.translations?.[translate.targetLanguage]) return
    if (!settings.ai.baseUrl.trim() || !settings.ai.model.trim() || aiNeedsKey(settings.ai)) return
    void translateArticle(article.id, translate.targetLanguage, translate.mode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article.id, translateFlag])

  loadRef.current = async () => {
    if (extracting) return
    setExtracting(true)
    setExtractError(false)
    try {
      const result = await ensureFullText(article.id)
      if (result === article.contentHtml) setExtractError(true)
      else setShowSource('extract')
    } catch {
      setExtractError(true)
    } finally {
      setExtracting(false)
    }
  }

  useEffect(() => {
    if (article.extractedHtml || !settings.autoExtract) return
    if (attempted.current.has(article.id)) return
    const plain = plainText(article.contentHtml)
    if (plain.length >= 700 || !article.link) return
    attempted.current.add(article.id)
    void loadRef.current()
  }, [article.id, article.contentHtml, article.extractedHtml, article.link, settings.autoExtract])

  // Update reading progress bar directly via rAF to prevent React re-renders during scroll.
  const onScroll = (): void => {
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      const element = scrollRef.current
      if (!element) return
      const max = element.scrollHeight - element.clientHeight
      const ratio = max > 0 ? Math.min(1, element.scrollTop / max) : 0
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`
      }
      const nextBackToTop = max > 160 && element.scrollTop > 220
      setShowBackToTop((current) => (current === nextBackToTop ? current : nextBackToTop))
    })
  }

  const startTranslation = (targetLanguage: string, mode: 'bilingual' | 'translated'): void => {
    setTranslateOpen(true)
    void translateArticle(article.id, targetLanguage, mode)
  }

  const hasAnyTranslation = Object.keys(translation?.blocks ?? {}).length > 0
  const translating = translate.articleId === article.id && translate.status === 'running'

  return (
    <div className="relative flex h-full min-w-0 flex-col bg-bg">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[var(--z-nav)] h-[2px] bg-transparent">
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-accent transition-transform duration-[var(--duration-fast)] ease-[var(--ease-standard)]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      <ReaderHeader
        article={article}
        feed={feed}
        locale={locale}
        minutes={minutes}
        aiOpen={aiOpen}
        translateOpen={translateOpen}
        hasAnyTranslation={hasAnyTranslation}
        showSource={showSource}
        extracting={extracting}
        onBack={onBack}
        onShowSidebar={onShowSidebar}
        onShowList={onShowList}
        onToggleAi={() => setAiOpen((value) => !value)}
        onToggleTranslate={() => setTranslateOpen((value) => !value)}
        onToggleStar={() => void toggleStar(article.id)}
        onToggleRead={() => void markRead(article.id, !article.read)}
        onToggleSource={() => setShowSource((current) => (current === 'extract' ? 'html' : 'extract'))}
        onLoadFullText={() => {
          attempted.current.delete(article.id)
          void loadRef.current()
        }}
        onCopied={() => toast(t('toast.copied'), 'success')}
      />

      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[744px] px-4 pb-16 pt-6 sm:px-8 lg:px-10 lg:pb-24 lg:pt-10">
          {(extracting || extractError) && (
            <div className="mb-6 flex items-center gap-2 rounded-md border border-line bg-surface px-4 py-2 text-xs text-muted">
              {extracting ? (
                <Spinner size={14} className="text-accent" />
              ) : (
                <FileText size={16} strokeWidth={1.5} className="shrink-0 text-subtle" />
              )}
              <span className="min-w-0 flex-1">
                {extracting ? t('reader.fullText.loading') : t('reader.fullText.failed')}
              </span>
              {extractError && (
                <button
                  type="button"
                  onClick={() => {
                    attempted.current.delete(article.id)
                    void loadRef.current()
                  }}
                  className="shrink-0 font-medium text-accent hover:underline"
                >
                  {t('reader.fullText.retry')}
                </button>
              )}
              {article.extractedHtml && !extracting && (
                <button
                  type="button"
                  onClick={() => setShowSource((current) => (current === 'extract' ? 'html' : 'extract'))}
                  className="shrink-0 font-medium text-accent hover:underline"
                >
                  {showSource === 'extract' ? t('reader.fullText.useExcerpt') : t('reader.fullText.loaded')}
                </button>
              )}
            </div>
          )}

          <h1 className="text-balance text-xl font-medium leading-[1.25] tracking-[-0.015em] text-fg lg:text-2xl">
            {article.title || t('reader.untitled')}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
            {article.author && <span>{article.author}</span>}
            {article.categories.slice(0, 3).map((category) => (
              <span
                key={category}
                className="inline-flex items-center rounded-xs border border-line bg-surface px-2 py-0.5 text-xs text-muted"
              >
                {category}
              </span>
            ))}
            <span className="ml-auto text-xs tabular-nums text-subtle">
              {t('reader.readingTime', { n: minutes })}
            </span>
          </div>

          {heroImage && (
            <img
              src={heroImage}
              alt=""
              className="mt-6 max-h-[340px] w-full rounded-lg bg-hover object-cover"
              loading="eager"
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
            />
          )}

          <AiSummaryPanel article={article} open={aiOpen} onToggle={() => setAiOpen((value) => !value)} />

          {(translateOpen || hasAnyTranslation || translating) && (
            <TranslationBar
              article={article}
              translatable={translatable}
              onTranslate={startTranslation}
              onClear={(target) => void clearTranslation(article.id, target)}
            />
          )}

          {article.audioUrl && (
            <audio controls preload="none" src={article.audioUrl} className="mt-4 w-full">
              <track kind="captions" />
            </audio>
          )}

          <ArticleContent
            articleId={article.id}
            html={html}
            translationBlocks={translation?.blocks}
            translationMode={translate.mode}
          />

          <footer className="mt-12 border-t border-line pt-6">
            <Button
              variant="outline"
              size="md"
              onClick={() => void platform.openExternal(article.link)}
              leftIcon={<ExternalLink size={16} strokeWidth={1.5} />}
              className="w-full sm:w-auto"
            >
              <span>{t('reader.openOriginal')}</span>
              <span className="max-w-[220px] truncate font-mono text-xs font-normal text-subtle">
                {hostnameOf(article.link)}
              </span>
            </Button>
          </footer>
        </div>
      </div>

      {showBackToTop && (
        <IconButton
          size="lg"
          bordered
          onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="absolute bottom-20 right-4 z-[var(--z-nav)] bg-elevated shadow-md lg:bottom-6 lg:right-6"
          aria-label={t('reader.backToTop')}
          title={t('reader.backToTop')}
        >
          <ArrowUp size={16} strokeWidth={1.5} />
        </IconButton>
      )}

      <ReaderMobileBar
        hasPrev={Boolean(onPrev)}
        hasNext={Boolean(onNext)}
        aiActive={aiOpen}
        translateActive={translateOpen || hasAnyTranslation}
        starred={article.starred}
        onPrev={onPrev}
        onNext={onNext}
        onToggleAi={() => setAiOpen((value) => !value)}
        onToggleTranslate={() => setTranslateOpen((value) => !value)}
        onToggleStar={() => void toggleStar(article.id)}
      />
    </div>
  )
}
