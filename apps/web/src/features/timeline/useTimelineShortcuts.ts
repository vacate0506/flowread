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

      if (inEditable || event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === 'j' || event.key === 'k') {
        event.preventDefault()
        if (current.filtered.length === 0) return
        const index = current.filtered.findIndex((article) => article.id === current.selectedId)
        const nextIndex =
          event.key === 'j' ? Math.min(current.filtered.length - 1, index + 1) : Math.max(0, index - 1)
        const nextArticle = current.filtered[nextIndex]
        if (nextArticle) current.onSelect(nextArticle.id)
      } else if (event.key === 'Escape') {
        if (current.searchOpen) {
          current.onCloseSearch()
        } else if (current.selectedId) {
          current.onClearSelection()
        }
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
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [keyboardShortcuts])
}
