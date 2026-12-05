import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

export interface SettingsCategory {
  id: string
  label: string
  icon?: ReactNode
}

export interface SettingsLayoutProps {
  categories: SettingsCategory[]
  activeCategory: string
  onSelectCategory: (id: string) => void
  contentRef?: React.RefObject<HTMLDivElement | null>
  onContentScroll?: () => void
  children: ReactNode
}

/**
 * Fluent 2 / Material 3 adaptive settings shell with anchor navigation:
 * - Desktop (>= md): left vertical category rail that jumps/tracks sections in the scrollable right pane
 * - Mobile (< md): horizontal scrollable category jump pills above stacked content
 * Keeps all sections mounted in the DOM for instant jump, keyboard find, and E2E selector compatibility.
 */
export function SettingsLayout({
  categories,
  activeCategory,
  onSelectCategory,
  contentRef,
  onContentScroll,
  children,
}: SettingsLayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <nav
        aria-label="Settings sections"
        className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-line px-4 py-2 md:w-[200px] md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:px-3 md:py-4"
      >
        {categories.map((category) => {
          const active = category.id === activeCategory
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => onSelectCategory(category.id)}
              aria-current={active ? 'location' : undefined}
              className={cn(
                'flex min-h-[var(--control-height-md)] shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                active ? 'bg-active text-fg' : 'text-muted hover:bg-hover hover:text-fg',
              )}
            >
              {category.icon && (
                <span className={cn('flex w-4 shrink-0 justify-center', active ? 'text-fg' : 'text-subtle')}>
                  {category.icon}
                </span>
              )}
              <span className="truncate">{category.label}</span>
            </button>
          )
        })}
      </nav>
      <div
        ref={contentRef}
        onScroll={onContentScroll}
        className="min-h-0 flex-1 overflow-y-auto scroll-smooth px-6 py-4"
      >
        {children}
      </div>
    </div>
  )
}

export function SettingsSectionCard({
  id,
  title,
  icon,
  children,
}: {
  id?: string
  title: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <section id={id} data-settings-section={id} className="scroll-mt-4">
      <h3 className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
        {icon}
        {title}
      </h3>
      <div className="divide-y divide-line rounded-lg border border-line bg-surface px-4">{children}</div>
    </section>
  )
}

export function SettingsRow({
  label,
  description,
  children,
}: {
  label: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <span className="block text-sm font-medium text-fg">{label}</span>
        {description && <span className="mt-1 block text-xs leading-relaxed text-muted">{description}</span>}
      </div>
      <div className="w-full shrink-0 sm:w-auto sm:max-w-[60%]">{children}</div>
    </div>
  )
}
