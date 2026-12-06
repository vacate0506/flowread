import { useEffect, useRef, type RefObject } from 'react'

export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export interface UseFocusTrapOptions {
  /** Return false to skip Tab interception when another layer is above this container. */
  isTopmost?: () => boolean
  /** Optional delay before setting initial focus (defaults to requestAnimationFrame). */
  initialFocusDelayMs?: number
  /** Whether to move initial focus into the container on activation (default: true). */
  autoFocus?: boolean
  /** Whether to restore focus to the previously active element on deactivation (default: true). */
  restoreFocus?: boolean
}

function isHiddenInDom(element: HTMLElement): boolean {
  if (element.hidden || element.closest('[hidden], [inert]')) return true
  if (element.style.display === 'none' || element.style.visibility === 'hidden') return true
  return false
}

export function getVisibleFocusables(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
  if (candidates.length === 0) return []

  // Real browsers populate offsetParent / client rects; jsdom returns null / empty for all elements.
  const hasLayout =
    container.offsetParent !== null ||
    container.getClientRects().length > 0 ||
    candidates.some((element) => element.offsetParent !== null || element.getClientRects().length > 0)

  return candidates.filter((element) => {
    if (isHiddenInDom(element)) return false
    if (!hasLayout) return true
    return element.offsetParent !== null || element.getClientRects().length > 0
  })
}

export function findInitialFocusTarget(container: HTMLElement): HTMLElement {
  const visible = getVisibleFocusables(container)
  if (visible.length === 0) return container

  const autofocusTarget = visible.find(
    (element) => element.hasAttribute('data-autofocus') || Boolean(element.closest('[data-autofocus]')),
  )
  if (autofocusTarget) return autofocusTarget

  const body = container.querySelector<HTMLElement>('[data-focus-body]')
  if (body) {
    const bodyTarget = visible.find((element) => body.contains(element))
    if (bodyTarget) return bodyTarget
  }

  return visible[0]!
}

/**
 * Shared accessible focus trap for modals, sheets, and mobile menus.
 * Saves & restores previous focus, traps Tab / Shift+Tab within visible focusables,
 * and prioritizes [data-autofocus] -> [data-focus-body] -> first focusable -> container.
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  active: boolean,
  options: UseFocusTrapOptions = {},
): void {
  const { isTopmost, initialFocusDelayMs, autoFocus = true, restoreFocus = true } = options
  const isTopmostRef = useRef(isTopmost)
  isTopmostRef.current = isTopmost

  useEffect(() => {
    if (!active) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusInitial = (): void => {
      const container = containerRef.current
      if (!container) return
      if (container.contains(document.activeElement) && document.activeElement !== container) return
      findInitialFocusTarget(container).focus({ preventScroll: true })
    }

    let timerId: number | undefined
    let rafId: number | undefined
    if (autoFocus) {
      if (initialFocusDelayMs !== undefined && initialFocusDelayMs > 0) {
        timerId = window.setTimeout(focusInitial, initialFocusDelayMs)
      } else {
        rafId = window.requestAnimationFrame(focusInitial)
      }
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab') return
      if (isTopmostRef.current && !isTopmostRef.current()) return
      const container = containerRef.current
      if (!container) return

      const focusables = getVisibleFocusables(container)
      if (focusables.length === 0) {
        event.preventDefault()
        container.focus({ preventScroll: true })
        return
      }

      const first = focusables[0]!
      const last = focusables[focusables.length - 1]!
      const activeElement = document.activeElement

      if (!container.contains(activeElement) || activeElement === container) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey && activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId)
      if (rafId !== undefined) window.cancelAnimationFrame(rafId)
      document.removeEventListener('keydown', onKeyDown)
      if (restoreFocus) {
        previousFocus?.focus({ preventScroll: true })
      }
    }
  }, [containerRef, active, initialFocusDelayMs, autoFocus, restoreFocus])
}
