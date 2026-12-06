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
      <div className="fixed bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+12px)] left-1/2 z-[var(--z-nav)] flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-lg border border-line bg-elevated px-3 py-1.5 shadow-md sm:bottom-6">
        <span className="whitespace-nowrap px-2 text-xs font-medium tabular-nums text-fg">
          {t('subs.selectedCount', { n: selectedCount })}
        </span>
        <Button variant="ghost" size="sm" onClick={onClear} className="text-subtle">
          {t('subs.clearSelection')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={(event) => setMoveAnchor(event.currentTarget.getBoundingClientRect())}
          leftIcon={<FolderInput size={16} strokeWidth={1.5} />}
          className="text-muted"
        >
          {t('subs.bulk.move')}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onRequestDelete}
          leftIcon={<Trash2 size={16} strokeWidth={1.5} />}
          className="text-danger hover:bg-danger-soft"
        >
          {t('subs.bulk.unsubscribe')}
        </Button>
      </div>

      {moveAnchor && (
        <ContextMenu
          open
          x={moveAnchor.left}
          y={Math.max(12, moveAnchor.top - 8)}
          placement="top"
          sections={moveSections}
          onClose={() => setMoveAnchor(null)}
        />
      )}
    </>
  )
}
