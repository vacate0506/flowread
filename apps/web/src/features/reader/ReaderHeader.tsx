import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  Circle,
  Copy,
  ExternalLink,
  FileText,
  Languages,
  MoreHorizontal,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Star,
  TextQuote,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { Article, Feed } from '../../types'
import { useT } from '../../lib/useT'
import { usePlatform } from '../../platform'
import { cn, copyText, formatDate, formatFullDate, hostnameOf } from '../../lib/utils'
import { Button, ContextMenu, IconButton, Spinner, type ContextMenuSection } from '../../design-system'
import { FeedIcon } from '../../components/FeedIcon'

export interface ReaderHeaderProps {
  article: Article
  feed?: Feed
  locale: string
  aiOpen: boolean
  hasCachedSummary?: boolean
  translateOpen: boolean
  hasAnyTranslation: boolean
  speaking?: boolean
  showSource: 'html' | 'extract'
  extracting: boolean
  listHidden?: boolean
  onBack: () => void
  onShowSidebar?: () => void
  onToggleList?: () => void
  onToggleAi: () => void
  onToggleTranslate: () => void
  onToggleStar: () => void
  onToggleRead: () => void
  onListen?: () => void
  onToggleSource: () => void
  onLoadFullText: () => void
  onCopied: () => void
}

