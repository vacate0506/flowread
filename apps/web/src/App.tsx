import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Sidebar } from './components/Sidebar'
import { TimelinePage } from './components/TimelinePage'
import { MobileTabBar } from './components/MobileTabBar'
import { Toasts } from './components/Toasts'
import { TtsPlayerBar } from './components/TtsPlayerBar'
import { BrandMark, Spinner } from './design-system'
import { PlatformProvider, usePlatform } from './platform'
import { applyTheme, useAppStore } from './lib/store'
import { useT } from './lib/useT'
import { unreadCount } from './lib/selectors'

const SubscriptionsPage = lazy(() =>
  import('./components/SubscriptionsPage').then((mod) => ({ default: mod.SubscriptionsPage })),
)
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((mod) => ({ default: mod.SettingsModal })),
)
const AddFeedModal = lazy(() =>
  import('./components/AddFeedModal').then((mod) => ({ default: mod.AddFeedModal })),
)
const ShortcutsModal = lazy(() =>
  import('./components/ShortcutsModal').then((mod) => ({ default: mod.ShortcutsModal })),
)

export default function App() {
  return (
    <PlatformProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </PlatformProvider>
  )
}

function PageFallback() {
  return (
    <div className="flex flex-1 items-center justify-center bg-bg text-muted">
      <Spinner size={18} className="text-accent" />
    </div>
  )
}

function Shell() {
  const t = useT()
  const platform = usePlatform()

  const ready = useAppStore((state) => state.ready)
  const init = useAppStore((state) => state.init)
  const unread = useAppStore((state) => unreadCount(state.articles))
  const theme = useAppStore((state) => state.settings.theme)
  const refreshMinutes = useAppStore((state) => state.settings.refreshMinutes)
  const online = useAppStore((state) => state.online)
  const settingsOpen = useAppStore((state) => state.settingsOpen)
  const addFeedOpen = useAppStore((state) => state.addFeedOpen)
  const shortcutsOpen = useAppStore((state) => state.shortcutsOpen)
  const setOnline = useAppStore((state) => state.setOnline)
  const toast = useAppStore((state) => state.toast)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (): void => applyTheme(theme)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [theme])

  useEffect(() => {
    const onOnline = (): void => {
      setOnline(true)
      toast(t('toast.online'), 'success')
    }
    const onOffline = (): void => {
      setOnline(false)
      toast(t('toast.offline'))
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [setOnline, toast, t])

  // Periodic background refresh scheduler honoring tab visibility and online state.
  useEffect(() => {
    if (!ready || !online || refreshMinutes <= 0) return
    const intervalMs = refreshMinutes * 60_000
    let lastAttempt = 0

    const maybeRefresh = (): void => {
      if (document.visibilityState !== 'visible') return
      const state = useAppStore.getState()
      if (!state.online || state.refreshing.running || state.feeds.length === 0) return
      const lastFetched = state.feeds.reduce((latest, feed) => Math.max(latest, feed.lastFetchedAt ?? 0), 0)
      const now = Date.now()
      if (now - Math.max(lastFetched, lastAttempt) >= intervalMs) {
        lastAttempt = now
        void state.refreshAll()
      }
    }

    const checkEveryMs = Math.min(intervalMs, 60_000)
    const timer = window.setInterval(maybeRefresh, checkEveryMs)
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') maybeRefresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [ready, online, refreshMinutes])

  // Delegate external link interception to the active platform adapter (e.g. Tauri opener).
  useEffect(() => platform.bindExternalLinks(), [platform])

  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) FlowRead` : 'FlowRead'
  }, [unread])

  if (!ready) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-bg text-fg">
        <BrandMark size={44} />
        <div className="flex items-center gap-2 text-xs text-muted">
          <Spinner size={14} className="text-accent" />
          FlowRead
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-dvh min-h-0 overflow-hidden bg-bg text-fg">
      <Sidebar />
      <MobileTabBar />
      <main className="flex min-h-0 min-w-0 flex-1">
        <Routes>
          <Route path="/" element={<TimelinePage />} />
          <Route path="/feed/:feedId" element={<TimelinePage />} />
          <Route path="/starred" element={<TimelinePage />} />
          <Route
            path="/subscriptions"
            element={
              <Suspense fallback={<PageFallback />}>
                <SubscriptionsPage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {settingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal />
        </Suspense>
      )}
      {addFeedOpen && (
        <Suspense fallback={null}>
          <AddFeedModal />
        </Suspense>
      )}
      {shortcutsOpen && (
        <Suspense fallback={null}>
          <ShortcutsModal />
        </Suspense>
      )}
      <TtsPlayerBar />
      <Toasts />
    </div>
  )
}
