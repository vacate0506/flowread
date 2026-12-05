import { ChevronLeft, ChevronRight, Languages, Star, TextQuote } from 'lucide-react'
import { useT } from '../../lib/useT'
import { cn } from '../../lib/utils'

export interface ReaderMobileBarProps {
  hasPrev: boolean
  hasNext: boolean
  aiActive: boolean
  translateActive: boolean
  starred: boolean
  onPrev?: () => void
  onNext?: () => void
  onToggleAi: () => void
  onToggleTranslate: () => void
  onToggleStar: () => void
}

/**
 * Thumb-friendly bottom toolbar for mobile/tablet readers (< lg).
 * Places Previous/Next article navigation alongside Summary, Translate, and Star.
 */
export function ReaderMobileBar({
  hasPrev,
  hasNext,
  aiActive,
  translateActive,
  starred,
  onPrev,
  onNext,
  onToggleAi,
  onToggleTranslate,
  onToggleStar,
}: ReaderMobileBarProps) {
  const t = useT()

  return (
    <nav
      aria-label="Article actions"
      className="app-safe-bottom z-[var(--z-nav)] shrink-0 border-t border-line bg-surface px-1 py-1 lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-stretch">
        <BarButton
          icon={<ChevronLeft size={18} strokeWidth={1.5} />}
          label={t('reader.prev')}
          disabled={!hasPrev}
          onClick={onPrev}
        />
        <BarButton
          icon={<TextQuote size={18} strokeWidth={1.5} />}
          label={t('reader.aiShort')}
          active={aiActive}
          onClick={onToggleAi}
        />
        <BarButton
          icon={<Languages size={18} strokeWidth={1.5} />}
          label={t('reader.translate')}
          active={translateActive}
          onClick={onToggleTranslate}
        />
        <BarButton
          icon={
            <Star
              size={18}
              strokeWidth={1.5}
              fill={starred ? 'currentColor' : 'none'}
              className={cn(starred && 'text-accent')}
            />
          }
          label={starred ? t('reader.unstar') : t('reader.star')}
          active={starred}
          onClick={onToggleStar}
        />
        <BarButton
          icon={<ChevronRight size={18} strokeWidth={1.5} />}
          label={t('reader.next')}
          disabled={!hasNext}
          onClick={onNext}
        />
      </div>
    </nav>
  )
}

function BarButton({
  icon,
  label,
  active = false,
  disabled = false,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  active?: boolean
  disabled?: boolean
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active || undefined}
      aria-label={label}
      className={cn(
        'flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-md px-1 transition-colors',
        'active:not-disabled:bg-active disabled:cursor-not-allowed disabled:opacity-35',
        active ? 'text-fg' : 'text-muted',
      )}
    >
      <span
        className={cn(
          'flex h-7 w-12 items-center justify-center rounded-md transition-colors',
          active && 'bg-active',
        )}
      >
        {icon}
      </span>
      <span className="max-w-full truncate whitespace-nowrap text-xs font-medium">{label}</span>
    </button>
  )
}
