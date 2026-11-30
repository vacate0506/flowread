import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Copy, Languages, RotateCcw, Sparkles, Square, Trash2 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { SummaryMode } from '@flowread/shared'
import type { Article } from '../types'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { cn, copyText } from '../lib/utils'
import { languageLabel } from '../lib/languages'
import { Button, IconButton, SegmentedControl, Select, Spinner } from '../design-system'

const MODES: SummaryMode[] = ['tldr', 'key-points', 'detailed']
const TRANSLATE_CODES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'fr', 'de', 'es']

interface AiSummaryPanelProps {
  article: Article
  open: boolean
  onToggle: () => void
}

export function AiSummaryPanel({ article, open, onToggle }: AiSummaryPanelProps) {
  const t = useT()
  const ai = useAppStore((state) => state.ai)
  const summarize = useAppStore((state) => state.summarize)
  const stopSummary = useAppStore((state) => state.stopSummary)
  const toast = useAppStore((state) => state.toast)
  const [mode, setMode] = useState<SummaryMode>(article.aiSummary?.mode ?? 'key-points')

  const active = ai.articleId === article.id
  const running = active && ai.status === 'running'
  const error = active && ai.status === 'error' ? ai.error : undefined
  const cached = article.aiSummary
  const text = active ? ai.text : cached && cached.mode === mode ? cached.text : ''
  const hasText = Boolean(text.trim())
  const model = active ? ai.model : cached?.model

  useEffect(() => {
    setMode(article.aiSummary?.mode ?? 'key-points')
  }, [article.id, article.aiSummary?.mode])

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
    void summarize(article.id, nextMode)
  }

  const onSelectMode = (nextMode: SummaryMode): void => {
    setMode(nextMode)
    if (running) return
    if (article.aiSummary?.mode !== nextMode) void summarize(article.id, nextMode)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        className="group mt-4 flex w-full items-center gap-2.5 rounded-lg border border-dashed border-line-strong px-3.5 py-2.5 text-left transition-colors hover:border-accent/45 hover:bg-accent-soft/40"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
          <Sparkles size={14} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-fg">{cached ? t('ai.cached') : t('ai.title')}</span>
          <span className="line-clamp-1 text-xs text-muted">
            {cached ? cached.text.replace(/[#*>]/g, '').slice(0, 90) : t('ai.empty')}
          </span>
        </span>
        <ChevronDown size={14} className="shrink-0 text-subtle transition-transform group-hover:text-fg" />
      </button>
    )
  }

  return (
    <section className="relative mt-4 overflow-hidden rounded-lg border border-accent/25 bg-surface">
      <div className="accent-gradient absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="relative">
        <header className="flex flex-wrap items-center gap-2 px-3.5 pb-2 pt-3">
          <Sparkles size={14} className="shrink-0 text-accent" />
          <span className="text-sm font-semibold tracking-tight text-fg">{t('ai.title')}</span>
          <SegmentedControl
            size="sm"
            className="ml-1"
            value={mode}
            onChange={onSelectMode}
            options={MODES.map((candidate) => ({ value: candidate, label: modeLabels[candidate] }))}
          />
          <div className="ml-auto flex items-center gap-0.5">
            {hasText && !running && (
              <IconButton
                size="sm"
                onClick={async () => {
                  if (await copyText(text)) toast(t('ai.copied'), 'success')
                }}
                title={t('ai.copy')}
                aria-label={t('ai.copy')}
              >
                <Copy size={14} />
              </IconButton>
            )}
            {running ? (
              <IconButton
                size="sm"
                tone="accent"
                onClick={stopSummary}
                title={t('ai.stopped')}
                aria-label={t('ai.stopped')}
              >
                <Square size={12} fill="currentColor" />
              </IconButton>
            ) : (
              <IconButton
                size="sm"
                onClick={() => run(mode)}
                title={t('ai.regenerate')}
                aria-label={t('ai.regenerate')}
              >
                <RotateCcw size={14} />
              </IconButton>
            )}
            <IconButton size="sm" onClick={onToggle} aria-label={t('common.close')}>
              <ChevronDown size={14} className="rotate-180" />
            </IconButton>
          </div>
        </header>

        <div className="px-4 pb-3" aria-live="polite">
          {running && !hasText && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Spinner size={14} className="text-accent" />
              {t('ai.thinking')}
            </div>
          )}

          {hasText && (
            <div className={cn('ai-markdown', running && 'stream-caret')}>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
            </div>
          )}

          {!running && !hasText && !error && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted">{t('ai.empty')}</p>
              <Button variant="primary" size="sm" onClick={() => run(mode)} leftIcon={<Sparkles size={12} />}>
                {t('ai.generate')}
              </Button>
            </div>
          )}

          {error && (
            <div className="flex flex-wrap items-center gap-2 rounded-md bg-danger-soft px-3 py-2 text-xs text-danger">
              <span className="min-w-0 flex-1">{error}</span>
              <Button variant="outline" size="sm" onClick={() => run(mode)}>
                {t('common.retry')}
              </Button>
            </div>
          )}

          {(hasText || cached) && !running && (
            <div className="mt-2 text-xs text-subtle">{model ? t('ai.disclaimer', { model }) : ''}</div>
          )}
        </div>
      </div>
    </section>
  )
}

