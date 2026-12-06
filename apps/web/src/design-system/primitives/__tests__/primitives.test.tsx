// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  ContextMenu,
  EmptyState,
  FeedAvatar,
  FloatingPanel,
  IconButton,
  Input,
  Modal,
  ProgressBar,
  ResizeHandle,
  SearchInput,
  SegmentedControl,
  Select,
  Slider,
  Switch,
  ToastViewport,
  TruncatedTooltip,
} from '../index'
import { SettingsLayout } from '../../patterns'
import {
  PlatformProvider,
  createTauriAndroidAdapter,
  createTauriDesktopAdapter,
} from '../../../platform'

afterEach(() => {
  vi.useRealTimers()
  cleanup()
})

describe('Design System Primitives', () => {
  it('Button renders variants, disabled, and loading state with aria-busy', async () => {
    const onClick = vi.fn()
    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        Save
      </Button>,
    )
    const btn = screen.getByRole('button', { name: 'Save' })
    await userEvent.click(btn)
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(
      <Button variant="primary" loading onClick={onClick}>
        Saving
      </Button>,
    )
    const loadingBtn = screen.getByRole('button', { name: 'Saving' })
    expect(loadingBtn.hasAttribute('disabled')).toBe(true)
    expect(loadingBtn.getAttribute('aria-busy')).toBe('true')
    await userEvent.click(loadingBtn)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('IconButton sets aria-pressed and data-active when active, and supports explicit pressed={false}', () => {
    const { rerender } = render(
      <IconButton aria-label="Star" active>
        ★
      </IconButton>,
    )
    const btn = screen.getByRole('button', { name: 'Star' })
    expect(btn.getAttribute('aria-pressed')).toBe('true')
    expect(btn.dataset.active).toBe('true')

    rerender(
      <IconButton aria-label="Star" pressed={false}>
        ★
      </IconButton>,
    )
    expect(btn.getAttribute('aria-pressed')).toBe('false')
    expect(btn.dataset.active).toBeUndefined()
  })

  it('SearchInput shows clear button when value is non-empty and clears on click', async () => {
    const onClear = vi.fn()
    const { rerender } = render(
      <SearchInput value="" onChange={() => undefined} onClear={onClear} clearLabel="Clear search" />,
    )
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()

    rerender(<SearchInput value="rust" onChange={() => undefined} onClear={onClear} clearLabel="Clear search" />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('Input and Select reflect error state with aria-invalid', () => {
    render(
      <>
        <Input aria-label="Proxy" error />
        <Select aria-label="Provider" error value="openai" onChange={() => undefined}>
          <option value="openai">OpenAI</option>
        </Select>
      </>,
    )
    expect(screen.getByLabelText('Proxy').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Provider').getAttribute('aria-invalid')).toBe('true')
  })

  it('Checkbox supports indeterminate state and Switch toggles aria-checked', async () => {
    const onSwitch = vi.fn()
    render(
      <>
        <Checkbox aria-label="Select all" indeterminate checked={false} onChange={() => undefined} />
        <Switch label="Auto extract" checked={false} onChange={onSwitch} />
      </>,
    )
    const cb = screen.getByLabelText('Select all') as HTMLInputElement
    expect(cb.indeterminate).toBe(true)

    const sw = screen.getByRole('switch', { name: 'Auto extract' })
    expect(sw.getAttribute('aria-checked')).toBe('false')
    await userEvent.click(sw)
    expect(onSwitch).toHaveBeenCalledWith(true)
  })

  it('Slider computes --slider-percent CSS custom property and emits numeric values', () => {
    const onChange = vi.fn()
    render(<Slider aria-label="Font size" min={15} max={25} value={20} onChange={onChange} />)
    const slider = screen.getByLabelText('Font size') as HTMLInputElement
    expect(slider.style.getPropertyValue('--slider-percent')).toBe('50%')
    fireEvent.change(slider, { target: { value: '22' } })
    expect(onChange).toHaveBeenCalledWith(22)
  })

  it('SegmentedControl updates pressed state and calls onChange', async () => {
    const onChange = vi.fn()
    render(
      <SegmentedControl
        value="light"
        onChange={onChange}
        options={[
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
      />,
    )
    expect(screen.getByRole('button', { name: 'Light' }).getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(onChange).toHaveBeenCalledWith('dark')
  })

  it('Modal binds aria-labelledby, closes on Escape, and participates in platform back stack', async () => {
    const android = createTauriAndroidAdapter()
    const onClose = vi.fn()
    render(
      <PlatformProvider adapter={android}>
        <Modal open title="Settings" subtitle="Local only" closeLabel="Close" onClose={onClose}>
          <button type="button">Inside</button>
        </Modal>
      </PlatformProvider>,
    )
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy()
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy()

    // Android back request closes the modal
    expect(android.dispatchBackRequest()).toBe(true)
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('Modal handles nested LIFO Escape, preserves focus across onClose updates, and supports ariaLabel when hideHeader', () => {
    const onCloseOuter = vi.fn()
    const onCloseInner = vi.fn()
    const { rerender } = render(
      <>
        <Modal open hideHeader ariaLabel="Settings modal" onClose={onCloseOuter}>
          <input aria-label="API Key" />
        </Modal>
        <Modal open title="Confirm" onClose={onCloseInner}>
          <button type="button">OK</button>
        </Modal>
      </>,
    )

    const dialogs = screen.getAllByRole('dialog')
    expect(dialogs[0]?.getAttribute('aria-label')).toBe('Settings modal')
    expect(document.body.style.overflow).toBe('hidden')

    // Escape closes ONLY the topmost (inner) modal
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onCloseInner).toHaveBeenCalledTimes(1)
    expect(onCloseOuter).not.toHaveBeenCalled()

    // Close inner, keep outer open: body overflow remains locked
    rerender(
      <>
        <Modal open hideHeader ariaLabel="Settings modal" onClose={() => onCloseOuter()}>
          <input aria-label="API Key" />
        </Modal>
        <Modal open={false} title="Confirm" onClose={onCloseInner}>
          <button type="button">OK</button>
        </Modal>
      </>,
    )
    expect(document.body.style.overflow).toBe('hidden')

    // Focus input inside outer modal and rerender with a brand new onClose closure — focus must NOT be yanked
    const input = screen.getByLabelText('API Key')
    input.focus()
    expect(document.activeElement).toBe(input)
    rerender(
      <Modal open hideHeader ariaLabel="Settings modal" onClose={() => onCloseOuter()}>
        <input aria-label="API Key" />
      </Modal>,
    )
    expect(document.activeElement).toBe(input)

    // Now Escape closes outer modal
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onCloseOuter).toHaveBeenCalledTimes(1)
  })

  it('ConfirmDialog triggers onConfirm and onClose', async () => {
    const onConfirm = vi.fn()
    const onClose = vi.fn()
    render(
      <ConfirmDialog
        open
        title="Delete feed"
        message="Are you sure?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('ContextMenu supports ArrowDown/ArrowUp/Home/End keyboard navigation and selection', async () => {
    const onClose = vi.fn()
    const onFirst = vi.fn()
    const onSecond = vi.fn()
    render(
      <ContextMenu
        open
        x={40}
        y={40}
        onClose={onClose}
        sections={[
          {
            items: [
              { id: 'a', label: 'Refresh', onSelect: onFirst },
              { id: 'b', label: 'Edit', onSelect: onSecond },
            ],
          },
        ]}
      />,
    )
    const items = screen.getAllByRole('menuitem')
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1])
    fireEvent.keyDown(document, { key: 'Home' })
    expect(document.activeElement).toBe(items[0])
    await userEvent.click(items[1]!)
    expect(onSecond).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalled()
  })

  it('ContextMenu renders menuitemcheckbox for checked items and ignores internal scroll', () => {
    const onClose = vi.fn()
    render(
      <ContextMenu
        open
        x={40}
        y={200}
        placement="top"
        onClose={onClose}
        sections={[
          {
            items: [
              { id: 'proxy', label: 'Use proxy', checked: true, onSelect: () => undefined },
              { id: 'other', label: 'Other', checked: false, onSelect: () => undefined },
            ],
          },
        ]}
      />,
    )
    const checkboxes = screen.getAllByRole('menuitemcheckbox')
    expect(checkboxes).toHaveLength(2)
    expect(checkboxes[0]?.getAttribute('aria-checked')).toBe('true')
    expect(checkboxes[1]?.getAttribute('aria-checked')).toBe('false')

    // Scrolling inside the menu must NOT close it
    fireEvent.scroll(screen.getByRole('menu'))
    expect(onClose).not.toHaveBeenCalled()

    // Scrolling outside DOES close it
    fireEvent.scroll(document)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('FloatingPanel ignores internal scroll and sets role="dialog" with ariaLabel', () => {
    const onClose = vi.fn()
    render(
      <FloatingPanel open x={100} y={100} ariaLabel="Summary card" onClose={onClose}>
        <div data-testid="panel-scroll">Scrollable content</div>
      </FloatingPanel>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Summary card' })
    expect(dialog).toBeTruthy()
    fireEvent.scroll(screen.getByTestId('panel-scroll'))
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.scroll(document)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('TruncatedTooltip respects platform hoverTooltips capability', () => {
    vi.useFakeTimers()
    const android = createTauriAndroidAdapter()
    const win = createTauriDesktopAdapter('windows-tauri')

    const { rerender } = render(
      <PlatformProvider adapter={android}>
        <TruncatedTooltip text="Very long feed title" onlyWhenTruncated={false} />
      </PlatformProvider>,
    )
    fireEvent.mouseEnter(screen.getByText('Very long feed title'))
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(screen.queryByRole('tooltip')).toBeNull()

    rerender(
      <PlatformProvider adapter={win}>
        <TruncatedTooltip text="Very long feed title" onlyWhenTruncated={false} />
      </PlatformProvider>,
    )
    fireEvent.mouseEnter(screen.getByText('Very long feed title'))
    act(() => {
      vi.advanceTimersByTime(400)
    })
    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.textContent).toBe('Very long feed title')
    const trigger = screen.getAllByText('Very long feed title').find((el) => el.tagName === 'SPAN')
    expect(trigger?.getAttribute('aria-describedby')).toBe(tooltip.id)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('renders Badge, ProgressBar, and ToastViewport without outer aria-live double-announcement', async () => {
    const onDismiss = vi.fn()
    const onUndo = vi.fn()
    const { rerender } = render(
      <>
        <Badge tone="accent">12</Badge>
        <ProgressBar value={65} aria-label="Refresh progress" />
        <ToastViewport toasts={[]} onDismiss={onDismiss} closeLabel="Close" />
      </>,
    )
    const viewport = document.querySelector('[data-toast-viewport]')
    expect(viewport).toBeTruthy()
    expect(viewport?.getAttribute('aria-live')).toBeNull()

    rerender(
      <>
        <Badge tone="accent">12</Badge>
        <ProgressBar value={65} aria-label="Refresh progress" />
        <ToastViewport
          toasts={[
            {
              id: 't1',
              kind: 'error',
              message: 'Network failed',
              action: { label: 'Undo', onClick: onUndo },
            },
            {
              id: 't2',
              kind: 'success',
              message: 'Saved',
            },
          ]}
          onDismiss={onDismiss}
          closeLabel="Close"
        />
      </>,
    )
    expect(screen.getByText('12')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('65')
    expect(screen.getByRole('alert').textContent).toContain('Network failed')
    expect(screen.getByRole('status').textContent).toContain('Saved')
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(onDismiss).toHaveBeenCalledWith('t1')
    const closeButtons = screen.getAllByRole('button', { name: 'Close' })
    await userEvent.click(closeButtons[0]!)
    expect(onDismiss).toHaveBeenCalledTimes(2)
  })

  it('Modal focuses body control before header close button, honors data-autofocus, and traps Tab', () => {
    vi.useFakeTimers()
    const { rerender } = render(
      <Modal open title="Add feed" closeLabel="Close" onClose={() => undefined}>
        <input aria-label="Feed URL" />
        <button type="button">Submit</button>
      </Modal>,
    )
    act(() => {
      vi.advanceTimersByTime(40)
    })
    const input = screen.getByLabelText('Feed URL')
    expect(document.activeElement).toBe(input)

    // Tab wraps cleanly from last focusable back to first (Close button) and Shift+Tab wraps back to Submit
    const closeBtn = screen.getByRole('button', { name: 'Close' })
    const submitBtn = screen.getByRole('button', { name: 'Submit' })
    submitBtn.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(closeBtn)
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(submitBtn)

    // Explicit [data-autofocus] wins over first body focusable
    rerender(<Modal open={false} title="Add feed" closeLabel="Close" onClose={() => undefined}><span /></Modal>)
    rerender(
      <Modal open title="Edit feed" closeLabel="Close" onClose={() => undefined}>
        <input aria-label="First" />
        <input aria-label="Priority" data-autofocus />
      </Modal>,
    )
    act(() => {
      vi.advanceTimersByTime(40)
    })
    expect(document.activeElement).toBe(screen.getByLabelText('Priority'))
  })

  it('ContextMenu adapts to a mobile BottomSheet on compact viewports (< 640px)', () => {
    const originalWidth = window.innerWidth
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 375 })
    try {
      const onClose = vi.fn()
      render(
        <ContextMenu
          open
          x={40}
          y={40}
          onClose={onClose}
          sections={[{ items: [{ id: 'a', label: 'Refresh', onSelect: () => undefined }] }]}
        />,
      )
      const menu = screen.getByRole('menu')
      expect(menu.className).toContain('rounded-t-2xl')
      expect(menu.className).toContain('app-safe-bottom')
      // Outside scroll does not dismiss sheet
      fireEvent.scroll(document)
      expect(onClose).not.toHaveBeenCalled()
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: originalWidth })
    }
  })

  it('FeedAvatar resets load failure when src changes and EmptyState renders h2 heading', () => {
    const { rerender } = render(
      <>
        <FeedAvatar src="https://bad.example/a.ico" seed="a" letter="A" />
        <EmptyState title="No articles" />
      </>,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'No articles' })).toBeTruthy()
    const img = document.querySelector('img')
    expect(img).toBeTruthy()
    fireEvent.error(img!)
    expect(document.querySelector('img')).toBeNull()

    rerender(
      <>
        <FeedAvatar src="https://good.example/b.ico" seed="b" letter="B" />
        <EmptyState title="No articles" />
      </>,
    )
    expect(document.querySelector('img')?.getAttribute('src')).toBe('https://good.example/b.ico')
  })

  it('SettingsLayout exposes WAI-ARIA tabs and supports Arrow/Home/End keyboard navigation', () => {
    const onSelect = vi.fn()
    render(
      <SettingsLayout
        categories={[
          { id: 'appearance', label: 'Appearance' },
          { id: 'reading', label: 'Reading' },
          { id: 'ai', label: 'AI' },
        ]}
        activeCategory="appearance"
        onSelectCategory={onSelect}
      >
        <div>Panel content</div>
      </SettingsLayout>,
    )
    const tablist = screen.getByRole('tablist')
    expect(tablist.getAttribute('aria-orientation')).toBe('vertical')
    const tabs = screen.getAllByRole('tab')
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel').textContent).toContain('Panel content')

    fireEvent.keyDown(tabs[0]!, { key: 'ArrowDown' })
    expect(onSelect).toHaveBeenLastCalledWith('reading')
    fireEvent.keyDown(tabs[0]!, { key: 'End' })
    expect(onSelect).toHaveBeenLastCalledWith('ai')
    fireEvent.keyDown(tabs[2]!, { key: 'Home' })
    expect(onSelect).toHaveBeenLastCalledWith('appearance')
  })

  it('ResizeHandle clamps drag to min/max/dynamicMax, supports pointercancel, double-click reset, and keyboard', () => {
    const onCommit = vi.fn()
    render(
      <ResizeHandle
        value={248}
        min={200}
        max={380}
        defaultValue={248}
        cssVar="--test-pane-width"
        getDynamicMax={() => 320}
        onCommit={onCommit}
        aria-label="Resize sidebar"
      />,
    )

    const sep = screen.getByRole('separator', { name: 'Resize sidebar' })
    expect(sep.getAttribute('aria-valuemin')).toBe('200')
    expect(sep.getAttribute('aria-valuemax')).toBe('380')
    expect(sep.getAttribute('aria-valuenow')).toBe('248')

    // Drag beyond dynamic max (248 + 200 = 448 -> clamped to 320)
    fireEvent.pointerDown(sep, { button: 0, pointerId: 1, clientX: 248 })
    fireEvent.pointerMove(sep, { pointerId: 1, clientX: 448 })
    expect(document.documentElement.style.getPropertyValue('--test-pane-width')).toBe('320px')
    fireEvent.pointerUp(sep, { pointerId: 1, clientX: 448 })
    expect(onCommit).toHaveBeenLastCalledWith(320)

    // Drag below min (248 - 100 = 148 -> clamped to 200)
    fireEvent.pointerDown(sep, { button: 0, pointerId: 2, clientX: 248 })
    fireEvent.pointerMove(sep, { pointerId: 2, clientX: 148 })
    expect(document.documentElement.style.getPropertyValue('--test-pane-width')).toBe('200px')
    fireEvent.pointerUp(sep, { pointerId: 2, clientX: 148 })
    expect(onCommit).toHaveBeenLastCalledWith(200)

    // pointercancel reverts live CSS variable and does not commit
    const callsBeforeCancel = onCommit.mock.calls.length
    fireEvent.pointerDown(sep, { button: 0, pointerId: 3, clientX: 248 })
    fireEvent.pointerMove(sep, { pointerId: 3, clientX: 280 })
    expect(document.documentElement.style.getPropertyValue('--test-pane-width')).toBe('280px')
    fireEvent.pointerCancel(sep, { pointerId: 3 })
    expect(document.documentElement.style.getPropertyValue('--test-pane-width')).toBe('248px')
    expect(onCommit).toHaveBeenCalledTimes(callsBeforeCancel)

    // window blur during active drag restores cursor and reverts live CSS variable
    fireEvent.pointerDown(sep, { button: 0, pointerId: 4, clientX: 248 })
    fireEvent.pointerMove(sep, { pointerId: 4, clientX: 290 })
    expect(document.body.style.cursor).toBe('col-resize')
    fireEvent.blur(window)
    expect(document.body.style.cursor).toBe('')
    expect(document.documentElement.style.getPropertyValue('--test-pane-width')).toBe('248px')

    // Double-click resets to defaultValue
    fireEvent.doubleClick(sep)
    expect(onCommit).toHaveBeenLastCalledWith(248)

    // Keyboard ArrowRight / ArrowLeft
    fireEvent.keyDown(sep, { key: 'ArrowRight' })
    expect(onCommit).toHaveBeenLastCalledWith(264)
    fireEvent.keyDown(sep, { key: 'ArrowLeft', shiftKey: true })
    expect(onCommit).toHaveBeenLastCalledWith(216)

    document.documentElement.style.removeProperty('--test-pane-width')
  })
})
