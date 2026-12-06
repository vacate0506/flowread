import { memo, useMemo, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Headphones,
  Languages,
  MoreHorizontal,
  SearchX,
  Star,
  TextQuote,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { Article, Feed } from '../types'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { usePlatform } from '../platform'
import { cn, copyText, formatRelativeTime, imageProxyUrl } from '../lib/utils'
import { toggleSpeech, useSpeechState } from '../lib/speech'
import { groupArticles, GROUP_ORDER } from '../lib/selectors'
import { Button, ContextMenu, EmptyState, IconButton, type ContextMenuSection } from '../design-system'
import { FeedIcon } from './FeedIcon'
import { ArticleSummaryCard } from './ArticleSummaryCard'

interface ArticleListProps {
  articles: Article[]
  feeds: Feed[]
  selectedId: string | null
  view: 'card' | 'compact'
  onSelect: (articleId: string) => void
  onOpenTranslate?: (articleId: string) => void
  hasFeeds: boolean
  hasQuery?: boolean
  unreadOnly?: boolean
  onClearSearch?: () => void
  onShowAll?: () => void
  onAddFeed: () => void
}

export function ArticleList({
  articles,
  feeds,
  selectedId,
  view,
  onSelect,
  onOpenTranslate,
  hasFeeds,
  hasQuery = false,
  unreadOnly = false,
  onClearSearch,
  onShowAll,
  onAddFeed,
}: ArticleListProps) {
  const t = useT()
  const speech = useSpeechState()
  const feedMap = useMemo(() => new Map(feeds.map((feed) => [feed.id, feed])), [feeds])
  const groups = useMemo(() => groupArticles(articles), [articles])
  const speakingArticleId =
    speech.status === 'playing' || speech.status === 'paused' ? speech.articleId : undefined

  if (articles.length === 0) {
    const emptyAction =
      hasQuery && onClearSearch && unreadOnly && onShowAll ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="outline" size="sm" onClick={onClearSearch}>
            {t('list.clearSearch')}
          </Button>
          <Button variant="outline" size="sm" onClick={onShowAll}>
            {t('list.showAll')}
          </Button>
        </div>
      ) : hasQuery && onClearSearch ? (
        <Button variant="outline" size="sm" onClick={onClearSearch}>
          {t('list.clearSearch')}
        </Button>
      ) : unreadOnly && onShowAll ? (
        <Button variant="outline" size="sm" onClick={onShowAll}>
          {t('list.showAll')}
        </Button>
      ) : undefined

    return hasFeeds ? (
      <EmptyState
        icon={<SearchX size={18} strokeWidth={1.5} />}
        title={t('list.noResult.title')}
        description={t('list.noResult.desc')}
        action={emptyAction}
      />
    ) : (
      <EmptyState
        icon={<BookOpen size={18} strokeWidth={1.5} />}
        title={t('list.empty.title')}
        description={t('list.empty.desc')}
        action={
          <Button variant="primary" size="sm" onClick={onAddFeed}>
            {t('welcome.add')}
          </Button>
        }
      />
    )
  }

  return (
    <div className="pb-24 sm:pb-8">
      {GROUP_ORDER.filter((key) => groups.some((group) => group.key === key)).map((key) => {
        const group = groups.find((candidate) => candidate.key === key)
        if (!group) return null
        return (
          <div key={key}>
            <h2 className="sticky top-0 z-[var(--z-sticky)] border-b border-line bg-bg px-4 py-2 text-xs font-medium text-subtle">
              {t(`list.group.${key}`)}
            </h2>
            {group.articles.map((article) => (
              <ArticleListItem
                key={article.id}
                article={article}
                feed={feedMap.get(article.feedId)}
                selected={article.id === selectedId}
                speaking={speakingArticleId === article.id}
                view={view}
                onSelect={onSelect}
                onOpenTranslate={onOpenTranslate}
              />
            ))}
          </div>
        )
      })}
    </div>
  )
}

interface ArticleListItemProps {
  article: Article
  feed?: Feed
  selected: boolean
  speaking: boolean
  view: 'card' | 'compact'
  onSelect: (articleId: string) => void
  onOpenTranslate?: (articleId: string) => void
}

