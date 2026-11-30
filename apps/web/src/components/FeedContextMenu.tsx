import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCheck, Copy, ExternalLink, Globe2, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { copyText } from '../lib/utils'
import { normalizeProxyUrl } from '../lib/proxy'
import { ContextMenu, type ContextMenuSection } from '../design-system'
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

  useEffect(() => {
    if (!feed) onClose()
  }, [feed, onClose])

  if (!feed) return null

  const sections: ContextMenuSection[] = [
    {
      items: [
        {
          id: 'open',
          label: t('menu.open'),
          icon: <ExternalLink size={14} />,
          onSelect: () => navigate(`/feed/${feed.id}`),
        },
        {
          id: 'refresh',
          label: t('menu.refresh'),
          icon: <RefreshCw size={14} />,
          onSelect: () => void refreshFeed(feed.id),
        },
        {
          id: 'read',
          label: t('menu.markAllRead'),
          icon: <CheckCheck size={14} />,
          onSelect: () => void markAllRead(feed.id),
        },
      ],
    },
    {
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
    },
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
                icon: <Globe2 size={14} />,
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
          icon: <Pencil size={14} />,
          onSelect: () => setEditOpen(true),
        },
        {
          id: 'copy',
          label: t('menu.copyUrl'),
          icon: <Copy size={14} />,
          onSelect: () => {
            void copyText(feed.url).then((ok) => {
              if (ok) toast(t('toast.copied'), 'success')
            })
          },
        },
        {
          id: 'delete',
          label: t('menu.delete'),
          icon: <Trash2 size={14} />,
          danger: true,
          onSelect: () => setDeleteOpen(true),
        },
      ],
    },
  ]

  return (
    <>
      <ContextMenu open={open} x={x} y={y} sections={sections} onClose={onClose} />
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
