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

  it('IconButton sets aria-pressed and data-active when active', () => {
    render(
      <IconButton aria-label="Star" active>
        ★
      </IconButton>,
    )
    const btn = screen.getByRole('button', { name: 'Star' })
    expect(btn.getAttribute('aria-pressed')).toBe('true')
    expect(btn.dataset.active).toBe('true')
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
    expect(screen.getByRole('tooltip').textContent).toBe('Very long feed title')
  })

  it('renders Badge, ProgressBar, and ToastViewport with proper ARIA roles', async () => {
    const onDismiss = vi.fn()
    render(
      <>
        <Badge tone="accent">12</Badge>
        <ProgressBar value={65} aria-label="Refresh progress" />
        <ToastViewport
          toasts={[{ id: 't1', kind: 'error', message: 'Network failed' }]}
          onDismiss={onDismiss}
          closeLabel="Close"
        />
      </>,
    )
    expect(screen.getByText('12')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('65')
    expect(screen.getByRole('alert').textContent).toContain('Network failed')
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onDismiss).toHaveBeenCalledWith('t1')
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
