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
        <Menu size={18} strokeWidth={1.5} />
      </IconButton>

      <button
        type="button"
        onClick={onAddFeed}
        aria-label={addFeedLabel}
        title={addFeedLabel}
        className="mt-3 flex h-10 w-10 items-center justify-center rounded-md bg-accent text-accent-fg shadow-xs transition-[background-color,transform] duration-[var(--duration-fast)] hover:bg-accent-hover active:scale-[0.98]"
      >
        <Plus size={18} strokeWidth={1.5} />
      </button>

      <div className="mt-6 flex w-full flex-1 flex-col items-center gap-2 px-1">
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
          'relative flex h-8 w-12 items-center justify-center rounded-md transition-colors duration-[var(--duration-fast)]',
          item.active ? 'bg-active text-fg' : 'text-muted hover:bg-hover hover:text-fg',
        )}
      >
        {item.icon}
        {item.badge != null && item.badge > 0 && (
          <span className="absolute -top-1 right-0.5 rounded-xs bg-accent px-1 text-2xs font-medium leading-[15px] text-accent-fg tabular-nums">
            {item.badge > 99 ? '99+' : item.badge}
          </span>
        )}
      </span>
      <span className={cn('mt-1 max-w-full truncate text-xs font-medium', item.active ? 'text-fg' : 'text-muted')}>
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
