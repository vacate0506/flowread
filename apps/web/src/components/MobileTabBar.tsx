import { useLocation, useSearchParams } from 'react-router-dom'
import { Inbox, Rss, Settings, Star } from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { unreadCount } from '../lib/selectors'
import { BottomNavBar, NavigationRail, type NavDestination } from '../design-system'

export function MobileTabBar() {
  const t = useT()
  const location = useLocation()
  const [params] = useSearchParams()
  const unread = useAppStore((state) => unreadCount(state.articles))
  const setAddFeedOpen = useAppStore((state) => state.setAddFeedOpen)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen)

  const readingArticle = Boolean(params.get('a'))

  const navItems: NavDestination[] = [
    {
      id: 'timeline',
      to: '/',
      label: t('nav.timeline'),
      icon: <Inbox size={18} strokeWidth={1.5} />,
      badge: unread,
      active: location.pathname === '/',
    },
    {
      id: 'feeds',
      to: '/subscriptions',
      label: t('nav.subscriptions'),
      icon: <Rss size={18} strokeWidth={1.5} />,
      active: location.pathname === '/subscriptions',
    },
    {
      id: 'starred',
      to: '/starred',
      label: t('nav.starred'),
      icon: <Star size={18} strokeWidth={1.5} />,
      active: location.pathname === '/starred',
    },
  ]

  const settingsItem: NavDestination = {
    id: 'settings',
    label: t('nav.settings'),
    icon: <Settings size={18} strokeWidth={1.5} />,
    onClick: () => setSettingsOpen(true),
  }

  return (
    <>
      <NavigationRail
        items={navItems}
        onOpenDrawer={() => setSidebarOpen(true)}
        openDrawerLabel={t('nav.openSidebar')}
        onAddFeed={() => setAddFeedOpen(true)}
        addFeedLabel={t('nav.addFeed')}
        footerItem={settingsItem}
      />
      {!readingArticle && (
        <BottomNavBar
          items={[...navItems, settingsItem]}
          fab={{ label: t('nav.addFeed'), onClick: () => setAddFeedOpen(true) }}
        />
      )}
    </>
  )
}
