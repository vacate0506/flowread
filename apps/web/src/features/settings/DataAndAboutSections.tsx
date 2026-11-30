import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  FileUp,
  HardDrive,
  Info,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react'
import { useAppStore } from '../../lib/store'
import { useT } from '../../lib/useT'
import { usePlatform } from '../../platform'
import { downloadBlob, formatBytes } from '../../lib/utils'
import { proxyForAi } from '../../lib/proxy'
import {
  checkForUpdates,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_URL,
  type UpdateCheckResult,
} from '../../lib/updater'
import { Badge, Button, Checkbox, ProgressBar, SettingsSectionCard } from '../../design-system'
import { FeedIcon } from '../../components/FeedIcon'
import { OpmlImportButton } from '../../components/OpmlImportButton'

export function DataSection({
  modalOpen,
  onRequestClear,
}: {
  modalOpen: boolean
  onRequestClear: () => void
}) {
  const t = useT()
  const feeds = useAppStore((state) => state.feeds)
  const articles = useAppStore((state) => state.articles)
  const folders = useAppStore((state) => state.folders)
  const exportOpml = useAppStore((state) => state.exportOpml)
  const exportBackup = useAppStore((state) => state.exportBackup)
  const importBackup = useAppStore((state) => state.importBackup)
  const refreshAll = useAppStore((state) => state.refreshAll)
  const refreshing = useAppStore((state) => state.refreshing)
  const toast = useAppStore((state) => state.toast)

  const [includeKey, setIncludeKey] = useState(false)
  const [backupBusy, setBackupBusy] = useState(false)
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null)
  const backupInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!modalOpen) return
    let cancelled = false
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((estimate) => {
          if (!cancelled) setStorage({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 })
        })
        .catch(() => undefined)
    }
    return () => {
      cancelled = true
    }
  }, [modalOpen, articles.length, feeds.length])

  const exportConfig = (): void => {
    const json = exportBackup(includeKey)
    downloadBlob(json, `flowread-config-${new Date().toISOString().slice(0, 10)}.json`, 'application/json')
    toast(t('backup.exported'), 'success')
  }

  const importConfig = async (file: File): Promise<void> => {
    setBackupBusy(true)
    try {
      const text = await file.text()
      const result = await importBackup(text)
      toast(t('backup.imported', { feeds: result.feeds, folders: result.folders }), 'success')
    } catch (error) {
      toast(`${t('backup.invalid')}：${(error as Error).message}`, 'error')
    } finally {
      setBackupBusy(false)
    }
  }

  return (
    <SettingsSectionCard id="settings-data" title={t('settings.section.data')} icon={<Download size={14} />}>
      <div className="py-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-fg">{t('backup.title')}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{t('backup.note')}</p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-1.5">
            <Button variant="outline" size="sm" onClick={exportConfig} leftIcon={<FileDown size={14} />}>
              {t('backup.export')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={backupBusy}
              onClick={() => backupInputRef.current?.click()}
              leftIcon={<FileUp size={14} />}
            >
              {t('backup.import')}
            </Button>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void importConfig(file)
              }}
            />
          </div>
        </div>
        <Checkbox
          className="mt-2.5"
          checked={includeKey}
          onChange={(event) => setIncludeKey(event.target.checked)}
          label={t('backup.includeKey')}
          description={t('backup.includeKeyHint')}
        />
      </div>

      <div className="py-3">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5">
          <OpmlImportButton size="sm" />
          <Button
            variant="outline"
            size="sm"
            onClick={exportOpml}
            disabled={feeds.length === 0}
            leftIcon={<Upload size={14} />}
          >
            {t('settings.data.export')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            loading={refreshing.running}
            disabled={feeds.length === 0}
            onClick={() => void refreshAll()}
            leftIcon={<RefreshCw size={14} />}
          >
            {t('settings.data.refresh')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onRequestClear}
            disabled={feeds.length === 0 && articles.length === 0}
            leftIcon={<Trash2 size={14} />}
            className="text-danger hover:bg-danger-soft"
          >
            {t('settings.data.clear')}
          </Button>
        </div>
        <p className="mt-2 text-xs text-subtle">
          {t('settings.data.storage', { articles: articles.length, feeds: feeds.length })} ·{' '}
          {t('settings.data.foldersCount', { n: folders.length })}
        </p>
      </div>

      <div className="py-3">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
              <HardDrive size={16} />
            </span>
            <div>
              <p className="text-sm font-medium text-fg">{t('storage.title')}</p>
              <p className="text-xs text-subtle">
                {t('storage.summary', {
                  articles: articles.length,
                  feeds: feeds.length,
                  folders: folders.length,
                })}
              </p>
            </div>
          </div>
          <span className="text-xs tabular-nums text-subtle">
            {storage && storage.quota > 0
              ? t('storage.usage', { used: formatBytes(storage.usage), quota: formatBytes(storage.quota) })
              : t('storage.unavailable')}
          </span>
        </div>
        {storage && storage.quota > 0 && (
          <ProgressBar
            className="mt-2.5"
            value={(storage.usage / storage.quota) * 100}
            aria-label={t('storage.title')}
          />
        )}
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-subtle">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-success" />
          {t('storage.localOnly')}
        </p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-success">
          <CheckCircle2 size={14} />
          {t('storage.autoSaved')}
        </p>
      </div>
    </SettingsSectionCard>
  )
}

