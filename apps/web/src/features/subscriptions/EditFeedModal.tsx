import { useEffect, useState } from 'react'
import { AlertCircle } from 'lucide-react'
import type { Feed, Folder, Settings } from '../../types'
import { useT } from '../../lib/useT'
import { Button, Checkbox, Input, Modal, Select } from '../../design-system'
import { FeedIcon } from '../../components/FeedIcon'

export interface EditFeedModalProps {
  feed: Feed
  folders: Folder[]
  settings: Settings
  open: boolean
  onClose: () => void
  onSave: (patch: { title: string; url: string; folderId: string | null; useProxy: boolean }) => Promise<void>
}

export function EditFeedModal({ feed, folders, settings, open, onClose, onSave }: EditFeedModalProps) {
  const t = useT()
  const [draftTitle, setDraftTitle] = useState(feed.title)
  const [draftUrl, setDraftUrl] = useState(feed.url)
  const [draftFolder, setDraftFolder] = useState(feed.folderId ?? '')
  const [draftProxy, setDraftProxy] = useState(Boolean(feed.useProxy))
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setDraftTitle(feed.title)
    setDraftUrl(feed.url)
    setDraftFolder(feed.folderId ?? '')
    setDraftProxy(Boolean(feed.useProxy))
    setEditError(null)
    setSaving(false)
  }, [open, feed])

  const submit = async (): Promise<void> => {
    setSaving(true)
    setEditError(null)
    try {
      await onSave({
        title: draftTitle,
        url: draftUrl,
        folderId: draftFolder || null,
        useProxy: draftProxy,
      })
      onClose()
    } catch (error) {
      setEditError((error as Error).message || t('edit.fetchFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('edit.title')}
      subtitle={t('edit.subtitle')}
      closeLabel={t('common.close')}
      width="sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={saving}
            disabled={!draftTitle.trim() || !draftUrl.trim()}
            onClick={() => void submit()}
          >
            {saving ? t('edit.saving') : t('common.save')}
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3 pb-4">
        <FeedIcon feed={feed} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-fg">{feed.title}</p>
          <p className="truncate text-xs text-subtle">{feed.url}</p>
        </div>
      </div>

      <label className="mb-1.5 block text-xs font-medium text-muted" htmlFor="feed-edit-title">
        {t('edit.name')}
      </label>
      <Input
        id="feed-edit-title"
        data-autofocus
        value={draftTitle}
        onChange={(event) => setDraftTitle(event.target.value)}
        className="mb-3"
        autoComplete="off"
      />

      <label className="mb-1.5 block text-xs font-medium text-muted" htmlFor="feed-edit-url">
        {t('edit.url')}
      </label>
      <Input
        id="feed-edit-url"
        mono
        size="sm"
        error={Boolean(editError)}
        aria-describedby={editError ? 'edit-feed-error' : undefined}
        value={draftUrl}
        onChange={(event) => {
          setDraftUrl(event.target.value)
          setEditError(null)
        }}
        spellCheck={false}
        autoComplete="off"
      />
      <p className="mt-1 text-xs leading-relaxed text-subtle">{t('edit.urlHint')}</p>

      <label className="mb-1.5 mt-3 block text-xs font-medium text-muted" htmlFor="feed-edit-folder">
        {t('add.folder')}
      </label>
      <Select
        id="feed-edit-folder"
        value={draftFolder}
        onChange={(event) => setDraftFolder(event.target.value)}
        wrapperClassName="w-full"
      >
        <option value="">{t('add.folder.none')}</option>
        {folders.map((folder) => (
          <option key={folder.id} value={folder.id}>
            {folder.name}
          </option>
        ))}
      </Select>

      {settings.proxy.enabled && settings.proxy.mode === 'selected' && (
        <Checkbox
          className="mt-3"
          checked={draftProxy}
          onChange={(event) => setDraftProxy(event.target.checked)}
          label={t('add.proxy')}
        />
      )}

      {editError && (
        <div
          id="edit-feed-error"
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger"
        >
          <AlertCircle size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" />
          <span>{editError}</span>
        </div>
      )}
    </Modal>
  )
}
