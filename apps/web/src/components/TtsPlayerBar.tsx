import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Pause, Play, Square, Volume2 } from 'lucide-react'
import { pauseSpeech, resumeSpeech, stopSpeech, useSpeechState } from '../lib/speech'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { cn } from '../lib/utils'
import { IconButton } from '../design-system'

/** Subtle floating status bar shown while Web Speech synthesis is reading an article aloud. */
export function TtsPlayerBar() {
  const t = useT()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const speech = useSpeechState()
  const toast = useAppStore((state) => state.toast)
  const lastErrorRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!speech.error) {
      lastErrorRef.current = undefined
      return
    }
    if (lastErrorRef.current === speech.error) return
    lastErrorRef.current = speech.error
    toast(speech.error === 'unsupported' ? t('tts.unsupported') : t('tts.error'), 'error')
  }, [speech.error, toast, t])

  if (speech.status !== 'playing' && speech.status !== 'paused') return null

  const paused = speech.status === 'paused'
  const readingArticle = Boolean(searchParams.get('a'))

  return (
    <div
      role="region"
      aria-label={paused ? t('tts.paused') : t('tts.playing')}
      className={cn(
        'fixed right-4 z-[var(--z-nav)] flex max-w-[min(340px,calc(100vw-32px))] items-center gap-2 rounded-lg border border-line bg-elevated py-2 pl-3 pr-2 shadow-md animate-pop-in lg:bottom-6 lg:right-6',
        readingArticle
          ? 'bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+12px)]'
          : 'bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+12px)] sm:bottom-6',
      )}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
        <Volume2 size={15} strokeWidth={1.5} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-2xs font-medium text-subtle">{paused ? t('tts.paused') : t('tts.playing')}</div>
        <button
          type="button"
          onClick={() => {
            if (speech.articleId) navigate(`/?a=${encodeURIComponent(speech.articleId)}`)
          }}
          title={speech.articleTitle || t('reader.untitled')}
          className="block max-w-full truncate rounded-xs text-left text-xs font-medium text-fg transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {speech.articleTitle || t('reader.untitled')}
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <IconButton
          size="sm"
          onClick={paused ? resumeSpeech : pauseSpeech}
          aria-label={paused ? t('tts.resume') : t('tts.pause')}
          title={paused ? t('tts.resume') : t('tts.pause')}
        >
          {paused ? (
            <Play size={13} strokeWidth={1.5} fill="currentColor" />
          ) : (
            <Pause size={13} strokeWidth={1.5} />
          )}
        </IconButton>
        <IconButton
          size="sm"
          tone="accent"
          onClick={stopSpeech}
          aria-label={t('actions.stopListening')}
          title={t('actions.stopListening')}
        >
          <Square size={12} strokeWidth={1.5} fill="currentColor" />
        </IconButton>
      </div>
    </div>
  )
}
