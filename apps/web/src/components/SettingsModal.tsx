import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Download,
  Globe2,
  Info,
  KeyRound,
  Palette,
  X,
} from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { usePlatform } from '../platform'
import { IconButton, Modal, SettingsLayout, Spinner, useLayoutMode, type SettingsCategory } from '../design-system'
import { ConfirmDialog } from './ConfirmDialog'
import { AppearanceSection, ReadingSection } from '../features/settings/AppearanceAndReadingSections'
import { AiServiceSection } from '../features/settings/AiServiceSection'
import { ProxySection, ServerSection } from '../features/settings/ProxyAndServerSections'
import { AboutSection, DataSection } from '../features/settings/DataAndAboutSections'

const VERSION = '0.1.0'

interface MobileCategoryItem extends SettingsCategory {
  summary: string
}

function resolveCategory(section: string | null): string | null {
  if (!section) return null
  if (section === 'settings-general' || section === 'settings-appearance' || section === 'settings-reading') {
    return 'settings-general'
  }
  if (section === 'settings-network' || section === 'settings-proxy' || section === 'settings-server') {
    return 'settings-network'
  }
  if (section === 'settings-ai' || section === 'settings-data' || section === 'settings-about') {
    return section
  }
  return null
}

export function SettingsModal() {
  const open = useAppStore((state) => state.settingsOpen)
  if (!open) return null
  return <SettingsModalContent />
}