interface TranslationBarProps {
  article: Article
  translatable: boolean
  onTranslate: (language: string, mode: 'bilingual' | 'translated') => void
  onClear: (language: string) => void
}

export function TranslationBar({ article, translatable, onTranslate, onClear }: TranslationBarProps) {
  const t = useT()
  const translate = useAppStore((state) => state.translate)
  const setTranslateMode = useAppStore((state) => state.setTranslateMode)
  const defaultLanguage = useAppStore((state) => state.settings.targetLanguage)
  const active = translate.articleId === article.id
  const [language, setLanguage] = useState(active ? translate.targetLanguage : defaultLanguage)

  const available = article.translations?.[language]
  const running = active && translate.status === 'running' && translate.targetLanguage === language
  const done = active ? translate.doneBlocks : Object.keys(available?.blocks ?? {}).length
  const total = active ? translate.totalBlocks : Object.keys(available?.blocks ?? {}).length
  const hasTranslation = Boolean(available && Object.keys(available.blocks).length > 0) || running

  useEffect(() => {
    if (active) setLanguage(translate.targetLanguage)
  }, [active, translate.targetLanguage])

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2">
      <Languages size={14} className="text-accent" />
      <span className="text-sm font-semibold text-fg">{t('translate.title')}</span>
      <Select
        size="sm"
        value={language}
        onChange={(event) => setLanguage(event.target.value)}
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
          value={translate.mode}
          onChange={(mode) => setTranslateMode(mode)}
          options={[
            { value: 'bilingual', label: t('translate.bilingual') },
            { value: 'translated', label: t('translate.only') },
          ]}
        />
      )}

      {running && (
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <Spinner size={12} className="text-accent" />
          {t('translate.progress', { done, total })}
        </span>
      )}
      {active && translate.status === 'error' && (
        <span className="min-w-0 flex-1 truncate text-xs text-danger">{translate.error}</span>
      )}

      <div className="ml-auto flex items-center gap-1.5">
        {!translatable && <span className="text-xs text-subtle">{t('translate.noBlocks')}</span>}
        {translatable && !running && (
          <Button variant="primary" size="sm" onClick={() => onTranslate(language, translate.mode)}>
            {hasTranslation ? t('translate.retry') : t('translate.start')}
          </Button>
        )}
        {hasTranslation && !running && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onClear(language)}
            leftIcon={<Trash2 size={12} />}
            className="text-subtle hover:text-danger"
          >
            {t('translate.clear')}
          </Button>
        )}
      </div>
    </div>
  )
}
