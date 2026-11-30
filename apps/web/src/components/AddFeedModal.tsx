import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Plus, Rss } from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { Button, Checkbox, Input, Modal, Select } from '../design-system'

const SAMPLES = [
  { labelKey: 'add.sample.solidot', url: 'https://www.solidot.org/index.rss' },
  { labelKey: 'add.sample.hn', url: 'https://news.ycombinator.com/rss' },
  { labelKey: 'add.sample.ruanyifeng', url: 'http://www.ruanyifeng.com/blog/atom.xml' },
  { labelKey: 'add.sample.antfu', url: 'https://antfu.me/feed.xml' },
]

export function AddFeedModal() {
  const t = useT()
  const navigate = useNavigate()
  const open = useAppStore((state) => state.addFeedOpen)
  const setOpen = useAppStore((state) => state.setAddFeedOpen)
  const folders = useAppStore((state) => state.folders)
  const settings = useAppStore((state) => state.settings)
  const addFeed = useAppStore((state) => state.addFeed)
  const toast = useAppStore((state) => state.toast)

  const [url, setUrl] = useState('')
  const [folderId, setFolderId] = useState('')
  const [useProxy, setUseProxy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setUrl('')
      setFolderId('')
      setUseProxy(false)
      setError(null)
      setBusy(false)
    }
  }, [open])

  const submit = async (raw?: string): Promise<void> => {
    const target = (raw ?? url).trim()
    if (!target) {
      setError(t('add.url.placeholder'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const result = await addFeed(target, folderId || undefined, useProxy)
      toast(t('add.success', { name: result.feed.title, n: result.count }), 'success')
      setOpen(false)
      navigate(`/feed/${result.feed.id}`)
    } catch (submitError) {
      setError((submitError as Error).message || t('add.fail'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      closeLabel={t('common.close')}
      title={
        <span className="flex items-center gap-2">
          <Rss size={16} className="text-accent" />
          {t('add.title')}
        </span>
      }
      subtitle={t('add.subtitle')}
      width="sm"
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={busy}
            leftIcon={<Plus size={14} />}
            onClick={() => void submit()}
          >
            {busy ? t('add.submitting') : t('add.submit')}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <label className="mb-1.5 block text-xs font-medium text-muted" htmlFor="feed-url">
          {t('add.url.label')}
        </label>
        <Input
          id="feed-url"
          value={url}
          error={Boolean(error)}
          onChange={(event) => {
            setUrl(event.target.value)
            setError(null)
          }}
          placeholder={t('add.url.placeholder')}
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
        />

        <div className="mt-3">
          <label className="mb-1.5 block text-xs font-medium text-muted" htmlFor="feed-folder">
            {t('add.folder')}
          </label>
          <Select
            id="feed-folder"
            value={folderId}
            onChange={(event) => setFolderId(event.target.value)}
            wrapperClassName="w-full"
          >
            <option value="">{t('add.folder.none')}</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </Select>
        </div>

        {settings.proxy.enabled && settings.proxy.mode === 'selected' && (
          <Checkbox
            className="mt-3"
            checked={useProxy}
            onChange={(event) => setUseProxy(event.target.checked)}
            label={t('add.proxy')}
          />
        )}

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-subtle">{t('add.samples')}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {SAMPLES.map((sample) => (
              <button
                key={sample.url}
                type="button"
                disabled={busy}
                onClick={() => void submit(sample.url)}
                className="flex min-h-[var(--control-height-sm)] items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-left text-xs text-muted transition-colors hover:border-accent/40 hover:bg-accent-soft/50 hover:text-fg disabled:opacity-45"
              >
                <span className="truncate">{t(sample.labelKey)}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-subtle">{t('add.hint')}</p>
      </form>
    </Modal>
  )
}
