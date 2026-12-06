// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import {
  PlatformProvider,
  createTauriAndroidAdapter,
  createTauriDesktopAdapter,
  createWebAdapter,
} from '../../platform'
import { useTimelineShortcuts } from '../timeline/useTimelineShortcuts'
import { ReaderMobileBar } from '../reader/ReaderMobileBar'
import { ArticleListItem } from '../../components/ArticleList'
import type { Article } from '../../types'

afterEach(() => {
  cleanup()
})

const sampleArticle: Article = {
  id: 'art-1',
  feedId: 'feed-1',
  guid: 'guid-1',
  title: 'Cross-platform UI Refactoring',
  link: 'https://example.com/post',
  summary: 'Summary text',
  contentHtml: '<p>Hello world</p>',
  categories: [],
  read: false,
  starred: false,
  savedAt: Date.now(),
  fetchedAt: Date.now(),
}

function ShortcutHarness({
  onSelect,
  onOpenSearch,
  onToggleStar,
}: {
  onSelect: (id: string) => void
  onOpenSearch: () => void
  onToggleStar: (id: string) => void
}) {
  useTimelineShortcuts({
    filtered: [sampleArticle],
    articles: [sampleArticle],
    selectedId: 'art-1',
    searchOpen: false,
    onSelect,
    onClearSelection: () => undefined,
    onOpenSearch,
    onCloseSearch: () => undefined,
    onToggleStar,
    onToggleRead: () => undefined,
  })
  return <div>ready</div>
}

describe('Cross-platform UI behavior isolation', () => {
  it('disables timeline keyboard shortcuts on Android Tauri, enables them on Windows Tauri and Web desktop', () => {
    const onSelect = vi.fn()
    const onOpenSearch = vi.fn()
    const onToggleStar = vi.fn()

    const android = createTauriAndroidAdapter()
    const { rerender } = render(
      <PlatformProvider adapter={android}>
        <ShortcutHarness onSelect={onSelect} onOpenSearch={onOpenSearch} onToggleStar={onToggleStar} />
      </PlatformProvider>,
    )
    fireEvent.keyDown(window, { key: 'j' })
    fireEvent.keyDown(window, { key: 's' })
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(onSelect).not.toHaveBeenCalled()
    expect(onToggleStar).not.toHaveBeenCalled()
    expect(onOpenSearch).not.toHaveBeenCalled()

    const win = createTauriDesktopAdapter('windows-tauri')
    rerender(
      <PlatformProvider adapter={win}>
        <ShortcutHarness onSelect={onSelect} onOpenSearch={onOpenSearch} onToggleStar={onToggleStar} />
      </PlatformProvider>,
    )
    fireEvent.keyDown(window, { key: 's' })
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(onToggleStar).toHaveBeenCalledWith('art-1')
    expect(onOpenSearch).toHaveBeenCalledTimes(1)

    const web = createWebAdapter('fine')
    rerender(
      <PlatformProvider adapter={web}>
        <ShortcutHarness onSelect={onSelect} onOpenSearch={onOpenSearch} onToggleStar={onToggleStar} />
      </PlatformProvider>,
    )
    fireEvent.keyDown(window, { key: 's' })
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(onToggleStar).toHaveBeenCalledTimes(2)
    expect(onOpenSearch).toHaveBeenCalledTimes(2)
  })

  it('renders explicit touch action button on Android and hover toolbar (plus narrow-screen fallback) on Windows', () => {
    const android = createTauriAndroidAdapter()
    const { rerender } = render(
      <MemoryRouter>
        <PlatformProvider adapter={android}>
          <ArticleListItem
            article={sampleArticle}
            selected={false}
            speaking={false}
            view="card"
            onSelect={() => undefined}
          />
        </PlatformProvider>
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: '更多操作' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'AI 摘要' })).toBeNull()

    const win = createTauriDesktopAdapter('windows-tauri')
    rerender(
      <MemoryRouter>
        <PlatformProvider adapter={win}>
          <ArticleListItem
            article={sampleArticle}
            selected={false}
            speaking={false}
            view="card"
            onSelect={() => undefined}
          />
        </PlatformProvider>
      </MemoryRouter>,
    )
    // Narrow-screen fallback overflow button carries sm:hidden so <640px desktop windows retain actions
    expect(screen.getByRole('button', { name: '更多操作' }).className).toContain('sm:hidden')
    expect(screen.getByRole('button', { name: 'AI 摘要' })).toBeTruthy()
  })

  it('ReaderMobileBar triggers previous/next article navigation and disables boundary buttons', () => {
    const onPrev = vi.fn()
    const onNext = vi.fn()
    render(
      <ReaderMobileBar
        hasPrev={false}
        hasNext={true}
        aiActive={false}
        translateActive={false}
        starred={false}
        onPrev={onPrev}
        onNext={onNext}
        onToggleAi={() => undefined}
        onToggleTranslate={() => undefined}
        onToggleStar={() => undefined}
      />,
    )
    const prevBtn = screen.getByRole('button', { name: '上一篇' })
    const nextBtn = screen.getByRole('button', { name: '下一篇' })
    expect(prevBtn.hasAttribute('disabled')).toBe(true)
    expect(nextBtn.hasAttribute('disabled')).toBe(false)
    fireEvent.click(nextBtn)
    expect(onNext).toHaveBeenCalledTimes(1)
  })
})
