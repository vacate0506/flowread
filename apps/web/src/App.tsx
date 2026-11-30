import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Sidebar } from './components/Sidebar'
import { TimelinePage } from './components/TimelinePage'
import { SubscriptionsPage } from './components/SubscriptionsPage'
import { MobileTabBar } from './components/MobileTabBar'
import { SettingsModal } from './components/SettingsModal'
import { AddFeedModal } from './components/AddFeedModal'
import { Toasts } from './components/Toasts'
import { BrandMark, Spinner, useLayoutMode } from './design-system'
import { PlatformProvider, usePlatform } from './platform'
import { applyTheme, useAppStore } from './lib/store'
import { useT } from './lib/useT'
import { unreadCount } from './lib/selectors'

export default function App() {
  return (
    <PlatformProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </PlatformProvider>
  )
}

function Shell() {
  const t = useT()
  const platform = usePlatform()
  useLayoutMode()

  const ready = useAppStore((state) => state.ready)
  const init = useAppStore((state) => state.init)
  const articles = useAppStore((state) => state.articles)
  const theme = useAppStore((state) => state.settings.theme)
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

  // Delegate external link interception to the active platform adapter (e.g. Tauri opener).
  useEffect(() => platform.bindExternalLinks(), [platform])

  const unread = unreadCount(articles)
  useEffect(() => {
    document.title = unread > 0 ? `(${unread}) FlowRead` : 'FlowRead · AI RSS 阅读器'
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
          <Route path="/subscriptions" element={<SubscriptionsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <SettingsModal />
      <AddFeedModal />
      <Toasts />
    </div>
  )
}
