import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useT } from '../../lib/useT'
import { cn } from '../../lib/cn'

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
  const t = useT()
  const baseId = useId()
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const count = categories.length
    if (count === 0) return
    let nextIndex: number | null = null
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (index + 1) % count
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + count) % count
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = count - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    const nextCategory = categories[nextIndex]
    if (!nextCategory) return
    onSelectCategory(nextCategory.id)
    tabRefs.current[nextCategory.id]?.focus()
  }

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label={t('a11y.settingsNav')}
        className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-line px-4 py-2 md:w-[200px] md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:px-3 md:py-4"
      >
        {categories.map((category, index) => {
          const active = category.id === activeCategory
          return (
            <button
              key={category.id}
              ref={(node) => {
                tabRefs.current[category.id] = node
              }}
              id={`${baseId}-tab-${category.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`${baseId}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => onSelectCategory(category.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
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
      </div>
      <div
        ref={contentRef}
        id={`${baseId}-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${activeCategory}`}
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
  htmlFor,
  children,
}: {
  label: string
  description?: string
  htmlFor?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 py-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block text-sm font-medium text-fg">
            {label}
          </label>
        ) : (
          <span className="block text-sm font-medium text-fg">{label}</span>
        )}
        {description && <span className="mt-1 block text-xs leading-relaxed text-muted">{description}</span>}
      </div>
      <div className="w-full min-w-0 shrink-0 lg:w-auto lg:max-w-[60%]">{children}</div>
    </div>
  )
}
