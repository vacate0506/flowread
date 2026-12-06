import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, CheckCheck, Copy, ExternalLink, FolderInput, Globe2, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { cn, copyText } from '../lib/utils'
import { normalizeProxyUrl } from '../lib/proxy'
import { ContextMenu, Modal, type ContextMenuSection } from '../design-system'
import { ConfirmDialog } from './ConfirmDialog'
import { EditFeedModal } from '../features/subscriptions/EditFeedModal'

interface FeedContextMenuProps {
  feedId: string
  x: number
  y: number
  open: boolean
  onClose: () => void
}

/** Right-click / overflow actions for a subscription, shared by the sidebar and subscriptions page. */
export function FeedContextMenu({ feedId, x, y, open, onClose }: FeedContextMenuProps) {
  const t = useT()
  const navigate = useNavigate()
  const feed = useAppStore((state) => state.feeds.find((candidate) => candidate.id === feedId))
  const folders = useAppStore((state) => state.folders)
  const settings = useAppStore((state) => state.settings)
  const refreshFeed = useAppStore((state) => state.refreshFeed)
  const setFeedProxy = useAppStore((state) => state.setFeedProxy)
  const editFeed = useAppStore((state) => state.editFeed)
  const markAllRead = useAppStore((state) => state.markAllRead)
  const moveFeed = useAppStore((state) => state.moveFeed)
  const removeFeed = useAppStore((state) => state.removeFeed)
  const toast = useAppStore((state) => state.toast)

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)

  useEffect(() => {
    if (!feed) onClose()
  }, [feed, onClose])

  if (!feed) return null

  const compactFolderMenu = folders.length > 4

  const folderSection: ContextMenuSection = compactFolderMenu
    ? {
        items: [
          {
            id: 'move-folder-modal',
            label: t('menu.moveTo'),
            icon: <FolderInput size={15} strokeWidth={1.5} />,
            onSelect: () => setMoveOpen(true),
          },
        ],
      }
    : {
        label: t('menu.moveTo'),
        items: [
          {
            id: 'folder-none',
            label: t('subs.folder.default'),
            checked: !feed.folderId,
            onSelect: () => void moveFeed(feed.id, undefined),
          },
          ...folders.map((folder) => ({
            id: `folder-${folder.id}`,
            label: folder.name,
            checked: feed.folderId === folder.id,
            onSelect: () => void moveFeed(feed.id, folder.id),
          })),
        ],
      }

  const sections: ContextMenuSection[] = [
    {
      items: [
        {
          id: 'open',
          label: t('menu.open'),
          icon: <ExternalLink size={15} strokeWidth={1.5} />,
          onSelect: () => navigate(`/feed/${feed.id}`),
        },
        {
          id: 'refresh',
          label: t('menu.refresh'),
          icon: <RefreshCw size={15} strokeWidth={1.5} />,
          onSelect: () => void refreshFeed(feed.id),
        },
        {
          id: 'read',
          label: t('menu.markAllRead'),
          icon: <CheckCheck size={15} strokeWidth={1.5} />,
          onSelect: () => void markAllRead(feed.id),
        },
      ],
    },
    folderSection,
    ...(settings.proxy.enabled &&
    settings.proxy.mode === 'selected' &&
    normalizeProxyUrl(settings.proxy.url)
      ? [
          {
            label: t('settings.section.proxy'),
            items: [
              {
                id: 'proxy',
                label: t('menu.proxy'),
                icon: <Globe2 size={15} strokeWidth={1.5} />,
                checked: Boolean(feed.useProxy),
                onSelect: () => void setFeedProxy(feed.id, !feed.useProxy),
              },
            ],
          },
        ]
      : []),
    {
      items: [
        {
          id: 'edit',
          label: t('menu.edit'),
          icon: <Pencil size={15} strokeWidth={1.5} />,
          onSelect: () => setEditOpen(true),
        },
        {
          id: 'copy',
          label: t('menu.copyUrl'),
          icon: <Copy size={15} strokeWidth={1.5} />,
          onSelect: () => {
            void copyText(feed.url).then((ok) => {
              if (ok) toast(t('toast.copied'), 'success')
            })
          },
        },
        {
          id: 'delete',
          label: t('menu.delete'),
          icon: <Trash2 size={15} strokeWidth={1.5} />,
          danger: true,
          onSelect: () => setDeleteOpen(true),
        },
      ],
    },
  ]

  return (
    <>
      <ContextMenu open={open} x={x} y={y} sections={sections} onClose={onClose} />
      <Modal
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        title={t('menu.moveTo')}
        subtitle={feed.title}
        closeLabel={t('common.close')}
        width="sm"
      >
        <div className="max-h-[50vh] space-y-1 overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              void moveFeed(feed.id, undefined)
              setMoveOpen(false)
            }}
            className={cn(
              'flex min-h-[var(--control-height-md)] w-full items-center justify-between rounded-md px-3 text-left text-sm transition-colors hover:bg-hover',
              !feed.folderId ? 'bg-active font-medium text-fg' : 'text-fg',
            )}
          >
            <span className="truncate">{t('subs.folder.default')}</span>
            {!feed.folderId && <Check size={16} strokeWidth={1.5} className="shrink-0 text-accent" />}
          </button>
          {folders.map((folder) => {
            const selected = feed.folderId === folder.id
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => {
                  void moveFeed(feed.id, folder.id)
                  setMoveOpen(false)
                }}
                className={cn(
                  'flex min-h-[var(--control-height-md)] w-full items-center justify-between rounded-md px-3 text-left text-sm transition-colors hover:bg-hover',
                  selected ? 'bg-active font-medium text-fg' : 'text-fg',
                )}
              >
                <span className="truncate">{folder.name}</span>
                {selected && <Check size={16} strokeWidth={1.5} className="shrink-0 text-accent" />}
              </button>
            )
          })}
        </div>
      </Modal>
      <EditFeedModal
        feed={feed}
        folders={folders}
        settings={settings}
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSave={(patch) => editFeed(feed.id, patch)}
      />
      <ConfirmDialog
        open={deleteOpen}
        title={t('subs.feed.delete')}
        message={t('subs.feed.deleteConfirm', { name: feed.title })}
        confirmLabel={t('subs.feed.delete')}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false)
          void removeFeed(feed.id)
        }}
      />
    </>
  )
}
