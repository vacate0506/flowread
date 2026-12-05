import { memo, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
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
  Share2,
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
  hasFeeds: boolean
  onAddFeed: () => void
}

export function ArticleList({ articles, feeds, selectedId, view, onSelect, hasFeeds, onAddFeed }: ArticleListProps) {
  const t = useT()
  const speech = useSpeechState()
  const feedMap = useMemo(() => new Map(feeds.map((feed) => [feed.id, feed])), [feeds])
  const groups = useMemo(() => groupArticles(articles), [articles])
  const speakingArticleId = speech.status === 'playing' ? speech.articleId : undefined

  if (articles.length === 0) {
    return hasFeeds ? (
      <EmptyState
        icon={<SearchX size={18} strokeWidth={1.5} />}
        title={t('list.noResult.title')}
        description={t('list.noResult.desc')}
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
            <div className="sticky top-0 z-[var(--z-sticky)] border-b border-line bg-bg px-4 py-2 text-xs font-medium text-subtle">
              {t(`list.group.${key}`)}
            </div>
            {group.articles.map((article) => (
              <ArticleListItem
                key={article.id}
                article={article}
                feed={feedMap.get(article.feedId)}
                selected={article.id === selectedId}
                speaking={speakingArticleId === article.id}
                view={view}
                onSelect={onSelect}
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
}

export const ArticleListItem = memo(function ArticleListItem({
  article,
  feed,
  selected,
  speaking,
  view,
  onSelect,
}: ArticleListItemProps) {
  const t = useT()
  const platform = usePlatform()
  const navigate = useNavigate()
  const location = useLocation()
  const locale = useAppStore((state) => state.settings.locale)
  const apiBase = useAppStore((state) => state.settings.apiBase)
  const toggleStar = useAppStore((state) => state.toggleStar)
  const markRead = useAppStore((state) => state.markRead)
  const toast = useAppStore((state) => state.toast)

  const [imageFailed, setImageFailed] = useState(false)
  const [summaryAnchor, setSummaryAnchor] = useState<DOMRect | null>(null)
  const [shareAnchor, setShareAnchor] = useState<DOMRect | null>(null)
  const [touchMenuAnchor, setTouchMenuAnchor] = useState<DOMRect | null>(null)

  const compact = view === 'compact'
  const showImage = !compact && Boolean(article.imageUrl) && !imageFailed
  const hoverBarEnabled = platform.capabilities.hoverActionBar

  const openArticleWith = (param?: 'translate'): void => {
    const params = new URLSearchParams(location.search)
    params.set('a', article.id)
    if (param) params.set(param, '1')
    navigate({ pathname: location.pathname, search: params.toString() })
  }

  const shareSections: ContextMenuSection[] = [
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
          onSelect: () => openArticleWith('translate'),
        },
        {
          id: 'listen',
          label: speaking ? t('actions.stopListening') : t('actions.listen'),
          icon: speaking ? <VolumeX size={16} strokeWidth={1.5} /> : <Volume2 size={16} strokeWidth={1.5} />,
          onSelect: () => toggleSpeech(article),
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
    ...shareSections,
  ]

  return (
    <article
      tabIndex={0}
      onClick={() => onSelect(article.id)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(article.id)
        }
      }}
      className={cn(
        'article-row-auto group relative cursor-pointer border-b border-line transition-colors',
        compact ? 'px-4 py-3' : 'px-4 py-4',
        selected ? 'bg-selected' : 'hover:bg-hover',
      )}
      aria-current={selected ? 'true' : undefined}
    >
      {selected && <span className="absolute inset-y-0 left-0 w-[2px] bg-accent" />}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-1.5 text-xs text-subtle">
            {feed && <FeedIcon feed={feed} size={14} />}
            <span className="max-w-[44%] truncate">{feed?.title ?? ''}</span>
            <span aria-hidden="true">·</span>
            <time className="shrink-0 tabular-nums">
              {formatRelativeTime(article.publishedAt ?? article.savedAt, locale)}
            </time>
            {!article.read && <span className="ml-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
            {article.starred && (
              <Star size={12} strokeWidth={1.5} fill="currentColor" className="shrink-0 text-muted" />
            )}
            {article.aiSummary && (
              <span className="ml-auto shrink-0 rounded-xs border border-line bg-surface px-1.5 py-px font-mono text-2xs text-subtle">
                AI
              </span>
            )}
          </div>
          <h3
            className={cn(
              'leading-snug',
              compact ? 'line-clamp-1 text-sm' : 'line-clamp-2 text-base',
              article.read ? 'font-normal text-muted' : 'font-medium text-fg',
            )}
          >
            {article.title}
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
        {!hoverBarEnabled && (
          <IconButton
            size="sm"
            aria-label={t('reader.more')}
            onClick={(event) => {
              event.stopPropagation()
              setTouchMenuAnchor(event.currentTarget.getBoundingClientRect())
            }}
            className="-mr-1 -mt-1 self-start"
          >
            <MoreHorizontal size={16} strokeWidth={1.5} />
          </IconButton>
        )}
      </div>

      {article.audioUrl && !compact && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-subtle">
          <Headphones size={14} strokeWidth={1.5} />
          <span>{t('list.podcast')}</span>
        </div>
      )}

      {/* Fine-pointer hover quick-action bar */}
      {hoverBarEnabled && (
        <div
          className={cn(
            'pointer-events-none absolute bottom-2 right-2 z-[var(--z-sticky)] hidden items-center gap-0.5 rounded-md border border-line bg-elevated p-1 opacity-0 shadow-sm',
            'transition-opacity duration-[var(--duration-fast)] group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 sm:flex',
          )}
          onClick={(event) => event.stopPropagation()}
        >
          <ToolButton
            label={t('actions.summary')}
            active={Boolean(article.aiSummary)}
            onClick={(event) => setSummaryAnchor(event.currentTarget.getBoundingClientRect())}
          >
            <TextQuote size={16} strokeWidth={1.5} />
          </ToolButton>
          <ToolButton label={t('actions.translate')} onClick={() => openArticleWith('translate')}>
            <Languages size={16} strokeWidth={1.5} />
          </ToolButton>
          <ToolButton
            label={speaking ? t('actions.stopListening') : t('actions.listen')}
            active={speaking}
            onClick={() => toggleSpeech(article)}
          >
            {speaking ? <VolumeX size={16} strokeWidth={1.5} /> : <Volume2 size={16} strokeWidth={1.5} />}
          </ToolButton>
          <ToolButton
            label={t('actions.share')}
            onClick={(event) => setShareAnchor(event.currentTarget.getBoundingClientRect())}
          >
            <Share2 size={16} strokeWidth={1.5} />
          </ToolButton>
          <span className="mx-1 h-4 w-px bg-line" />
          <ToolButton
            label={article.starred ? t('reader.unstar') : t('reader.star')}
            active={article.starred}
            onClick={() => void toggleStar(article.id)}
          >
            <Star size={16} strokeWidth={1.5} fill={article.starred ? 'currentColor' : 'none'} />
          </ToolButton>
          <ToolButton
            label={article.read ? t('actions.markUnread') : t('actions.markRead')}
            active={article.read}
            onClick={() => void markRead(article.id, !article.read)}
          >
            {article.read ? <Circle size={16} strokeWidth={1.5} /> : <CheckCircle2 size={16} strokeWidth={1.5} />}
          </ToolButton>
        </div>
      )}

      {summaryAnchor && (
        <ArticleSummaryCard
          article={article}
          feed={feed}
          anchor={summaryAnchor}
          onClose={() => setSummaryAnchor(null)}
        />
      )}

      {shareAnchor && (
        <ContextMenu
          open
          x={shareAnchor.left}
          y={shareAnchor.bottom + 6}
          sections={shareSections}
          onClose={() => setShareAnchor(null)}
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

function ToolButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onClick(event)
      }}
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded-xs text-subtle transition-colors',
        'hover:bg-hover hover:text-fg',
        active && 'bg-active text-fg hover:bg-active hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}