export const ArticleListItem = memo(function ArticleListItem({
  article,
  feed,
  selected,
  speaking,
  view,
  onSelect,
  onOpenTranslate,
}: ArticleListItemProps) {
  const t = useT()
  const platform = usePlatform()
  const locale = useAppStore((state) => state.settings.locale)
  const apiBase = useAppStore((state) => state.settings.apiBase)
  const toggleStar = useAppStore((state) => state.toggleStar)
  const markRead = useAppStore((state) => state.markRead)
  const toast = useAppStore((state) => state.toast)

  const [imageFailed, setImageFailed] = useState(false)
  const [summaryAnchor, setSummaryAnchor] = useState<DOMRect | null>(null)
  const [touchMenuAnchor, setTouchMenuAnchor] = useState<DOMRect | null>(null)

  const compact = view === 'compact'
  const showImage = !compact && Boolean(article.imageUrl) && !imageFailed
  const hoverBarEnabled = platform.capabilities.hoverActionBar
  const hasSummary = Boolean(
    article.aiSummary || (article.aiSummaries && Object.keys(article.aiSummaries).length > 0),
  )

  const handleOpenTranslate = (): void => {
    if (onOpenTranslate) onOpenTranslate(article.id)
    else onSelect(article.id)
  }

  const handleListen = (): void => {
    if (!toggleSpeech(article)) {
      toast(t('tts.unsupported'), 'info')
    }
  }

  const touchActionSections: ContextMenuSection[] = [
    {
      items: [
        {
          id: 'summary',
          label: t('actions.summary'),
          icon: <TextQuote size={16} strokeWidth={1.5} />,
          onSelect: () => {
            setSummaryAnchor(
              touchMenuAnchor ?? new DOMRect(16, window.innerHeight / 2, 1, 1),
            )
          },
        },
        {
          id: 'translate',
          label: t('actions.translate'),
          icon: <Languages size={16} strokeWidth={1.5} />,
          onSelect: handleOpenTranslate,
        },
        {
          id: 'listen',
          label: speaking ? t('actions.stopListening') : t('actions.listen'),
          icon: speaking ? <VolumeX size={16} strokeWidth={1.5} /> : <Volume2 size={16} strokeWidth={1.5} />,
          onSelect: handleListen,
        },
      ],
    },
    {
      items: [
        {
          id: 'star',
          label: article.starred ? t('reader.unstar') : t('reader.star'),
          icon: <Star size={16} strokeWidth={1.5} fill={article.starred ? 'currentColor' : 'none'} />,
          onSelect: () => void toggleStar(article.id),
        },
        {
          id: 'read',
          label: article.read ? t('actions.markUnread') : t('actions.markRead'),
          icon: article.read ? <Circle size={16} strokeWidth={1.5} /> : <CheckCircle2 size={16} strokeWidth={1.5} />,
          onSelect: () => void markRead(article.id, !article.read),
        },
      ],
    },
    {
      items: [
        {
          id: 'copy',
          label: t('actions.copyLink'),
          icon: <Copy size={16} strokeWidth={1.5} />,
          onSelect: () => {
            void copyText(article.link).then((ok) => {
              if (ok) toast(t('toast.copied'), 'success')
            })
          },
        },
        {
          id: 'open',
          label: t('actions.openNewWindow'),
          icon: <ExternalLink size={16} strokeWidth={1.5} />,
          onSelect: () => void platform.openExternal(article.link),
        },
      ],
    },
  ]

  return (
    <article
      data-article-id={article.id}
      className={cn(
        'article-row-auto group relative border-b border-line transition-colors',
        compact ? 'px-4 py-3' : 'px-4 py-4',
        selected ? 'bg-selected' : 'hover:bg-hover',
      )}
    >
      {selected && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[2px] bg-accent" />}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="relative mb-1.5 flex min-h-[24px] items-center gap-1.5 pr-1 text-xs text-subtle">
            {feed && <FeedIcon feed={feed} size={14} />}
            <span className="max-w-[44%] truncate">{feed?.title ?? ''}</span>
            <span aria-hidden="true">·</span>
            <time className="shrink-0 tabular-nums">
              {formatRelativeTime(article.publishedAt ?? article.savedAt, locale)}
            </time>
            {!article.read && (
              <>
                <span aria-hidden="true" className="ml-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <span className="sr-only">{t('a11y.unread')}</span>
              </>
            )}
            {article.starred && (
              <>
                <Star
                  size={12}
                  strokeWidth={1.5}
                  fill="currentColor"
                  aria-hidden="true"
                  className="shrink-0 text-accent"
                />
                <span className="sr-only">{t('a11y.starred')}</span>
              </>
            )}
            {hasSummary && (
              <span className="ml-auto shrink-0 rounded-xs border border-line bg-surface px-1.5 py-px font-mono text-2xs text-subtle">
                AI
              </span>
            )}
          </div>

          <h3
            className={cn(
              'leading-snug',
              compact ? 'line-clamp-1 text-sm' : 'line-clamp-2 text-base',
              selected || !article.read ? 'font-medium text-fg' : 'font-normal text-muted',
            )}
          >
            <button
              type="button"
              onClick={() => onSelect(article.id)}
              aria-current={selected ? 'true' : undefined}
              className="rounded-xs text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
            >
              {article.title}
            </button>
          </h3>

          {!compact && article.summary && (
            <p className="mt-1 line-clamp-2 pr-2 text-sm leading-relaxed text-muted">{article.summary}</p>
          )}
        </div>

        {showImage && (
          <img
            src={article.imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            onError={(event) => {
              const image = event.currentTarget
              if (image.dataset.proxied) {
                setImageFailed(true)
                return
              }
              image.dataset.proxied = '1'
              image.src = imageProxyUrl(article.imageUrl!, apiBase)
            }}
            className="h-16 w-16 shrink-0 rounded-md bg-hover object-cover"
          />
        )}

        <IconButton
          size="sm"
          aria-label={t('reader.more')}
          onClick={(event) => {
            event.stopPropagation()
            setTouchMenuAnchor(event.currentTarget.getBoundingClientRect())
          }}
          className={cn('relative z-[1] -mr-1 -mt-1 self-start', hoverBarEnabled && 'sm:hidden')}
        >
          <MoreHorizontal size={16} strokeWidth={1.5} />
        </IconButton>
      </div>

      {article.audioUrl && !compact && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-subtle">
          <Headphones size={14} strokeWidth={1.5} />
          <span>{t('list.podcast')}</span>
        </div>
      )}

      {/* Quiet 3-action hover bar anchored at the bottom-right of the card (after <h3> for clean Tab order) */}
      {hoverBarEnabled && (
        <div
          className={cn(
            'pointer-events-none absolute bottom-2 right-3 z-[1] hidden items-center gap-0.5 rounded-md border border-line px-0.5 py-px opacity-0 shadow-xs transition-opacity duration-[var(--duration-fast)]',
            'group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 sm:flex',
            selected ? 'bg-selected' : 'bg-surface',
          )}
        >
          <IconButton
            size="sm"
            active={hasSummary}
            className="h-6 w-6 min-h-0 min-w-0"
            aria-label={t('actions.summary')}
            title={t('actions.summary')}
            onClick={(event) => {
              event.stopPropagation()
              setSummaryAnchor(event.currentTarget.getBoundingClientRect())
            }}
          >
            <TextQuote size={14} strokeWidth={1.5} />
          </IconButton>
          <IconButton
            size="sm"
            pressed={article.starred}
            className="h-6 w-6 min-h-0 min-w-0"
            aria-label={article.starred ? t('reader.unstar') : t('reader.star')}
            title={article.starred ? t('reader.unstar') : t('reader.star')}
            onClick={(event) => {
              event.stopPropagation()
              void toggleStar(article.id)
            }}
          >
            <Star
              size={14}
              strokeWidth={1.5}
              fill={article.starred ? 'currentColor' : 'none'}
              className={cn(article.starred && 'text-accent')}
            />
          </IconButton>
          <IconButton
            size="sm"
            pressed={article.read}
            className="h-6 w-6 min-h-0 min-w-0"
            aria-label={article.read ? t('actions.markUnread') : t('actions.markRead')}
            title={article.read ? t('actions.markUnread') : t('actions.markRead')}
            onClick={(event) => {
              event.stopPropagation()
              void markRead(article.id, !article.read)
            }}
          >
            {article.read ? (
              <Circle size={14} strokeWidth={1.5} />
            ) : (
              <CheckCircle2 size={14} strokeWidth={1.5} />
            )}
          </IconButton>
        </div>
      )}

      {summaryAnchor && (
        <ArticleSummaryCard
          article={article}
          feed={feed}
          anchor={summaryAnchor}
          onClose={() => setSummaryAnchor(null)}
          onOpenArticle={onSelect}
        />
      )}

      {touchMenuAnchor && (
        <ContextMenu
          open
          x={touchMenuAnchor.left - 180}
          y={touchMenuAnchor.bottom + 4}
          sections={touchActionSections}
          onClose={() => setTouchMenuAnchor(null)}
        />
      )}
    </article>
  )
})
