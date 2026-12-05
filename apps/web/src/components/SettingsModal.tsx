import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Download,
  Globe2,
  Info,
  KeyRound,
  Palette,
  Server,
  X,
} from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { usePlatform } from '../platform'
import { IconButton, Modal, SettingsLayout, Spinner, useLayoutMode, type SettingsCategory } from '../design-system'
import { ConfirmDialog } from './ConfirmDialog'
import {
  AppearanceAndReadingSections,
  AppearanceSection,
  ReadingSection,
} from '../features/settings/AppearanceAndReadingSections'
import { AiServiceSection } from '../features/settings/AiServiceSection'
import {
  ProxyAndServerSections,
  ProxySection,
  ServerSection,
} from '../features/settings/ProxyAndServerSections'
import {
  AboutSection,
  DataAndAboutSections,
  DataSection,
} from '../features/settings/DataAndAboutSections'

const VERSION = '0.1.0'

interface MobileCategoryItem extends SettingsCategory {
  summary: string
}

export function SettingsModal() {
  const t = useT()
  const platform = usePlatform()
  const layoutMode = useLayoutMode()
  const isCompact = layoutMode === 'compact'
  const { requiresServerConfig } = platform.capabilities

  const open = useAppStore((state) => state.settingsOpen)
  const setOpen = useAppStore((state) => state.setSettingsOpen)
  const settings = useAppStore((state) => state.settings)
  const feeds = useAppStore((state) => state.feeds)
  const articles = useAppStore((state) => state.articles)
  const clearData = useAppStore((state) => state.clearData)
  const refreshing = useAppStore((state) => state.refreshing)

  const [activeCategory, setActiveCategory] = useState('settings-appearance')
  const [mobileSection, setMobileSection] = useState<string | null>(null)
  const [clearConfirm, setClearConfirm] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const scrollLockUntilRef = useRef(0)

  useEffect(() => {
    if (open) {
      setActiveCategory('settings-appearance')
      setMobileSection(null)
      scrollLockUntilRef.current = 0
    }
  }, [open])

  // On mobile drill-down sub-page, Android back button steps back to the Settings index first.
  useEffect(() => {
    if (!open || !isCompact || !mobileSection) return
    return platform.onBackRequest(() => {
      setMobileSection(null)
      return true
    })
  }, [open, isCompact, mobileSection, platform])

  const themeSummary =
    settings.theme === 'light'
      ? t('settings.theme.light')
      : settings.theme === 'dark'
        ? t('settings.theme.dark')
        : t('settings.theme.system')

  const categories = useMemo<MobileCategoryItem[]>(
    () => [
      {
        id: 'settings-appearance',
        label: t('settings.section.appearance'),
        icon: <Palette size={16} strokeWidth={1.5} />,
        summary: `${themeSummary} · ${settings.fontSize}px`,
      },
      {
        id: 'settings-reading',
        label: t('settings.section.reading'),
        icon: <BookOpen size={16} strokeWidth={1.5} />,
        summary:
          settings.refreshMinutes === 0
            ? t('settings.refresh.never')
            : t('settings.refresh.minutes', { n: settings.refreshMinutes }),
      },
      {
        id: 'settings-ai',
        label: t('settings.section.ai'),
        icon: <KeyRound size={16} strokeWidth={1.5} />,
        summary: settings.ai.model || settings.ai.provider,
      },
      {
        id: 'settings-proxy',
        label: t('settings.section.proxy'),
        icon: <Globe2 size={16} strokeWidth={1.5} />,
        summary: settings.proxy.enabled ? settings.proxy.url || t('settings.proxy.enable') : t('common.none'),
      },
      ...(requiresServerConfig
        ? [
            {
              id: 'settings-server',
              label: t('settings.section.server'),
              icon: <Server size={16} strokeWidth={1.5} />,
              summary: settings.apiBase || 'Default',
            },
          ]
        : []),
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
      requiresServerConfig,
      themeSummary,
      settings.fontSize,
      settings.refreshMinutes,
      settings.ai.model,
      settings.ai.provider,
      settings.proxy.enabled,
      settings.proxy.url,
      settings.apiBase,
      articles.length,
      feeds.length,
    ],
  )

  const scrollToCategory = (id: string): void => {
    setActiveCategory(id)
    scrollLockUntilRef.current = performance.now() + 650
    const target = contentRef.current?.querySelector<HTMLElement>(`#${id}`)
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleScroll = (): void => {
    if (performance.now() < scrollLockUntilRef.current) return
    const container = contentRef.current
    if (!container) return
    const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 12
    if (atBottom) {
      const last = categories[categories.length - 1]?.id
      if (last) setActiveCategory((prev) => (prev === last ? prev : last))
      return
    }
    const top = container.getBoundingClientRect().top + 32
    let current = categories[0]?.id ?? 'settings-appearance'
    for (const category of categories) {
      const section = container.querySelector<HTMLElement>(`#${category.id}`)
      if (section && section.getBoundingClientRect().top <= top) {
        current = category.id
      }
    }
    setActiveCategory((prev) => (prev === current ? prev : current))
  }

  const renderMobileSubpage = (id: string): ReactNode => {
    switch (id) {
      case 'settings-appearance':
        return <AppearanceSection />
      case 'settings-reading':
        return <ReadingSection />
      case 'settings-ai':
        return <AiServiceSection modalOpen={open} />
      case 'settings-proxy':
        return <ProxySection />
      case 'settings-server':
        return <ServerSection modalOpen={open} />
      case 'settings-data':
        return <DataSection modalOpen={open} onRequestClear={() => setClearConfirm(true)} />
      case 'settings-about':
        return <AboutSection version={VERSION} modalOpen={open} />
      default:
        return null
    }
  }

  const currentMobileCategory = categories.find((item) => item.id === mobileSection)

  return (
    <>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        fullScreenOnMobile
        hideHeader={isCompact}
        title={
          <span className="flex items-center gap-2.5">
            <span>{t('settings.title')}</span>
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
            <header className="app-safe-top flex h-[var(--header-height)] shrink-0 items-center gap-2 border-b border-line bg-surface px-2.5">
              {mobileSection ? (
                <>
                  <IconButton size="md" onClick={() => setMobileSection(null)} aria-label={t('settings.back')}>
                    <ArrowLeft size={18} />
                  </IconButton>
                  <h2 className="min-w-0 flex-1 truncate text-md font-semibold text-fg">
                    {currentMobileCategory?.label ?? t('settings.title')}
                  </h2>
                </>
              ) : (
                <>
                  <h2 className="min-w-0 flex-1 truncate pl-2 text-md font-semibold text-fg">
                    {t('settings.title')}
                  </h2>
                  {refreshing.running && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-hover px-2 py-0.5 text-xs text-muted">
                      <Spinner size={12} className="text-accent" />
                      {refreshing.done}/{refreshing.total}
                    </span>
                  )}
                  <IconButton size="md" onClick={() => setOpen(false)} aria-label={t('common.close')}>
                    <X size={18} />
                  </IconButton>
                </>
              )}
            </header>

            <div className="app-safe-bottom min-h-0 flex-1 overflow-y-auto px-4 py-4">
              {mobileSection ? (
                <div className="pb-6">{renderMobileSubpage(mobileSection)}</div>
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
            </div>
          </div>
        ) : (
          <SettingsLayout
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={scrollToCategory}
            contentRef={contentRef}
            onContentScroll={handleScroll}
          >
            <div className="space-y-6 pb-4">
              <AppearanceAndReadingSections />
              <AiServiceSection modalOpen={open} />
              <ProxyAndServerSections modalOpen={open} />
              <DataAndAboutSections
                version={VERSION}
                modalOpen={open}
                onRequestClear={() => setClearConfirm(true)}
              />
            </div>
          </SettingsLayout>
        )}
      </Modal>

      <ConfirmDialog
        open={clearConfirm}
        title={t('settings.data.clear')}
        message={t('settings.data.clearConfirm')}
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