function SettingsModalContent() {
  const t = useT()
  const platform = usePlatform()
  const layoutMode = useLayoutMode()
  const isCompact = layoutMode === 'compact'
  const { requiresServerConfig } = platform.capabilities

  const setOpen = useAppStore((state) => state.setSettingsOpen)
  const settingsSection = useAppStore((state) => state.settingsSection)
  const settings = useAppStore((state) => state.settings)
  const feeds = useAppStore((state) => state.feeds)
  const articles = useAppStore((state) => state.articles)
  const clearData = useAppStore((state) => state.clearData)
  const refreshing = useAppStore((state) => state.refreshing)

  const initialCategory = resolveCategory(settingsSection)
  const [activeCategory, setActiveCategory] = useState(initialCategory ?? 'settings-general')
  const [mobileSection, setMobileSection] = useState<string | null>(initialCategory)
  const [clearConfirm, setClearConfirm] = useState(false)
  const [autoSaved, setAutoSaved] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const prevSettingsRef = useRef(settings)

  const handleClose = useCallback(() => setOpen(false), [setOpen])

  useEffect(() => {
    if (prevSettingsRef.current === settings) return
    prevSettingsRef.current = settings
    setAutoSaved(true)
    const timer = window.setTimeout(() => setAutoSaved(false), 2200)
    return () => window.clearTimeout(timer)
  }, [settings])

  useEffect(() => {
    const resolved = resolveCategory(settingsSection)
    if (resolved) {
      setActiveCategory(resolved)
      setMobileSection(resolved)
    }
  }, [settingsSection])

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 })
  }, [activeCategory])

  // On mobile drill-down sub-page, Android back button steps back to the Settings index first.
  useEffect(() => {
    if (!isCompact || !mobileSection) return
    return platform.onBackRequest(() => {
      setMobileSection(null)
      return true
    })
  }, [isCompact, mobileSection, platform])

  const themeSummary =
    settings.theme === 'light'
      ? t('settings.theme.light')
      : settings.theme === 'dark'
        ? t('settings.theme.dark')
        : t('settings.theme.system')

  const refreshSummary =
    settings.refreshMinutes === 0
      ? t('settings.refresh.never')
      : t('settings.refresh.minutes', { n: settings.refreshMinutes })

  const proxySummary = settings.proxy.enabled
    ? settings.proxy.url || t('settings.proxy.enable')
    : t('common.none')

  const networkSummary = requiresServerConfig
    ? `${proxySummary} · ${settings.apiBase || t('common.default')}`
    : proxySummary

  const categories = useMemo<MobileCategoryItem[]>(
    () => [
      {
        id: 'settings-general',
        label: t('settings.section.general'),
        icon: <Palette size={16} strokeWidth={1.5} />,
        summary: `${themeSummary} · ${settings.fontSize}px · ${refreshSummary}`,
      },
      {
        id: 'settings-ai',
        label: t('settings.section.ai'),
        icon: <KeyRound size={16} strokeWidth={1.5} />,
        summary: settings.ai.model || settings.ai.provider,
      },
      {
        id: 'settings-network',
        label: t('settings.section.network'),
        icon: <Globe2 size={16} strokeWidth={1.5} />,
        summary: networkSummary,
      },
      {
        id: 'settings-data',
        label: t('settings.section.data'),
        icon: <Download size={16} strokeWidth={1.5} />,
        summary: t('settings.data.storage', { articles: articles.length, feeds: feeds.length }),
      },
      {
        id: 'settings-about',
        label: t('settings.section.about'),
        icon: <Info size={16} strokeWidth={1.5} />,
        summary: `FlowRead v${VERSION}`,
      },
    ],
    [
      t,
      themeSummary,
      settings.fontSize,
      refreshSummary,
      settings.ai.model,
      settings.ai.provider,
      networkSummary,
      articles.length,
      feeds.length,
    ],
  )

  const renderSection = (id: string, hideSingleTitle: boolean): ReactNode => {
    switch (id) {
      case 'settings-general':
        return (
          <div className="space-y-6">
            <AppearanceSection />
            <ReadingSection />
          </div>
        )
      case 'settings-ai':
        return <AiServiceSection modalOpen />
      case 'settings-network':
        return (
          <div className="space-y-6">
            <ProxySection />
            <ServerSection modalOpen />
          </div>
        )
      case 'settings-data':
        return (
          <DataSection
            modalOpen
            hideTitle={hideSingleTitle}
            onRequestClear={() => setClearConfirm(true)}
          />
        )
      case 'settings-about':
        return <AboutSection version={VERSION} modalOpen hideTitle={hideSingleTitle} />
      default:
        return null
    }
  }

  const currentMobileCategory = categories.find((item) => item.id === mobileSection)
  const clearDataMessage =
    settings.locale === 'zh'
      ? `${t('settings.data.clearConfirm')}建议先通过「${t('backup.export')}」或「${t('settings.data.export')}」备份。`
      : `${t('settings.data.clearConfirm')} You can export a backup (${t('backup.export')} / ${t('settings.data.export')}) first.`

  return (
    <>
      <Modal
        open
        onClose={handleClose}
        ariaLabel={t('settings.title')}
        fullScreenOnMobile
        hideHeader={isCompact}
        className="sm:h-[min(680px,82dvh)]"
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span>{t('settings.title')}</span>
            {autoSaved && (
              <span
                role="status"
                className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-normal text-success animate-fade-in"
              >
                <Check size={12} strokeWidth={2} />
                {t('settings.autoSavedBadge')}
              </span>
            )}
            {refreshing.running && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-hover px-2 py-0.5 text-xs font-normal text-muted">
                <Spinner size={12} className="text-accent" />
                {t('refresh.progress', { done: refreshing.done, total: refreshing.total })}
              </span>
            )}
          </span>
        }
        subtitle={t('settings.subtitle')}
        closeLabel={t('common.close')}
        width="lg"
        bodyClassName="p-0 overflow-hidden"
      >
        {isCompact ? (
          <div className="flex h-full min-h-0 flex-col bg-bg">
            <header className="app-safe-top shrink-0 border-b border-line bg-bg">
              <div className="flex min-h-[var(--header-height)] items-center gap-2 px-3">
                {mobileSection ? (
                  <>
                    <IconButton size="md" onClick={() => setMobileSection(null)} aria-label={t('settings.back')}>
                      <ArrowLeft size={18} strokeWidth={1.5} />
                    </IconButton>
                    <h2 className="min-w-0 flex-1 truncate text-md font-semibold text-fg">
                      {currentMobileCategory?.label ?? t('settings.title')}
                    </h2>
                    {autoSaved && (
                      <span
                        role="status"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-normal text-success animate-fade-in"
                      >
                        <Check size={12} strokeWidth={2} />
                        {t('settings.autoSavedBadge')}
                      </span>
                    )}
                    <IconButton size="md" onClick={handleClose} aria-label={t('common.close')}>
                      <X size={18} strokeWidth={1.5} />
                    </IconButton>
                  </>
                ) : (
                  <>
                    <h2 className="min-w-0 flex-1 truncate pl-1 text-md font-semibold text-fg">
                      {t('settings.title')}
                    </h2>
                    {refreshing.running && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-hover px-2 py-0.5 text-xs text-muted">
                        <Spinner size={12} className="text-accent" />
                        {refreshing.done}/{refreshing.total}
                      </span>
                    )}
                    <IconButton size="md" onClick={handleClose} aria-label={t('common.close')}>
                      <X size={18} strokeWidth={1.5} />
                    </IconButton>
                  </>
                )}
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              {mobileSection ? (
                <div className="pb-6">{renderSection(mobileSection, true)}</div>
              ) : (
                <div className="space-y-4 pb-6">
                  <p className="px-1 text-xs leading-relaxed text-muted">{t('settings.subtitle')}</p>
                  <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                    {categories.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setMobileSection(item.id)}
                        className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-active"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-hover text-muted">
                          {item.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-fg">{item.label}</span>
                          <span className="mt-0.5 block truncate text-xs text-subtle">{item.summary}</span>
                        </span>
                        <ChevronRight size={16} strokeWidth={1.5} className="shrink-0 text-subtle" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="app-safe-bottom shrink-0" aria-hidden="true" />
            </div>
          </div>
        ) : (
          <SettingsLayout
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            contentRef={contentRef}
          >
            <div className="pb-4">{renderSection(activeCategory, false)}</div>
          </SettingsLayout>
        )}
      </Modal>

      <ConfirmDialog
        open={clearConfirm}
        title={t('settings.data.clear')}
        message={clearDataMessage}
        confirmLabel={t('settings.data.clear')}
        onClose={() => setClearConfirm(false)}
        onConfirm={() => {
          setClearConfirm(false)
          void clearData()
        }}
      />
    </>
  )
}
