import { useMemo } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { BookOpen, Rss, Settings, Star } from 'lucide-react'
import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { unreadCount } from '../lib/selectors'
import { BottomNavBar, NavigationRail, type NavDestination } from '../design-system'

export function MobileTabBar() {
  const t = useT()
  const location = useLocation()
  const [params] = useSearchParams()
  const articles = useAppStore((state) => state.articles)
  const setAddFeedOpen = useAppStore((state) => state.setAddFeedOpen)
  const setSettingsOpen = useAppStore((state) => state.setSettingsOpen)
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen)

  const unread = useMemo(() => unreadCount(articles), [articles])
  const starred = useMemo(() => articles.filter((article) => article.starred).length, [articles])
  const readingArticle = Boolean(params.get('a'))

  const navItems: NavDestination[] = [
    {
      id: 'timeline',
      to: '/',
      label: t('mobile.tab.timeline'),
      icon: <BookOpen size={18} strokeWidth={1.5} />,
      badge: unread,
      active: location.pathname === '/',
    },
    {
      id: 'feeds',
      to: '/subscriptions',
      label: t('mobile.tab.feeds'),
      icon: <Rss size={18} strokeWidth={1.5} />,
      active: location.pathname === '/subscriptions',
    },
    {
      id: 'starred',
      to: '/starred',
      label: t('mobile.tab.starred'),
      icon: <Star size={18} strokeWidth={1.5} />,
      badge: starred,
      active: location.pathname === '/starred',
    },
  ]

  const settingsItem: NavDestination = {
    id: 'settings',
    label: t('mobile.tab.settings'),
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
