import { useEffect, useRef } from 'react'
import { useCapabilities } from '../../platform'
import type { Article } from '../../types'

export interface TimelineShortcutsOptions {
  filtered: Article[]
  articles: Article[]
  selectedId: string | null
  searchOpen: boolean
  onSelect: (articleId: string) => void
  onClearSelection: () => void
  onOpenSearch: () => void
  onCloseSearch: () => void
  onToggleStar: (articleId: string) => void
  onToggleRead: (articleId: string, read: boolean) => void
  onOpenOriginal?: (articleId: string) => void
  onToggleAi?: () => void
  onTranslate?: () => void
  onToggleSidebar?: () => void
  onToggleList?: () => void
  onToggleShortcuts?: () => void
  onRefreshAll?: () => void
  onToggleUnreadOnly?: () => void
  onMarkAllRead?: () => void
}

/**
 * Registers reading keyboard shortcuts strictly when enabled by platform capabilities.
 * Disabled on Windows desktop (per product spec) and Android touch targets.
 */
export function useTimelineShortcuts(options: TimelineShortcutsOptions): void {
  const { keyboardShortcuts } = useCapabilities()
  const latestRef = useRef(options)
  latestRef.current = options

  useEffect(() => {
    if (!keyboardShortcuts) return

    const onKeyDown = (event: KeyboardEvent): void => {
      // Never intercept keys while a modal or dialog is open.
      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) return

      const current = latestRef.current
      const target = event.target
      const inEditable =
        target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (current.searchOpen) current.onCloseSearch()
        else current.onOpenSearch()
        return
      }

      // Allow Escape even when focus is inside the search input so users can always exit search.
      if (event.key === 'Escape') {
        if (current.searchOpen) {
          event.preventDefault()
          if (target instanceof HTMLElement) target.blur()
          current.onCloseSearch()
        } else if (!inEditable && current.selectedId) {
          current.onClearSelection()
        }
        return
      }

      if (inEditable || event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === '?') {
        event.preventDefault()
        current.onToggleShortcuts?.()
        return
      }

      if (event.key === '[') {
        event.preventDefault()
        current.onToggleSidebar?.()
        return
      }

      if (event.key === ']') {
        event.preventDefault()
        current.onToggleList?.()
        return
      }

      if (event.shiftKey && (event.key === 'A' || event.key === 'a')) {
        event.preventDefault()
        current.onMarkAllRead?.()
        return
      }

      if (event.key === 'r' && !event.shiftKey) {
        event.preventDefault()
        current.onRefreshAll?.()
        return
      }

      if (event.key === 'u' && !event.shiftKey) {
        event.preventDefault()
        current.onToggleUnreadOnly?.()
        return
      }

      if (event.key === 'j' || event.key === 'k') {
        event.preventDefault()
        if (current.filtered.length === 0) return
        const index = current.filtered.findIndex((article) => article.id === current.selectedId)
        const nextIndex =
          event.key === 'j' ? Math.min(current.filtered.length - 1, index + 1) : Math.max(0, index - 1)
        const nextArticle = current.filtered[nextIndex]
        if (nextArticle) current.onSelect(nextArticle.id)
      } else if (event.key === '/' && !current.searchOpen) {
        event.preventDefault()
        current.onOpenSearch()
      } else if (current.selectedId) {
        if (event.key === 's') {
          event.preventDefault()
          current.onToggleStar(current.selectedId)
        } else if (event.key === 'm') {
          event.preventDefault()
          const article = current.articles.find((candidate) => candidate.id === current.selectedId)
          if (article) current.onToggleRead(article.id, !article.read)
        } else if (event.key === 'o') {
          event.preventDefault()
          current.onOpenOriginal?.(current.selectedId)
        } else if (event.key === 'a') {
          event.preventDefault()
          current.onToggleAi?.()
        } else if (event.key === 't') {
          event.preventDefault()
          current.onTranslate?.()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [keyboardShortcuts])
}
