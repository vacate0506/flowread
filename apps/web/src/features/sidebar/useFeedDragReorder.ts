import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../../lib/store'
import { useCapabilities } from '../../platform'
import type { Feed } from '../../types'

export interface DragTarget {
  feedId: string
  position: 'before' | 'after'
}

export function useFeedDragReorder() {
  const { feedDragReorder, pointerMode } = useCapabilities()
  const dropFeed = useAppStore((state) => state.dropFeed)

  const [dragId, setDragId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DragTarget | null>(null)
  const [folderOver, setFolderOver] = useState<string | null>(null)
  const suppressClick = useRef(false)
  const pointerDrag = useRef<{
    id: string
    pointerId: number
    target: DragTarget | null
    folderId: string | null
    link: HTMLAnchorElement | null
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
    pointerCleanup.current?.()
    pointerCleanup.current = null
  }

  const movePointerDrag = (event: PointerEvent): void => {
    const drag = pointerDrag.current
    if (!drag || drag.pointerId !== event.pointerId) return
    event.preventDefault()
    const under = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null
    const row = under?.closest<HTMLElement>('[data-feed-row]')
    const folder = under?.closest<HTMLElement>('[data-folder-row]')
    if (row?.dataset.feedRow && row.dataset.feedRow !== drag.id) {
      const rect = row.getBoundingClientRect()
      const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
      drag.target = { feedId: row.dataset.feedRow, position }
      drag.folderId = null
      setDropTarget(drag.target)
      setFolderOver(null)
    } else if (folder?.dataset.folderRow) {
      drag.folderId = folder.dataset.folderRow
      drag.target = null
      setDropTarget(null)
      setFolderOver(drag.folderId)
    } else {
      drag.target = null
      drag.folderId = null
      setDropTarget(null)
      setFolderOver(null)
    }

    const scroller = document.querySelector<HTMLElement>('aside [data-feed-scroll]')
    if (scroller) {
      const rect = scroller.getBoundingClientRect()
      if (event.clientY < rect.top + 44) scroller.scrollTop -= 14
      else if (event.clientY > rect.bottom - 44) scroller.scrollTop += 14
    }
  }

  const finishPointerDrag = (drop: boolean): void => {
    const drag = pointerDrag.current
    if (!drag) return
    pointerDrag.current = null
    stopPointerListeners()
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
    (event: React.PointerEvent<HTMLSpanElement>): void => {
      if (!feedDragReorder) return
      // Desktop mouse uses native HTML5 drag; touch/pen pointers use pointer hit-testing.
      if (event.pointerType === 'mouse' && pointerMode === 'fine') return
      event.preventDefault()
      event.stopPropagation()
      stopPointerListeners()
      const link = event.currentTarget.closest<HTMLAnchorElement>('a')
      link?.setAttribute('draggable', 'false')
      pointerDrag.current = {
        id: feedId,
        pointerId: event.pointerId,
        target: null,
        folderId: null,
        link,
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
      window.addEventListener('pointermove', onMove, { passive: false })
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onCancel)
      pointerCleanup.current = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        window.removeEventListener('pointercancel', onCancel)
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
  }
}
