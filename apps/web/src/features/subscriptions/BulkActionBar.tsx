import { useState } from 'react'
import { FolderInput, Trash2 } from 'lucide-react'
import type { Folder } from '../../types'
import { useT } from '../../lib/useT'
import { Button, ContextMenu, type ContextMenuSection } from '../../design-system'

export interface BulkActionBarProps {
  selectedCount: number
  folders: Folder[]
  onClear: () => void
  onMove: (folderId?: string) => void
  onRequestDelete: () => void
}

export function BulkActionBar({ selectedCount, folders, onClear, onMove, onRequestDelete }: BulkActionBarProps) {
  const t = useT()
  const [moveAnchor, setMoveAnchor] = useState<DOMRect | null>(null)

  if (selectedCount === 0) return null

  const moveSections: ContextMenuSection[] = [
    {
      label: t('subs.bulk.moveTo'),
      items: [
        {
          id: 'default',
          label: t('subs.folder.default'),
          onSelect: () => onMove(undefined),
        },
        ...folders.map((folder) => ({
          id: folder.id,
          label: folder.name,
          onSelect: () => onMove(folder.id),
        })),
      ],
    },
  ]

  return (
    <>
      <div className="fixed bottom-20 left-1/2 z-[var(--z-nav)] flex max-w-[calc(100vw-20px)] -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-elevated/96 px-3 py-1.5 shadow-lg backdrop-blur sm:bottom-6">
        <span className="whitespace-nowrap px-1.5 text-xs font-semibold text-fg">
          {t('subs.selectedCount', { n: selectedCount })}
        </span>
        <Button variant="ghost" size="sm" onClick={onClear} className="rounded-full text-subtle">
          {t('subs.clearSelection')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={(event) => setMoveAnchor(event.currentTarget.getBoundingClientRect())}
          leftIcon={<FolderInput size={14} />}
          className="rounded-full text-muted"
        >
          {t('subs.bulk.move')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onRequestDelete}
          leftIcon={<Trash2 size={14} />}
          className="rounded-full text-danger hover:bg-danger-soft"
        >
          {t('subs.bulk.unsubscribe')}
        </Button>
      </div>

      {moveAnchor && (
        <ContextMenu
          open
          x={moveAnchor.left}
          y={Math.max(12, moveAnchor.top - 220)}
          sections={moveSections}
          onClose={() => setMoveAnchor(null)}
        />
      )}
    </>
  )
}
