import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../../lib/store'
import { useCapabilities } from '../../platform'
import type { Feed } from '../../types'

export interface DragTarget {
  feedId: string
  position: 'before' | 'after'
}

export function useFeedDragReorder() {
  const { feedDragReorder } = useCapabilities()
  const dropFeed = useAppStore((state) => state.dropFeed)

  const [dragId, setDragId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DragTarget | null>(null)
  const [folderOver, setFolderOver] = useState<string | null>(null)
  const suppressClick = useRef(false)
  const rafRef = useRef<number | null>(null)
  const latestCoords = useRef<{ x: number; y: number } | null>(null)
  const pointerDrag = useRef<{
    id: string
    pointerId: number
    target: DragTarget | null
    folderId: string | null
    link: HTMLAnchorElement | null
    handle: HTMLElement | null
  } | null>(null)
  const pointerCleanup = useRef<(() => void) | null>(null)

  useEffect(() => () => pointerCleanup.current?.(), [])

  const resetDrag = (): void => {
    setDragId(null)
    setDropTarget(null)
    setFolderOver(null)
  }

  useEffect(() => {
    if (!dragId) return
    const preventDefault = (event: DragEvent): void => {
      if (event.dataTransfer?.types.includes('application/x-flowread-feed')) event.preventDefault()
    }
    window.addEventListener('dragover', preventDefault)
    window.addEventListener('drop', preventDefault)
    return () => {
      window.removeEventListener('dragover', preventDefault)
      window.removeEventListener('drop', preventDefault)
    }
  }, [dragId])

  const handleDragStart = (feedId: string) => (event: React.DragEvent): void => {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('application/x-flowread-feed', feedId)
    event.dataTransfer.setData('text/plain', feedId)
    suppressClick.current = true
    setDragId(feedId)
  }

  const handleDragEnd = (): void => {
    window.setTimeout(() => {
      suppressClick.current = false
    }, 80)
    resetDrag()
  }

  const handleRowDragOver = (feed: Feed) => (event: React.DragEvent): void => {
    if (!dragId || dragId === feed.id) return
    event.preventDefault()
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
    setDropTarget((current) =>
      current?.feedId === feed.id && current.position === position ? current : { feedId: feed.id, position },
    )
  }

  const handleRowDrop = (feed: Feed) => (event: React.DragEvent): void => {
    event.preventDefault()
    event.stopPropagation()
    if (!dragId || dragId === feed.id) {
      resetDrag()
      return
    }
    const position = dropTarget?.feedId === feed.id ? dropTarget.position : 'before'
    void dropFeed(dragId, {
      ...(position === 'before' ? { beforeFeedId: feed.id } : { afterFeedId: feed.id }),
      folderId: feed.folderId ?? null,
    })
    resetDrag()
  }

  const handleFolderDrop = (folderId: string) => (event: React.DragEvent): void => {
    event.preventDefault()
    event.stopPropagation()
    if (dragId) void dropFeed(dragId, { folderId })
    resetDrag()
  }

  const stopPointerListeners = (): void => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    latestCoords.current = null
    pointerCleanup.current?.()
    pointerCleanup.current = null
  }

  const runHitTest = (): void => {
    rafRef.current = null
    const drag = pointerDrag.current
    const coords = latestCoords.current
    if (!drag || !coords) return

    const under = document.elementFromPoint(coords.x, coords.y) as HTMLElement | null
    const row = under?.closest<HTMLElement>('[data-feed-row]')
    const folder = under?.closest<HTMLElement>('[data-folder-row]')
    if (row?.dataset.feedRow && row.dataset.feedRow !== drag.id) {
      const rect = row.getBoundingClientRect()
      const position = coords.y < rect.top + rect.height / 2 ? 'before' : 'after'
      drag.target = { feedId: row.dataset.feedRow, position }
      drag.folderId = null
      setDropTarget((current) =>
        current?.feedId === drag.target?.feedId && current?.position === drag.target?.position ? current : drag.target,
      )
      setFolderOver(null)
    } else if (folder?.dataset.folderRow) {
      drag.folderId = folder.dataset.folderRow
      drag.target = null
      setDropTarget(null)
      setFolderOver((current) => (current === drag.folderId ? current : drag.folderId))
    } else {
      drag.target = null
      drag.folderId = null
      setDropTarget(null)
      setFolderOver(null)
    }

    const scroller = document.querySelector<HTMLElement>('aside [data-feed-scroll]')
    if (scroller) {
      const rect = scroller.getBoundingClientRect()
      if (coords.y < rect.top + 44) scroller.scrollTop -= 14
      else if (coords.y > rect.bottom - 44) scroller.scrollTop += 14
    }
  }

  const movePointerDrag = (event: PointerEvent): void => {
    const drag = pointerDrag.current
    if (!drag || drag.pointerId !== event.pointerId) return
    event.preventDefault()
    latestCoords.current = { x: event.clientX, y: event.clientY }
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(runHitTest)
    }
  }

  const finishPointerDrag = (drop: boolean): void => {
    const drag = pointerDrag.current
    if (!drag) return
    pointerDrag.current = null
    stopPointerListeners()
    if (drag.handle) {
      try {
        if (drag.handle.hasPointerCapture?.(drag.pointerId)) {
          drag.handle.releasePointerCapture(drag.pointerId)
        }
      } catch {
        // Ignore capture release errors on detached elements.
      }
    }
    drag.link?.setAttribute('draggable', 'true')
    if (drop) {
      if (drag.folderId) {
        void dropFeed(drag.id, { folderId: drag.folderId })
      } else if (drag.target) {
        const targetFeed = useAppStore.getState().feeds.find((feed) => feed.id === drag.target?.feedId)
        void dropFeed(drag.id, {
          ...(drag.target.position === 'before'
            ? { beforeFeedId: drag.target.feedId }
            : { afterFeedId: drag.target.feedId }),
          folderId: targetFeed?.folderId ?? null,
        })
      }
    }
    resetDrag()
    window.setTimeout(() => {
      suppressClick.current = false
    }, 250)
  }

  const startPointerDrag =
    (feedId: string) =>
    (event: React.PointerEvent<HTMLButtonElement>): void => {
      if (!feedDragReorder) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.preventDefault()
      event.stopPropagation()
      stopPointerListeners()
      const handle = event.currentTarget
      const link = handle.closest('[data-feed-row]')?.querySelector<HTMLAnchorElement>('a') ?? null
      link?.setAttribute('draggable', 'false')
      try {
        handle.setPointerCapture?.(event.pointerId)
      } catch {
        // Pointer capture may be unsupported in synthetic environments.
      }
      pointerDrag.current = {
        id: feedId,
        pointerId: event.pointerId,
        target: null,
        folderId: null,
        link,
        handle,
      }
      suppressClick.current = true
      setDragId(feedId)
      setDropTarget(null)
      setFolderOver(null)

      const onMove = (native: PointerEvent): void => movePointerDrag(native)
      const onUp = (native: PointerEvent): void => {
        if (pointerDrag.current?.pointerId === native.pointerId) finishPointerDrag(true)
      }
      const onCancel = (native: PointerEvent): void => {
        if (pointerDrag.current?.pointerId === native.pointerId) finishPointerDrag(false)
      }
      const onLostCapture = (): void => finishPointerDrag(false)
      const onBlur = (): void => finishPointerDrag(false)

      window.addEventListener('pointermove', onMove, { passive: false })
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onCancel)
      window.addEventListener('blur', onBlur)
      handle.addEventListener('lostpointercapture', onLostCapture)
      pointerCleanup.current = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        window.removeEventListener('pointercancel', onCancel)
        window.removeEventListener('blur', onBlur)
        handle.removeEventListener('lostpointercapture', onLostCapture)
      }
    }

  const moveFeedByKeyboard = (feed: Feed, direction: 'up' | 'down'): void => {
    if (!feedDragReorder) return
    const { feeds, folders } = useAppStore.getState()
    const validFolderIds = new Set(folders.map((folder) => folder.id))
    const folderKey = feed.folderId && validFolderIds.has(feed.folderId) ? feed.folderId : null
    const siblings = feeds.filter((candidate) => {
      const candidateFolder =
        candidate.folderId && validFolderIds.has(candidate.folderId) ? candidate.folderId : null
      return candidateFolder === folderKey
    })
    const index = siblings.findIndex((candidate) => candidate.id === feed.id)
    if (index < 0) return
    if (direction === 'up' && index > 0) {
      const previous = siblings[index - 1]
      if (previous) void dropFeed(feed.id, { beforeFeedId: previous.id, folderId: folderKey })
    } else if (direction === 'down' && index < siblings.length - 1) {
      const next = siblings[index + 1]
      if (next) void dropFeed(feed.id, { afterFeedId: next.id, folderId: folderKey })
    }
  }

  return {
    reorderEnabled: feedDragReorder,
    dragId,
    dropTarget,
    setDropTarget,
    folderOver,
    setFolderOver,
    suppressClick,
    handleDragStart,
    handleDragEnd,
    handleRowDragOver,
    handleRowDrop,
    handleFolderDrop,
    startPointerDrag,
    moveFeedByKeyboard,
  }
}
