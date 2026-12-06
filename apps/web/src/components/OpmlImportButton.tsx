import { useCallback, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { AlertCircle, FolderInput } from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { useCapabilities } from '../platform'
import { cn } from '../lib/utils'
import { Button, Modal, type ButtonSize, type ButtonVariant } from '../design-system'
import { ConfirmDialog } from './ConfirmDialog'

interface SkippedFeedItem {
  title: string
  url: string
  error: string
}

interface SkippedReport {
  text: string
  feeds: number
  articles: number
  skipped: SkippedFeedItem[]
}

export interface OpmlImportController {
  trigger: () => void
  cancel: () => void
  busy: boolean
  progressLabel: string
  dialogs: ReactNode
}

/** Shared OPML import controller with live progress, cancellation, and skipped-feed recovery. */
export function useOpmlImport(): OpmlImportController {
  const t = useT()
  const { opmlAcceptMime } = useCapabilities()
  const importOpml = useAppStore((state) => state.importOpml)
  const opmlImport = useAppStore((state) => state.opmlImport)
  const toast = useAppStore((state) => state.toast)

  const inputRef = useRef<HTMLInputElement>(null)
  const busyRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<{ text: string; skipped: number; reason: string } | null>(null)
  const [skippedReport, setSkippedReport] = useState<SkippedReport | null>(null)

  const isBusy = busy || opmlImport.running

  const trigger = useCallback(() => {
    if (busyRef.current || opmlImport.running) return
    inputRef.current?.click()
  }, [opmlImport.running])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const closeSkippedReport = useCallback(() => setSkippedReport(null), [])

  const onFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || busyRef.current) return
    busyRef.current = true
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const text = await file.text()
      const result = await importOpml(text, { signal: controller.signal })
      const skipped = result.skipped.length
      if (result.aborted) {
        toast(
          result.feeds > 0
            ? `${t('onboarding.cancelled')} · ${t('onboarding.imported', { feeds: result.feeds, articles: result.articles })}`
            : t('onboarding.cancelled'),
          'info',
        )
        return
      }
      if (result.feeds === 0 && skipped > 0) {
        setPending({ text, skipped, reason: result.skipped[0]?.error ?? '' })
        return
      }
      if (skipped > 0) {
        setSkippedReport({
          text,
          feeds: result.feeds,
          articles: result.articles,
          skipped: result.skipped,
        })
        return
      }
      toast(
        t('onboarding.imported', {
          feeds: result.feeds,
          articles: result.articles,
        }),
        'success',
      )
    } catch (error) {
      toast((error as Error).message || t('toast.error'), 'error')
    } finally {
      abortRef.current = null
      busyRef.current = false
      setBusy(false)
    }
  }

  const importUnverifiedFromText = async (text: string): Promise<void> => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      const result = await importOpml(text, { allowUnverified: true })
      toast(t('onboarding.unverifiedImported', { feeds: result.feeds }), 'info')
    } catch (error) {
      toast((error as Error).message || t('toast.error'), 'error')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const importUnverified = async (): Promise<void> => {
    if (!pending) return
    const text = pending.text
    setPending(null)
    await importUnverifiedFromText(text)
  }

  const importSkippedAnyway = async (): Promise<void> => {
    if (!skippedReport) return
    const text = skippedReport.text
    setSkippedReport(null)
    await importUnverifiedFromText(text)
  }

  const progressLabel =
    opmlImport.running && opmlImport.total > 0
      ? t('onboarding.progress', { done: opmlImport.done, total: opmlImport.total })
      : t('onboarding.importing')

  const dialogs = (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={opmlAcceptMime}
        className="hidden"
        disabled={isBusy}
        onChange={(event) => void onFile(event)}
      />
      <ConfirmDialog
        open={Boolean(pending)}
        title={t('onboarding.unverifiedTitle')}
        message={
          `${t('onboarding.unverifiedMessage', { n: pending?.skipped ?? 0 })}` +
          (pending?.reason ? `（${pending.reason}）` : '')
        }
        confirmLabel={t('onboarding.unverifiedConfirm')}
        danger={false}
        onClose={() => setPending(null)}
        onConfirm={() => void importUnverified()}
      />
      <Modal
        open={Boolean(skippedReport)}
        onClose={closeSkippedReport}
        closeLabel={t('common.close')}
        title={t('onboarding.skippedTitle')}
        subtitle={
          skippedReport
            ? t('onboarding.skippedDesc', {
                feeds: skippedReport.feeds,
                articles: skippedReport.articles,
                skipped: skippedReport.skipped.length,
              })
            : undefined
        }
        width="md"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeSkippedReport}>
              {t('common.close')}
            </Button>
            <Button variant="primary" size="sm" onClick={() => void importSkippedAnyway()}>
              {t('onboarding.importSkippedAnyway')}
            </Button>
          </>
        }
      >
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {skippedReport?.skipped.map((item) => (
            <li key={item.url} className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs">
              <AlertCircle size={14} strokeWidth={1.5} className="mt-0.5 shrink-0 text-danger" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-fg">{item.title || item.url}</p>
                <p className="mt-0.5 truncate font-mono text-subtle">{item.url}</p>
                <p className="mt-1 break-words text-danger">{item.error}</p>
              </div>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )

  return {
    trigger,
    cancel,
    busy: isBusy,
    progressLabel,
    dialogs,
  }
}

interface OpmlImportButtonProps {
  label?: string
  className?: string
  variant?: Extract<ButtonVariant, 'primary' | 'outline' | 'ghost'>
  size?: ButtonSize
  fullWidth?: boolean
}

/** Hidden file input + standardized button that parses and imports an OPML file. */
export function OpmlImportButton({
  label,
  className,
  variant = 'outline',
  size = 'sm',
  fullWidth = false,
}: OpmlImportButtonProps) {
  const t = useT()
  const opml = useOpmlImport()

  return (
    <>
      <span className={cn('inline-flex items-center gap-1.5', fullWidth && 'w-full')}>
        <Button
          variant={variant}
          size={size}
          fullWidth={fullWidth && !opml.busy}
          loading={opml.busy}
          leftIcon={<FolderInput size={16} strokeWidth={1.5} />}
          onClick={opml.trigger}
          className={cn(fullWidth && opml.busy && 'flex-1', className)}
        >
          {opml.busy ? opml.progressLabel : (label ?? t('settings.data.import'))}
        </Button>
        {opml.busy && (
          <Button variant="ghost" size={size} onClick={opml.cancel} className="shrink-0">
            {t('common.cancel')}
          </Button>
        )}
      </span>
      {opml.dialogs}
    </>
  )
}