export function AboutSection({ version, modalOpen }: { version: string; modalOpen: boolean }) {
  const t = useT()
  const platform = usePlatform()
  const settings = useAppStore((state) => state.settings)

  const [updateState, setUpdateState] = useState<
    | { status: 'idle' }
    | { status: 'checking' }
    | { status: 'done'; result: UpdateCheckResult }
    | { status: 'error'; message: string }
  >({ status: 'idle' })

  useEffect(() => {
    if (modalOpen) setUpdateState({ status: 'idle' })
  }, [modalOpen])

  const runUpdateCheck = async (): Promise<void> => {
    setUpdateState({ status: 'checking' })
    try {
      const result = await checkForUpdates(version, proxyForAi(settings))
      setUpdateState({ status: 'done', result })
    } catch (error) {
      setUpdateState({ status: 'error', message: (error as Error).message })
    }
  }

  return (
    <SettingsSectionCard id="settings-about" title={t('settings.section.about')} icon={<Info size={14} />}>
      <div className="flex items-start gap-3 py-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft">
          <FeedIcon feed={{ id: 'flowread', title: 'F', iconUrl: '/favicon.svg' }} size={22} />
        </div>
        <div className="min-w-0 flex-1 text-xs leading-relaxed text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-fg">FlowRead</p>
            <Badge tone="neutral">v{version}</Badge>
          </div>
          <p className="mt-1">{t('settings.about.desc')}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-fg">{t('settings.about.github')}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">{t('settings.about.starHint')}</p>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => {
              event.preventDefault()
              void platform.openExternal(GITHUB_REPO_URL)
            }}
            className="mt-1 inline-flex items-center gap-1 break-all font-mono text-xs text-accent hover:underline"
          >
            {GITHUB_REPO_URL}
            <ExternalLink size={12} className="shrink-0" />
          </a>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void platform.openExternal(GITHUB_REPO_URL)}
          leftIcon={<Star size={14} className="text-accent" />}
          className="self-start sm:self-center"
        >
          {t('settings.about.starButton')}
        </Button>
      </div>

      <div className="py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            loading={updateState.status === 'checking'}
            onClick={() => void runUpdateCheck()}
            leftIcon={<RefreshCw size={14} />}
          >
            {updateState.status === 'checking' ? t('settings.about.checking') : t('settings.about.checkUpdate')}
          </Button>

          {updateState.status === 'done' && updateState.result.status === 'latest' && (
            <span className="flex items-center gap-1 text-xs text-success">
              <CheckCircle2 size={14} />
              {t('settings.about.upToDate', { version: updateState.result.currentVersion })}
            </span>
          )}

          {updateState.status === 'done' && updateState.result.status === 'available' && (
            <>
              <Badge tone="accent" size="sm">
                {t('settings.about.updateAvailable', { version: updateState.result.latestVersion })}
              </Badge>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void platform.openExternal(updateState.result.releaseUrl)}
                rightIcon={<ArrowUpRight size={14} />}
              >
                {t('settings.about.download')}
              </Button>
            </>
          )}

          {updateState.status === 'error' && (
            <>
              <span className="flex items-center gap-1 text-xs text-danger">
                <XCircle size={14} className="shrink-0" />
                {t('settings.about.updateFailed', { msg: updateState.message })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void platform.openExternal(GITHUB_RELEASES_URL)}
                rightIcon={<ExternalLink size={12} />}
              >
                {t('settings.about.releases')}
              </Button>
            </>
          )}
        </div>
      </div>
    </SettingsSectionCard>
  )
}

export function DataAndAboutSections({
  version,
  modalOpen,
  onRequestClear,
}: {
  version: string
  modalOpen: boolean
  onRequestClear: () => void
}) {
  return (
    <>
      <DataSection modalOpen={modalOpen} onRequestClear={onRequestClear} />
      <AboutSection version={version} modalOpen={modalOpen} />
    </>
  )
}
