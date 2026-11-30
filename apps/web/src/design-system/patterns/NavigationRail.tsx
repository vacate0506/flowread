import { Link } from 'react-router-dom'
import { Menu, Plus } from 'lucide-react'
import { cn } from '../../lib/utils'
import { IconButton } from '../primitives'
import type { NavDestination } from './BottomNavBar'

export interface NavigationRailProps {
  items: NavDestination[]
  onOpenDrawer: () => void
  openDrawerLabel: string
  onAddFeed: () => void
  addFeedLabel: string
  footerItem?: NavDestination
}

/**
 * Material Design 3 NavigationRail for medium tablet / foldable screens (640px – 1023px).
 * Solves portrait tablet over-stretching and replaces the cramped phone bottom bar.
 */
export function NavigationRail({
  items,
  onOpenDrawer,
  openDrawerLabel,
  onAddFeed,
  addFeedLabel,
  footerItem,
}: NavigationRailProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="app-safe-top hidden w-[var(--rail-width)] shrink-0 flex-col items-center border-r border-line bg-sidebar py-3 sm:flex lg:hidden"
    >
      <IconButton onClick={onOpenDrawer} size="lg" aria-label={openDrawerLabel} title={openDrawerLabel}>
        <Menu size={20} />
      </IconButton>

      <button
        type="button"
        onClick={onAddFeed}
        aria-label={addFeedLabel}
        title={addFeedLabel}
        className="mt-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-fg shadow-sm transition-transform hover:bg-accent-hover active:scale-95"
      >
        <Plus size={20} />
      </button>

      <div className="mt-5 flex w-full flex-1 flex-col items-center gap-2 px-1">
        {items.map((item) => (
          <RailItem key={item.id} item={item} />
        ))}
      </div>

      {footerItem && (
        <div className="app-safe-bottom mt-auto flex w-full flex-col items-center px-1 pt-2">
          <RailItem item={footerItem} />
        </div>
      )}
    </nav>
  )
}

function RailItem({ item }: { item: NavDestination }) {
  const content = (
    <>
      <span
        className={cn(
          'relative flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-[var(--duration-fast)]',
          item.active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-hover hover:text-fg',
        )}
      >
        {item.icon}
        {item.badge != null && item.badge > 0 && (
          <span className="absolute -top-1 right-1 rounded-full bg-accent px-1.5 text-2xs font-semibold leading-[15px] text-accent-fg tabular-nums">
            {item.badge > 99 ? '99+' : item.badge}
          </span>
        )}
      </span>
      <span className={cn('mt-1 max-w-full truncate text-xs font-medium', item.active ? 'text-accent' : 'text-muted')}>
        {item.label}
      </span>
    </>
  )

  const sharedClass = 'flex w-full flex-col items-center justify-center py-1 text-center'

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
