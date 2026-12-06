import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useT } from '../../lib/useT'
import { cn } from '../../lib/cn'

export interface NavDestination {
  id: string
  to?: string
  label: string
  icon: ReactNode
  badge?: number
  active?: boolean
  onClick?: () => void
}

export interface BottomNavBarProps {
  items: NavDestination[]
  fab?: {
    label: string
    onClick: () => void
  }
}

/**
 * Material Design 3 NavigationBar for compact mobile screens (< 640px).
 * Features 48dp+ touch targets, readable 12px labels, and M3 active pill indicators.
 */
export function BottomNavBar({ items, fab }: BottomNavBarProps) {
  const t = useT()
  const leftItems = fab ? items.slice(0, Math.floor(items.length / 2)) : items
  const rightItems = fab ? items.slice(Math.floor(items.length / 2)) : []
  const cols = items.length + (fab ? 1 : 0)

  return (
    <nav
      aria-label={t('a11y.primaryNav')}
      className="app-safe-bottom fixed inset-x-0 bottom-0 z-[var(--z-nav)] border-t border-line bg-surface sm:hidden"
    >
      <div
        className="mx-auto grid h-[var(--bottom-nav-height)] max-w-lg items-stretch px-1"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {leftItems.map((item) => (
          <BottomNavItem key={item.id} item={item} />
        ))}
        {fab && (
          <button
            type="button"
            onClick={fab.onClick}
            className="flex min-h-[48px] flex-col items-center justify-center text-subtle transition-transform active:scale-[0.98]"
            aria-label={fab.label}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-accent text-accent-fg shadow-xs">
              <Plus size={18} strokeWidth={1.5} />
            </span>
          </button>
        )}
        {rightItems.map((item) => (
          <BottomNavItem key={item.id} item={item} />
        ))}
      </div>
    </nav>
  )
}

function BottomNavItem({ item }: { item: NavDestination }) {
  const content = (
    <>
      <span
        className={cn(
          'relative flex h-7 w-12 items-center justify-center rounded-md transition-colors duration-[var(--duration-fast)]',
          item.active ? 'bg-active text-fg' : 'text-muted',
        )}
      >
        {item.icon}
        {item.badge != null && item.badge > 0 && (
          <span className="absolute -top-1 right-0.5 rounded-xs bg-accent px-1 text-2xs font-medium leading-[15px] text-accent-fg tabular-nums">
            {item.badge > 99 ? '99+' : item.badge}
          </span>
        )}
      </span>
      <span className={cn('mt-1 truncate text-xs font-medium', item.active ? 'text-fg' : 'text-muted')}>
        {item.label}
      </span>
    </>
  )

  const sharedClass =
    'flex min-h-[48px] flex-col items-center justify-center px-1 transition-colors active:opacity-80'

  if (item.to) {
    return (
      <Link to={item.to} className={sharedClass} aria-current={item.active ? 'page' : undefined}>
        {content}
      </Link>
    )
  }

  return (
    <button type="button" onClick={item.onClick} className={sharedClass}>
      {content}
    </button>
  )
}