export function ReaderHeader({
  article,
  feed,
  locale,
  aiOpen,
  hasCachedSummary = false,
  translateOpen,
  hasAnyTranslation,
  speaking = false,
  showSource,
  extracting,
  listHidden = false,
  onBack,
  onShowSidebar,
  onToggleList,
  onToggleAi,
  onToggleTranslate,
  onToggleStar,
  onToggleRead,
  onListen,
  onToggleSource,
  onLoadFullText,
  onCopied,
}: ReaderHeaderProps) {
  const t = useT()
  const platform = usePlatform()
  const [menuAnchor, setMenuAnchor] = useState<DOMRect | null>(null)
  const timestamp = article.publishedAt ?? article.savedAt
  const showHints = platform.capabilities.keyboardShortcuts

  const menuSections: ContextMenuSection[] = [
    {
      items: [
        {
          id: 'read',
          icon: article.read ? <Circle size={15} strokeWidth={1.5} /> : <Check size={16} strokeWidth={1.5} />,
          label: article.read ? t('reader.markUnread') : t('reader.markRead'),
          onSelect: onToggleRead,
        },
        ...(onListen
          ? [
              {
                id: 'listen',
                icon: speaking ? <VolumeX size={16} strokeWidth={1.5} /> : <Volume2 size={16} strokeWidth={1.5} />,
                label: speaking ? t('actions.stopListening') : t('actions.listen'),
                onSelect: onListen,
              },
            ]
          : []),
        {
          id: 'copy',
          icon: <Copy size={16} strokeWidth={1.5} />,
          label: t('reader.copyLink'),
          onSelect: () => {
            void copyText(article.link).then((ok) => {
              if (ok) onCopied()
            })
          },
        },
        {
          id: 'original',
          icon: <ExternalLink size={16} strokeWidth={1.5} />,
          label: t('reader.openOriginal'),
          onSelect: () => void platform.openExternal(article.link),
        },
      ],
    },
    {
      items: [
        article.extractedHtml
          ? {
              id: 'source',
              icon: <FileText size={16} strokeWidth={1.5} />,
              label: showSource === 'extract' ? t('reader.fullText.useExcerpt') : t('reader.fullText.loaded'),
              onSelect: onToggleSource,
            }
          : {
              id: 'extract',
              icon: extracting ? <Spinner size={14} /> : <FileText size={16} strokeWidth={1.5} />,
              label: extracting ? t('reader.fullText.loading') : t('reader.fullText.load'),
              disabled: extracting,
              onSelect: onLoadFullText,
            },
      ],
    },
  ]

  return (
    <header className="app-safe-top sticky top-0 z-[var(--z-header)] shrink-0 border-b border-line bg-bg">
      <div className="flex min-h-[var(--header-height)] items-center justify-between gap-2 px-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <IconButton size="md" onClick={onBack} className="lg:hidden" aria-label={t('reader.back')}>
            <ArrowLeft size={18} strokeWidth={1.5} />
          </IconButton>
          {onShowSidebar && (
            <IconButton
              size="md"
              onClick={onShowSidebar}
              className="hidden lg:inline-flex"
              aria-label={t('layout.showSidebar')}
              title={showHints ? `${t('layout.showSidebar')} ([)` : t('layout.showSidebar')}
            >
              <PanelLeft size={16} strokeWidth={1.5} />
            </IconButton>
          )}
          {onToggleList && (
            <IconButton
              size="md"
              onClick={onToggleList}
              className="hidden lg:inline-flex"
              aria-label={listHidden ? t('layout.showList') : t('layout.hideList')}
              title={
                showHints
                  ? `${listHidden ? t('layout.showList') : t('layout.hideList')} (])`
                  : listHidden
                    ? t('layout.showList')
                    : t('layout.hideList')
              }
            >
              {listHidden ? (
                <PanelLeftOpen size={16} strokeWidth={1.5} />
              ) : (
                <PanelLeftClose size={16} strokeWidth={1.5} />
              )}
            </IconButton>
          )}
          {feed && <FeedIcon feed={feed} size={18} />}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-fg">{feed?.title ?? hostnameOf(article.link)}</div>
            <div className="truncate text-xs tabular-nums text-subtle">
              <span className="sm:hidden">{formatDate(timestamp, locale)}</span>
              <span className="hidden sm:inline">{formatFullDate(timestamp, locale)}</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleAi}
            aria-pressed={aiOpen}
            data-active={aiOpen || undefined}
            title={showHints ? `${t('reader.ai')} (A)` : t('reader.ai')}
            leftIcon={<TextQuote size={16} strokeWidth={1.5} />}
            className={cn(
              'hidden h-8 px-2.5 lg:inline-flex',
              aiOpen ? 'bg-active text-fg hover:bg-active' : 'text-muted hover:text-fg',
            )}
          >
            <span>{t('reader.aiShort')}</span>
            {hasCachedSummary && (
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            )}
          </Button>
          <IconButton
            size="md"
            onClick={onToggleTranslate}
            pressed={translateOpen || hasAnyTranslation}
            className="hidden lg:inline-flex"
            title={showHints ? `${t('reader.translate')} (T)` : t('reader.translate')}
            aria-label={t('reader.translate')}
          >
            <Languages size={16} strokeWidth={1.5} />
          </IconButton>
          <IconButton
            size="md"
            onClick={onToggleStar}
            pressed={article.starred}
            className="hidden lg:inline-flex"
            title={
              showHints
                ? `${article.starred ? t('reader.unstar') : t('reader.star')} (S)`
                : article.starred
                  ? t('reader.unstar')
                  : t('reader.star')
            }
            aria-label={article.starred ? t('reader.unstar') : t('reader.star')}
          >
            <Star
              size={16}
              strokeWidth={1.5}
              fill={article.starred ? 'currentColor' : 'none'}
              className={cn(article.starred && 'text-accent')}
            />
          </IconButton>
          <IconButton
            size="md"
            onClick={(event) => setMenuAnchor(event.currentTarget.getBoundingClientRect())}
            aria-label={t('reader.more')}
            aria-expanded={Boolean(menuAnchor)}
          >
            <MoreHorizontal size={16} strokeWidth={1.5} />
          </IconButton>
        </div>
      </div>

      {menuAnchor && (
        <ContextMenu
          open
          x={menuAnchor.right - 240}
          y={menuAnchor.bottom + 6}
          sections={menuSections}
          onClose={() => setMenuAnchor(null)}
        />
      )}
    </header>
  )
}
