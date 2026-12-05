import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Languages,
  LayoutList,
  MoreHorizontal,
  PanelLeftOpen,
  Star,
  TextQuote,
} from 'lucide-react'
import type { Article, Feed } from '../../types'
import { useT } from '../../lib/useT'
import { usePlatform } from '../../platform'
import { cn, copyText, formatFullDate, hostnameOf } from '../../lib/utils'
import { ContextMenu, IconButton, Spinner, type ContextMenuSection } from '../../design-system'
import { FeedIcon } from '../../components/FeedIcon'

export interface ReaderHeaderProps {
  article: Article
  feed?: Feed
  locale: string
  minutes: number
  aiOpen: boolean
  translateOpen: boolean
  hasAnyTranslation: boolean
  showSource: 'html' | 'extract'
  extracting: boolean
  onBack: () => void
  onShowSidebar?: () => void
  onShowList?: () => void
  onToggleAi: () => void
  onToggleTranslate: () => void
  onToggleStar: () => void
  onToggleRead: () => void
  onToggleSource: () => void
  onLoadFullText: () => void
  onCopied: () => void
}

export function ReaderHeader({
  article,
  feed,
  locale,
  minutes,
  aiOpen,
  translateOpen,
  hasAnyTranslation,
  showSource,
  extracting,
  onBack,
  onShowSidebar,
  onShowList,
  onToggleAi,
  onToggleTranslate,
  onToggleStar,
  onToggleRead,
  onToggleSource,
  onLoadFullText,
  onCopied,
}: ReaderHeaderProps) {
  const t = useT()
  const platform = usePlatform()
  const [menuAnchor, setMenuAnchor] = useState<DOMRect | null>(null)

  const menuSections: ContextMenuSection[] = [
    {
      items: [
        {
          id: 'read',
          icon: article.read ? <ArrowLeft size={16} strokeWidth={1.5} /> : <Check size={16} strokeWidth={1.5} />,
          label: article.read ? t('reader.markUnread') : t('reader.markRead'),
          onSelect: onToggleRead,
        },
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
    <header className="app-safe-top sticky top-0 z-[var(--z-header)] flex h-[var(--header-height)] shrink-0 items-center gap-2 border-b border-line bg-bg px-4">
      <IconButton size="md" onClick={onBack} className="lg:hidden" aria-label={t('reader.back')}>
        <ArrowLeft size={18} strokeWidth={1.5} />
      </IconButton>
      {onShowSidebar && (
        <IconButton
          size="md"
          onClick={onShowSidebar}
          className="hidden lg:inline-flex"
          aria-label={t('layout.showSidebar')}
          title={t('layout.showSidebar')}
        >
          <PanelLeftOpen size={16} strokeWidth={1.5} />
        </IconButton>
      )}
      {onShowList && (
        <IconButton
          size="md"
          onClick={onShowList}
          className="hidden lg:inline-flex"
          aria-label={t('layout.showList')}
          title={t('layout.showList')}
        >
          <LayoutList size={16} strokeWidth={1.5} />
        </IconButton>
      )}
      {feed && <FeedIcon feed={feed} size={18} />}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-fg">{feed?.title ?? hostnameOf(article.link)}</div>
        <div className="truncate text-xs tabular-nums text-subtle">
          {formatFullDate(article.publishedAt ?? article.savedAt, locale)} · {t('reader.readingTime', { n: minutes })}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleAi}
          className={cn(
            'hidden h-8 items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors lg:inline-flex',
            aiOpen ? 'bg-active text-fg' : 'text-muted hover:bg-hover hover:text-fg',
          )}
          data-active={aiOpen || undefined}
          aria-pressed={aiOpen}
          title={t('reader.ai')}
        >
          <TextQuote size={16} strokeWidth={1.5} />
          <span>{t('reader.aiShort')}</span>
        </button>
        <IconButton
          size="md"
          onClick={onToggleTranslate}
          active={translateOpen || hasAnyTranslation}
          className="hidden lg:inline-flex"
          title={t('reader.translate')}
          aria-label={t('reader.translate')}
        >
          <Languages size={16} strokeWidth={1.5} />
        </IconButton>
        <IconButton
          size="md"
          onClick={onToggleStar}
          active={article.starred}
          className="hidden lg:inline-flex"
          title={article.starred ? t('reader.unstar') : t('reader.star')}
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
