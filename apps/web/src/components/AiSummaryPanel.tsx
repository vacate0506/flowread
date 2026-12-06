import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Copy, Languages, RotateCcw, Settings, Square, TextQuote, Trash2 } from 'lucide-react'
import type { SummaryMode } from '@flowread/shared'
import type { Article } from '../types'
import { aiNeedsKey, useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { cn, copyText } from '../lib/utils'
import { languageLabel } from '../lib/languages'
import { Button, IconButton, SegmentedControl, Select, Spinner } from '../design-system'

const MarkdownView = lazy(() => import('./MarkdownView'))

const MODES: SummaryMode[] = ['tldr', 'key-points', 'detailed']
const TRANSLATE_CODES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'fr', 'de', 'es']

function validMode(mode?: string): SummaryMode {
  return MODES.includes(mode as SummaryMode) ? (mode as SummaryMode) : 'key-points'
}

interface AiSummaryPanelProps {
  article: Article
  open: boolean
  onToggle: () => void
}

export function AiSummaryPanel({ article, open, onToggle }: AiSummaryPanelProps) {
  const t = useT()
  const ai = useAppStore((state) => state.ai)
  const settings = useAppStore((state) => state.settings)
  const summarize = useAppStore((state) => state.summarize)
  const stopSummary = useAppStore((state) => state.stopSummary)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const toast = useAppStore((state) => state.toast)
  const [mode, setMode] = useState<SummaryMode>(() => validMode(article.aiSummary?.mode))

  useEffect(() => {
    setMode(validMode(article.aiSummary?.mode))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article.id])

  const aiConfigured = Boolean(
    settings.ai.baseUrl.trim() && settings.ai.model.trim() && !aiNeedsKey(settings.ai),
  )

  const cachedForMode =
    article.aiSummaries?.[mode] ?? (article.aiSummary?.mode === mode ? article.aiSummary : undefined)

  const activeForArticle = ai.articleId === article.id
  const activeForMode = activeForArticle && ai.mode === mode
  const running = activeForMode && ai.status === 'running'
  const error = activeForMode && ai.status === 'error' ? ai.error : undefined
  const text = activeForMode && (running || ai.text) ? ai.text : cachedForMode?.text ?? ''
  const hasText = Boolean(text.trim())
  const model = activeForMode ? ai.model : cachedForMode?.model

  const statusAnnouncement = running
    ? t('ai.statusStarted')
    : activeForMode && ai.status === 'done'
      ? t('ai.statusDone')
      : error
        ? `${t('ai.error')}: ${error}`
        : ''

  const modeLabels: Record<SummaryMode, string> = useMemo(
    () => ({
      tldr: t('ai.mode.tldr'),
      'key-points': t('ai.mode.keyPoints'),
      detailed: t('ai.mode.detailed'),
    }),
    [t],
  )

  const run = (nextMode: SummaryMode): void => {
    setMode(nextMode)
    if (!aiConfigured) {
      setSettingsOpen(true, 'settings-ai')
      return
    }
    void summarize(article.id, nextMode)
  }

  const onSelectMode = (nextMode: SummaryMode): void => {
    setMode(nextMode)
  }

  if (!open) return null

  return (
    <section className="mt-6 overflow-hidden rounded-lg border border-line bg-surface">
      <header className="flex flex-col gap-2.5 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:gap-2">
        <div className="flex items-center gap-2 sm:contents">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
            <TextQuote size={16} strokeWidth={1.5} className="shrink-0 text-muted" />
            <span className="truncate text-sm font-medium text-fg">{t('ai.title')}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:order-3 sm:ml-auto">
            {hasText && !running && (
              <IconButton
                size="sm"
                onClick={async () => {
                  if (await copyText(text)) toast(t('ai.copied'), 'success')
                }}
                title={t('ai.copy')}
                aria-label={t('ai.copy')}
              >
                <Copy size={16} strokeWidth={1.5} />
              </IconButton>
            )}
            {running ? (
              <IconButton
                size="sm"
                tone="accent"
                onClick={stopSummary}
                title={t('ai.stop')}
                aria-label={t('ai.stop')}
              >
                <Square size={12} strokeWidth={1.5} fill="currentColor" />
              </IconButton>
            ) : aiConfigured ? (
              <IconButton
                size="sm"
                onClick={() => run(mode)}
                title={t('ai.regenerate')}
                aria-label={t('ai.regenerate')}
              >
                <RotateCcw size={16} strokeWidth={1.5} />
              </IconButton>
            ) : null}
            <IconButton size="sm" onClick={onToggle} aria-expanded={true} aria-label={t('common.close')}>
              <ChevronDown size={16} strokeWidth={1.5} className="rotate-180" />
            </IconButton>
          </div>
        </div>
        <div className="sm:order-2 sm:ml-1">
          <SegmentedControl
            size="sm"
            ariaLabel={t('a11y.summaryMode')}
            value={mode}
            onChange={onSelectMode}
            options={MODES.map((candidate) => {
              const hasModeCache = Boolean(
                article.aiSummaries?.[candidate] || article.aiSummary?.mode === candidate,
              )
              return {
                value: candidate,
                label: (
                  <span className="inline-flex items-center gap-1">
                    <span>{modeLabels[candidate]}</span>
                    {hasModeCache && (
                      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    )}
                  </span>
                ),
              }
            })}
          />
        </div>
      </header>

      <div className="px-4 py-4" aria-busy={running}>
        <span className="sr-only" role="status" aria-live="polite">
          {statusAnnouncement}
        </span>

        {running && !hasText && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Spinner size={14} className="text-accent" />
            {t('ai.thinking')}
          </div>
        )}

        {hasText && (
          <div className={cn('ai-markdown', running && 'stream-caret')}>
            <Suspense fallback={<div className="py-2 text-xs text-subtle">{t('common.loading')}</div>}>
              <MarkdownView content={text} />
            </Suspense>
          </div>
        )}

        {!running && !hasText && !error && !aiConfigured && (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-fg">{t('ai.needConfig')}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{t('ai.configDesc')}</p>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Settings size={14} strokeWidth={1.5} />}
              onClick={() => setSettingsOpen(true, 'settings-ai')}
              className="shrink-0"
            >
              {t('summary.configure')}
            </Button>
          </div>
        )}

        {!running && !hasText && !error && aiConfigured && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted">{t('ai.empty')}</p>
            <Button variant="primary" size="sm" onClick={() => run(mode)}>
              {t('ai.generate')}
            </Button>
          </div>
        )}

        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-danger-soft px-3 py-2 text-xs text-danger">
            <span className="min-w-0 flex-1">{error}</span>
            <Button variant="outline" size="sm" onClick={() => run(mode)}>
              {t('common.retry')}
            </Button>
          </div>
        )}

        {(hasText || cachedForMode) && !running && (
          <div className="mt-3 text-xs text-subtle">{model ? t('ai.disclaimer', { model }) : ''}</div>
        )}
      </div>
    </section>
  )
}

