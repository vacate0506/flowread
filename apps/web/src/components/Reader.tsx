import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowUp, ExternalLink, FileText } from 'lucide-react'
import type { Article, Feed } from '../types'
import { useAppStore, aiNeedsKey } from '../lib/store'
import { useT } from '../lib/useT'
import { usePlatform } from '../platform'
import { cn, hostnameOf, prepareArticleHtml, readingMinutes } from '../lib/utils'
import { toggleSpeech, useSpeechState } from '../lib/speech'
import { Button, IconButton, Spinner, useLayoutMode } from '../design-system'
import { ArticleContent } from './ArticleContent'
import { AiSummaryPanel, TranslationBar } from './AiSummaryPanel'
import { ReaderHeader } from '../features/reader/ReaderHeader'
import { ReaderMobileBar } from '../features/reader/ReaderMobileBar'

const MAX_SCROLL_MEMORY = 100
const scrollMemory = new Map<string, number>()

function rememberScroll(articleId: string, top: number): void {
  if (scrollMemory.has(articleId)) scrollMemory.delete(articleId)
  scrollMemory.set(articleId, top)
  if (scrollMemory.size > MAX_SCROLL_MEMORY) {
    const oldest = scrollMemory.keys().next().value
    if (oldest !== undefined) scrollMemory.delete(oldest)
  }
}

export interface ReaderActionsHandle {
  toggleAi: () => void
  triggerTranslate: () => void
}

interface ReaderProps {
  article: Article
  feed?: Feed
  onBack: () => void
  onPrev?: () => void
  onNext?: () => void
  onShowSidebar?: () => void
  listHidden?: boolean
  onToggleList?: () => void
  actionsRef?: MutableRefObject<ReaderActionsHandle | null>
}

