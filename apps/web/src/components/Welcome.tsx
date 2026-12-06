import { useState } from 'react'
import { Database, FolderInput, Globe2, Library, Plus, TextQuote } from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { BrandMark, Button } from '../design-system'
import { ConfirmDialog } from './ConfirmDialog'
import { OpmlImportButton } from './OpmlImportButton'

interface WelcomeProps {
  standalone?: boolean
}

export function Welcome({ standalone = true }: WelcomeProps) {
  const t = useT()
  const setAddFeedOpen = useAppStore((state) => state.setAddFeedOpen)
  const loadSampleFeeds = useAppStore((state) => state.loadSampleFeeds)
  const toast = useAppStore((state) => state.toast)
  const [loadingSample, setLoadingSample] = useState(false)
  const [pendingSample, setPendingSample] = useState<{ skipped: number; reason: string } | null>(null)

  const loadSample = async (): Promise<void> => {
    setLoadingSample(true)
    try {
      const result = await loadSampleFeeds()
      const skipped = result.skipped.length
      if (result.feeds === 0 && skipped > 0) {
        setPendingSample({ skipped, reason: result.skipped[0]?.error ?? '' })
        return
      }
      toast(
        t(skipped > 0 ? 'onboarding.importedSkipped' : 'onboarding.imported', {
          feeds: result.feeds,
          articles: result.articles,
          skipped,
        }),
        skipped > 0 ? 'info' : 'success',
      )
    } catch (error) {
      toast((error as Error).message || t('toast.error'), 'error')
    } finally {
      setLoadingSample(false)
    }
  }

  const importSampleUnverified = async (): Promise<void> => {
    setPendingSample(null)
    setLoadingSample(true)
    try {
      const result = await loadSampleFeeds({ allowUnverified: true })
      toast(t('onboarding.unverifiedImported', { feeds: result.feeds }), 'info')
    } catch (error) {
      toast((error as Error).message || t('toast.error'), 'error')
    } finally {
      setLoadingSample(false)
    }
  }

  const features = [
    { icon: <TextQuote size={16} strokeWidth={1.5} />, title: t('welcome.features.ai'), desc: t('welcome.features.aiDesc') },
    { icon: <Database size={16} strokeWidth={1.5} />, title: t('welcome.features.offline'), desc: t('welcome.features.offlineDesc') },
    { icon: <Globe2 size={16} strokeWidth={1.5} />, title: t('welcome.features.cross'), desc: t('welcome.features.crossDesc') },
  ]

  const Heading = standalone ? 'h1' : 'h2'

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-6">
        <BrandMark size={44} />
      </div>
      <Heading className="text-balance text-xl font-medium tracking-[-0.015em] text-fg">
        {t('welcome.title')}
      </Heading>
      <p className="mt-2.5 max-w-[380px] text-pretty text-sm leading-relaxed text-muted">{t('welcome.desc')}</p>

      <div className="mt-7 flex w-full max-w-[340px] flex-col gap-2.5">
        <OpmlImportButton variant="primary" size="md" fullWidth />
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="md"
            loading={loadingSample}
            leftIcon={<Library size={16} strokeWidth={1.5} />}
            onClick={() => void loadSample()}
            className="flex-1"
          >
            {t('welcome.sample')}
          </Button>
          <Button
            variant="outline"
            size="md"
            leftIcon={<Plus size={16} strokeWidth={1.5} />}
            onClick={() => setAddFeedOpen(true)}
            className="flex-1"
          >
            {t('welcome.add')}
          </Button>
        </div>
      </div>

      <div className="mt-9 w-full max-w-[360px] space-y-4 border-t border-line pt-7 text-left">
        {features.map((feature) => (
          <div key={feature.title} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted">
              {feature.icon}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-fg">{feature.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-subtle">{feature.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-8 flex items-center gap-2 font-mono text-xs text-subtle">
        <FolderInput size={14} strokeWidth={1.5} />
        OPML · RSS 2.0 · Atom · JSON Feed
      </p>

      <ConfirmDialog
        open={Boolean(pendingSample)}
        title={t('onboarding.unverifiedTitle')}
        message={
          `${t('onboarding.unverifiedMessage', { n: pendingSample?.skipped ?? 0 })}` +
          (pendingSample?.reason ? `（${pendingSample.reason}）` : '')
        }
        confirmLabel={t('onboarding.unverifiedConfirm')}
        danger={false}
        onClose={() => setPendingSample(null)}
        onConfirm={() => void importSampleUnverified()}
      />
    </div>
  )
}
