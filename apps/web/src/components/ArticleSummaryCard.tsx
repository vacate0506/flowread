import { lazy, Suspense, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ExternalLink, Settings, TextQuote, Volume2, VolumeX, X } from 'lucide-react'
import type { Article, Feed } from '../types'
import { useAppStore, aiNeedsKey } from '../lib/store'
import { useT } from '../lib/useT'
import { cn } from '../lib/utils'
import { toggleSpeech, useSpeechState } from '../lib/speech'
import { Button, FloatingPanel, IconButton, Spinner } from '../design-system'
import { FeedIcon } from './FeedIcon'

const MarkdownView = lazy(() => import('./MarkdownView'))

interface ArticleSummaryCardProps {
  article: Article
  feed?: Feed
  anchor: { left: number; top: number; right: number; bottom: number }
  onClose: () => void
  onOpenArticle?: (articleId: string) => void
}

/** Hover/sheet summary preview card: AI summary + listen + open the full article. */
export function ArticleSummaryCard({ article, feed, anchor, onClose, onOpenArticle }: ArticleSummaryCardProps) {
  const t = useT()
  const navigate = useNavigate()
  const location = useLocation()
  const ai = useAppStore((state) => state.ai)
  const summarize = useAppStore((state) => state.summarize)
  const settings = useAppStore((state) => state.settings)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const toast = useAppStore((state) => state.toast)
  const speech = useSpeechState()
  const requested = useRef(false)

  const active = ai.articleId === article.id
  const running = active && ai.status === 'running'
  const error = active && ai.status === 'error' ? ai.error : undefined
  const cachedSummary = article.aiSummary ?? Object.values(article.aiSummaries ?? {}).find(Boolean)
  const text = (active ? ai.text : '') || cachedSummary?.text || ''
  const needsKey = !settings.ai.baseUrl.trim() || !settings.ai.model.trim() || aiNeedsKey(settings.ai)
  const speaking =
    speech.articleId === article.id && (speech.status === 'playing' || speech.status === 'paused')

  const statusAnnouncement = running
    ? t('ai.statusStarted')
    : active && ai.status === 'done'
      ? t('ai.statusDone')
      : error
        ? `${t('ai.error')}: ${error}`
        : ''

  useEffect(() => {
    if (requested.current) return
    if (text || running || error || needsKey) return
    requested.current = true
    void summarize(article.id, cachedSummary?.mode ?? 'key-points')
  }, [article.id, cachedSummary?.mode, error, needsKey, running, summarize, text])

  const openArticle = (): void => {
    onClose()
    if (onOpenArticle) {
      onOpenArticle(article.id)
      return
    }
    const params = new URLSearchParams(location.search)
    params.set('a', article.id)
    navigate({ pathname: location.pathname, search: params.toString() })
  }

  return (
    <FloatingPanel
      open
      x={anchor.left - 36}
      y={anchor.bottom + 8}
      width={396}
      ariaLabel={`${t('ai.title')} — ${article.title}`}
      onClose={onClose}
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-3">
        {feed && <FeedIcon feed={feed} size={16} />}
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-muted">{feed?.title ?? ''}</span>
        <IconButton size="sm" onClick={onClose} aria-label={t('common.close')}>
          <X size={16} strokeWidth={1.5} />
        </IconButton>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-busy={running}>
        <span className="sr-only" role="status" aria-live="polite">
          {statusAnnouncement}
        </span>

        <h3 className="line-clamp-2 text-md font-medium leading-snug text-fg">{article.title}</h3>

        <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted">
          <TextQuote size={14} strokeWidth={1.5} className="text-subtle" />
          {running ? t('summary.generating') : t('reader.ai')}
        </div>

        {running && !text && (
          <div className="mt-2 flex items-center gap-2 text-sm text-muted">
            <Spinner size={14} className="text-accent" />
            {t('summary.generating')}
          </div>
        )}

        {text && (
          <div className={cn('ai-markdown mt-1.5', running && 'stream-caret')}>
            <Suspense fallback={<div className="py-2 text-xs text-subtle">{t('common.loading')}</div>}>
              <MarkdownView content={text} />
            </Suspense>
          </div>
        )}

        {!text && !running && !error && !needsKey && (
          <p className="mt-2 text-sm text-muted">{t('summary.empty')}</p>
        )}

        {needsKey && !text && (
          <div className="mt-3 space-y-2 rounded-md bg-hover px-3 py-2.5 text-xs text-muted">
            <p className="font-medium text-fg">{t('ai.needConfig')}</p>
            <p className="leading-relaxed">{t('ai.configDesc')}</p>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Settings size={14} strokeWidth={1.5} />}
              onClick={() => {
                onClose()
                setSettingsOpen(true, 'settings-ai')
              }}
            >
              {t('summary.configure')}
            </Button>
          </div>
        )}

        {error && (
          <div role="alert" className="mt-2 space-y-2 rounded-md bg-danger-soft px-3 py-2 text-xs text-danger">
            <p className="break-words">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void summarize(article.id, cachedSummary?.mode ?? 'key-points')}
            >
              {t('summary.retry')}
            </Button>
          </div>
        )}

        {text && <p className="mt-2 text-xs text-subtle">{t('summary.note')}</p>}
      </div>

      <footer className="flex shrink-0 items-center gap-2 border-t border-line px-4 py-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            if (!toggleSpeech(article)) toast(t('tts.unsupported'), 'info')
          }}
          leftIcon={speaking ? <VolumeX size={16} strokeWidth={1.5} /> : <Volume2 size={16} strokeWidth={1.5} />}
          className={cn(speaking && 'text-accent')}
        >
          {speaking ? t('actions.stopListening') : t('actions.listen')}
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={openArticle}
          rightIcon={<ExternalLink size={14} strokeWidth={1.5} />}
          className="ml-auto"
        >
          {t('summary.openArticle')}
        </Button>
      </footer>
    </FloatingPanel>
  )
}