export function Reader({
  article,
  feed,
  onBack,
  onPrev,
  onNext,
  onShowSidebar,
  listHidden = false,
  onToggleList,
  actionsRef,
}: ReaderProps) {
  const t = useT()
  const platform = usePlatform()
  const layoutMode = useLayoutMode()
  const speech = useSpeechState()
  const [searchParams] = useSearchParams()
  const translateFlag = searchParams.get('translate') === '1'
  const locale = useAppStore((state) => state.settings.locale)
  const settings = useAppStore((state) => state.settings)
  const ai = useAppStore((state) => state.ai)
  const translate = useAppStore((state) => state.translate)
  const markRead = useAppStore((state) => state.markRead)
  const toggleStar = useAppStore((state) => state.toggleStar)
  const ensureFullText = useAppStore((state) => state.ensureFullText)
  const summarize = useAppStore((state) => state.summarize)
  const translateArticle = useAppStore((state) => state.translateArticle)
  const clearTranslation = useAppStore((state) => state.clearTranslation)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const toast = useAppStore((state) => state.toast)

  const [aiOpen, setAiOpen] = useState(false)
  const [translateOpen, setTranslateOpen] = useState(translateFlag)
  const [selectedTranslateLang, setSelectedTranslateLang] = useState<string>(() =>
    translate.articleId === article.id ? translate.targetLanguage : settings.targetLanguage,
  )
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState(false)
  const [showBackToTop, setShowBackToTop] = useState(false)
  const [showSource, setShowSource] = useState<'html' | 'extract'>(() =>
    article.extractedHtml ? 'extract' : 'html',
  )

  const scrollRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const articleIdRef = useRef(article.id)
  articleIdRef.current = article.id
  const attempted = useRef<Set<string>>(new Set())
  const loadRef = useRef<(force?: boolean) => Promise<void>>(async () => {})

  const language = selectedTranslateLang
  const translation = article.translations?.[language]
  const html = showSource === 'extract' && article.extractedHtml ? article.extractedHtml : article.contentHtml
  const prepared = useMemo(() => prepareArticleHtml(html), [html])
  const minutes = useMemo(() => readingMinutes(prepared.plainText), [prepared.plainText])
  const translatable = prepared.blocks.length > 0
  const hasCachedSummary = Boolean(
    article.aiSummary || (article.aiSummaries && Object.keys(article.aiSummaries).length > 0),
  )
  const heroImage =
    article.imageUrl && !html.includes(article.imageUrl) && article.imageUrl !== feed?.iconUrl
      ? article.imageUrl
      : undefined

  const mergedTranslationBlocks = useMemo(() => {
    const saved = translation?.blocks
    const streaming =
      translate.articleId === article.id && translate.targetLanguage === language
        ? translate.streamingBlocks
        : undefined
    if (!saved && !streaming) return undefined
    if (!streaming) return saved
    if (!saved) return streaming
    return { ...saved, ...streaming }
  }, [
    article.id,
    language,
    translate.articleId,
    translate.streamingBlocks,
    translate.targetLanguage,
    translation?.blocks,
  ])

  const hasAnyTranslation = Object.keys(mergedTranslationBlocks ?? {}).length > 0
  const translating = translate.articleId === article.id && translate.status === 'running'
  const speaking =
    speech.articleId === article.id && (speech.status === 'playing' || speech.status === 'paused')
  const ttsBarVisible = speech.status === 'playing' || speech.status === 'paused'

  const isDesktop = layoutMode === 'expanded' || layoutMode === 'wide'
  const listVisibleAlongside = isDesktop && !(settings.listHidden && platform.capabilities.collapsiblePanes)
  const HeadlineTag = listVisibleAlongside ? 'h2' : 'h1'

  // Reset reader state ONLY when switching to a different article, and remember/restore scroll position.
  useEffect(() => {
    const currentId = article.id
    setAiOpen(false)
    setTranslateOpen(translateFlag)
    setSelectedTranslateLang(
      translate.articleId === currentId ? translate.targetLanguage : settings.targetLanguage,
    )
    setExtractError(false)
    setShowSource(article.extractedHtml ? 'extract' : 'html')

    const savedTop = scrollMemory.get(currentId) ?? 0
    const restoreScroll = (): void => {
      const element = scrollRef.current
      if (!element) return
      element.scrollTop = savedTop
      const max = element.scrollHeight - element.clientHeight
      const ratio = max > 0 ? Math.min(1, savedTop / max) : 0
      if (progressBarRef.current) progressBarRef.current.style.transform = `scaleX(${ratio})`
      setShowBackToTop(max > 160 && savedTop > 220)
    }
    restoreScroll()
    const restoreRaf = requestAnimationFrame(restoreScroll)

    return () => {
      cancelAnimationFrame(restoreRaf)
      if (scrollRef.current) {
        rememberScroll(currentId, scrollRef.current.scrollTop)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article.id])

  useEffect(() => {
    if (translate.articleId === article.id) {
      setSelectedTranslateLang(translate.targetLanguage)
    }
  }, [article.id, translate.articleId, translate.targetLanguage])

  // Switch to extracted HTML when it arrives without resetting scroll or AI panel state.
  useEffect(() => {
    if (article.extractedHtml) {
      setShowSource('extract')
      setExtractError(false)
    }
  }, [article.extractedHtml])

  useEffect(() => {
    if (translateFlag) setTranslateOpen(true)
  }, [translateFlag])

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

  const handleToggleAi = useCallback((): void => {
    setAiOpen((current) => {
      const next = !current
      if (next && !hasCachedSummary) {
        const aiConfigured = Boolean(
          settings.ai.baseUrl.trim() && settings.ai.model.trim() && !aiNeedsKey(settings.ai),
        )
        const alreadyRunning = ai.articleId === article.id && ai.status === 'running'
        if (aiConfigured && !alreadyRunning) {
          void summarize(article.id, 'key-points')
        }
      }
      return next
    })
  }, [ai.articleId, ai.status, article.id, hasCachedSummary, settings.ai, summarize])

  useEffect(() => {
    if (!translateFlag) return
    if (article.translations?.[language]) return
    if (!settings.ai.baseUrl.trim() || !settings.ai.model.trim() || aiNeedsKey(settings.ai)) return
    void translateArticle(article.id, language, translate.mode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article.id, translateFlag])

  useEffect(() => {
    if (!actionsRef) return
    actionsRef.current = {
      toggleAi: handleToggleAi,
      triggerTranslate: () => {
        setTranslateOpen(true)
        const aiConfigured = Boolean(
          settings.ai.baseUrl.trim() && settings.ai.model.trim() && !aiNeedsKey(settings.ai),
        )
        if (!aiConfigured) {
          setSettingsOpen(true, 'settings-ai')
          return
        }
        if (translatable && !hasAnyTranslation && !translating) {
          void translateArticle(article.id, language, translate.mode)
        }
      },
    }
    return () => {
      actionsRef.current = null
    }
  }, [
    actionsRef,
    article.id,
    handleToggleAi,
    hasAnyTranslation,
    language,
    setSettingsOpen,
    settings.ai,
    translatable,
    translate.mode,
    translateArticle,
    translating,
  ])

  loadRef.current = async (force = false) => {
    if (extracting) return
    setExtracting(true)
    setExtractError(false)
    try {
      const result = await ensureFullText(article.id, force ? { force: true } : undefined)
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
    if (prepared.plainText.length >= 700 || !article.link) return
    attempted.current.add(article.id)
    void loadRef.current(false)
  }, [article.id, article.extractedHtml, article.link, prepared.plainText.length, settings.autoExtract])

  // Update reading progress bar directly via rAF to prevent React re-renders during scroll.
  const onScroll = (): void => {
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      const element = scrollRef.current
      if (!element) return
      rememberScroll(articleIdRef.current, element.scrollTop)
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
    setSelectedTranslateLang(targetLanguage)
    setTranslateOpen(true)
    void translateArticle(article.id, targetLanguage, mode)
  }

  const handleListen = (): void => {
    if (!toggleSpeech(article)) {
      toast(t('tts.unsupported'), 'info')
    }
  }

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
        aiOpen={aiOpen}
        hasCachedSummary={hasCachedSummary}
        translateOpen={translateOpen}
        hasAnyTranslation={hasAnyTranslation}
        speaking={speaking}
        showSource={showSource}
        extracting={extracting}
        listHidden={listHidden}
        onBack={onBack}
        onShowSidebar={onShowSidebar}
        onToggleList={onToggleList}
        onToggleAi={handleToggleAi}
        onToggleTranslate={() => setTranslateOpen((value) => !value)}
        onToggleStar={() => void toggleStar(article.id)}
        onToggleRead={() => void markRead(article.id, !article.read)}
        onListen={handleListen}
        onToggleSource={() => setShowSource((current) => (current === 'extract' ? 'html' : 'extract'))}
        onLoadFullText={() => {
          attempted.current.delete(article.id)
          void loadRef.current(true)
        }}
        onCopied={() => toast(t('toast.copied'), 'success')}
      />

      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[744px] px-4 pb-16 pt-6 sm:px-8 lg:px-10 lg:pb-24 lg:pt-10">
          {(extracting || extractError) && (
            <div
              role={extractError ? 'alert' : 'status'}
              className="mb-6 flex flex-wrap items-center gap-2 rounded-md border border-line bg-surface px-4 py-2.5 text-xs text-muted"
            >
              {extracting ? (
                <Spinner size={14} className="text-accent" />
              ) : (
                <FileText size={16} strokeWidth={1.5} className="shrink-0 text-subtle" />
              )}
              <span className="min-w-0 flex-1">
                {extracting ? t('reader.fullText.loading') : t('reader.fullText.failed')}
              </span>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {extractError && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        attempted.current.delete(article.id)
                        void loadRef.current(true)
                      }}
                    >
                      {t('reader.fullText.retry')}
                    </Button>
                    {article.link && (
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<ExternalLink size={14} strokeWidth={1.5} />}
                        onClick={() => void platform.openExternal(article.link)}
                      >
                        {t('reader.openOriginal')}
                      </Button>
                    )}
                  </>
                )}
                {article.extractedHtml && !extracting && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowSource((current) => (current === 'extract' ? 'html' : 'extract'))}
                  >
                    {showSource === 'extract' ? t('reader.fullText.useExcerpt') : t('reader.fullText.loaded')}
                  </Button>
                )}
              </div>
            </div>
          )}

          <HeadlineTag className="text-balance text-xl font-medium leading-[1.25] tracking-[-0.015em] text-fg lg:text-2xl">
            {article.title || t('reader.untitled')}
          </HeadlineTag>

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
              decoding="async"
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
            />
          )}

          <AiSummaryPanel article={article} open={aiOpen} onToggle={() => setAiOpen((value) => !value)} />

          {(translateOpen || translating) && (
            <TranslationBar
              article={article}
              translatable={translatable}
              language={language}
              onLanguageChange={setSelectedTranslateLang}
              onTranslate={startTranslation}
              onClear={(target) => void clearTranslation(article.id, target)}
              onClose={() => setTranslateOpen(false)}
            />
          )}

          {article.audioUrl && (
            <audio controls preload="none" src={article.audioUrl} className="mt-4 w-full">
              <track kind="captions" />
            </audio>
          )}

          <ArticleContent
            articleId={article.id}
            prepared={prepared}
            translationBlocks={mergedTranslationBlocks}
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
          className={cn(
            'absolute right-4 z-[var(--z-nav)] bg-elevated shadow-md lg:right-6',
            ttsBarVisible
              ? 'bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+72px)] lg:bottom-20'
              : 'bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+12px)] lg:bottom-6',
          )}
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
        hasCachedSummary={hasCachedSummary}
        translateActive={translateOpen || hasAnyTranslation}
        starred={article.starred}
        onPrev={onPrev}
        onNext={onNext}
        onToggleAi={handleToggleAi}
        onToggleTranslate={() => setTranslateOpen((value) => !value)}
        onToggleStar={() => void toggleStar(article.id)}
      />
    </div>
  )
}