interface TranslationBarProps {
  article: Article
  translatable: boolean
  language: string
  onLanguageChange: (language: string) => void
  onTranslate: (language: string, mode: 'bilingual' | 'translated') => void
  onClear: (language: string) => void
  onClose: () => void
}

export function TranslationBar({
  article,
  translatable,
  language,
  onLanguageChange,
  onTranslate,
  onClear,
  onClose,
}: TranslationBarProps) {
  const t = useT()
  const translate = useAppStore((state) => state.translate)
  const settings = useAppStore((state) => state.settings)
  const setTranslateMode = useAppStore((state) => state.setTranslateMode)
  const stopTranslation = useAppStore((state) => state.stopTranslation)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const active = translate.articleId === article.id

  const aiConfigured = Boolean(
    settings.ai.baseUrl.trim() && settings.ai.model.trim() && !aiNeedsKey(settings.ai),
  )

  const available = article.translations?.[language]
  const running = active && translate.status === 'running' && translate.targetLanguage === language
  const done = active ? translate.doneBlocks : Object.keys(available?.blocks ?? {}).length
  const total = active ? translate.totalBlocks : Object.keys(available?.blocks ?? {}).length
  const hasTranslation =
    Boolean(available && Object.keys(available.blocks).length > 0) ||
    Boolean(running && translate.streamingBlocks && Object.keys(translate.streamingBlocks).length > 0) ||
    running

  const handleTranslateClick = (): void => {
    if (!aiConfigured) {
      setSettingsOpen(true, 'settings-ai')
      return
    }
    onTranslate(language, translate.mode)
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3">
      <Languages size={16} strokeWidth={1.5} className="shrink-0 text-muted" />
      <span className="text-sm font-medium text-fg">{t('translate.title')}</span>
      <Select
        size="sm"
        value={language}
        onChange={(event) => onLanguageChange(event.target.value)}
        aria-label={t('translate.target')}
      >
        {TRANSLATE_CODES.map((code) => (
          <option key={code} value={code}>
            {languageLabel(code)}
          </option>
        ))}
      </Select>

      {hasTranslation && (
        <SegmentedControl
          size="sm"
          ariaLabel={t('a11y.translationMode')}
          value={translate.mode}
          onChange={(mode) => setTranslateMode(mode)}
          options={[
            { value: 'bilingual', label: t('translate.bilingual') },
            { value: 'translated', label: t('translate.only') },
          ]}
        />
      )}

      {running && (
        <span role="status" className="flex items-center gap-1.5 text-xs tabular-nums text-muted">
          <Spinner size={12} className="text-accent" />
          {t('translate.progress', { done, total })}
        </span>
      )}
      {active && translate.status === 'error' && (
        <span role="alert" className="min-w-0 flex-1 truncate text-xs text-danger">
          {translate.error}
        </span>
      )}

      <div className="ml-auto flex items-center gap-1.5">
        {!translatable && <span className="text-xs text-subtle">{t('translate.noBlocks')}</span>}
        {running && (
          <Button
            variant="outline"
            size="sm"
            onClick={stopTranslation}
            leftIcon={<Square size={12} strokeWidth={1.5} fill="currentColor" />}
          >
            {t('translate.stop')}
          </Button>
        )}
        {translatable && !running && (
          <Button variant="primary" size="sm" onClick={handleTranslateClick}>
            {!aiConfigured ? t('summary.configure') : hasTranslation ? t('translate.retry') : t('translate.start')}
          </Button>
        )}
        {hasTranslation && !running && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onClear(language)}
            leftIcon={<Trash2 size={14} strokeWidth={1.5} />}
            className="text-subtle hover:text-danger"
          >
            {t('translate.clear')}
          </Button>
        )}
        {!running && (
          <IconButton
            size="sm"
            onClick={onClose}
            aria-label={t('translate.collapse')}
            title={t('translate.collapse')}
          >
            <ChevronUp size={14} strokeWidth={1.5} />
          </IconButton>
        )}
      </div>
    </div>
  )
}
