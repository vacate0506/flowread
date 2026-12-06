import type { StateCreator } from 'zustand'
import type { SummaryMode } from '@flowread/shared'
import type {
  AiState,
  Article,
  Feed,
  Folder,
  OpmlImportProgress,
  RefreshProgress,
  Settings,
  Toast,
  ToastAction,
  ToastKind,
  TranslateState,
} from '../types'
import type { FeedDropTarget } from '../lib/feedOrder'

export interface UiSlice {
  query: string
  sidebarOpen: boolean
  settingsOpen: boolean
  settingsSection: string | null
  shortcutsOpen: boolean
  addFeedOpen: boolean
  opmlImport: OpmlImportProgress
  toasts: Toast[]
  online: boolean

  toast: (message: string, kind?: ToastKind, action?: ToastAction) => void
  dismissToast: (id: string) => void
  setQuery: (query: string) => void
  setSidebarOpen: (open: boolean) => void
  setSettingsOpen: (open: boolean, section?: string) => void
  setShortcutsOpen: (open: boolean) => void
  setAddFeedOpen: (open: boolean) => void
  setOnline: (online: boolean) => void
}

export interface SettingsSlice {
  ready: boolean
  settings: Settings

  init: () => Promise<void>
  saveSettings: (patch: Partial<Settings>) => Promise<void>
  exportBackup: (includeKey: boolean) => string
  importBackup: (text: string) => Promise<{ feeds: number; folders: number }>
  clearData: () => Promise<void>
}

export interface ArticlesSlice {
  articles: Article[]

  markRead: (articleId: string, read: boolean) => Promise<void>
  toggleStar: (articleId: string) => Promise<void>
  markAllRead: (feedId?: string, articleIds?: string[]) => Promise<string[]>
  restoreUnread: (articleIds: string[]) => Promise<void>
  ensureFullText: (articleId: string, options?: { force?: boolean }) => Promise<string>
}

export interface AiSlice {
  ai: AiState
  translate: TranslateState

  summarize: (articleId: string, mode: SummaryMode) => Promise<void>
  stopSummary: () => void
  translateArticle: (articleId: string, targetLanguage: string, mode?: 'bilingual' | 'translated') => Promise<void>
  clearTranslation: (articleId: string, targetLanguage: string) => Promise<void>
  stopTranslation: () => void
  setTranslateMode: (mode: 'bilingual' | 'translated') => void
}

export interface FeedsSlice {
  feeds: Feed[]
  folders: Folder[]
  refreshing: RefreshProgress

  addFeed: (url: string, folderId?: string, useProxy?: boolean) => Promise<{ feed: Feed; count: number }>
  setFeedProxy: (feedId: string, useProxy: boolean) => Promise<void>
  importOpml: (
    text: string,
    options?: { allowUnverified?: boolean; signal?: AbortSignal },
  ) => Promise<{
    feeds: number
    articles: number
    skipped: { title: string; url: string; error: string }[]
    aborted?: boolean
  }>
  exportOpml: () => void
  loadSampleFeeds: (options?: { allowUnverified?: boolean }) => Promise<{
    feeds: number
    articles: number
    skipped: { title: string; url: string; error: string }[]
  }>
  refreshAll: () => Promise<void>
  refreshFeed: (feedId: string) => Promise<number>
  removeFeed: (feedId: string, options?: { silent?: boolean }) => Promise<void>
  editFeed: (
    feedId: string,
    patch: {
      title?: string
      url?: string
      folderId?: string | null
      useProxy?: boolean
    },
  ) => Promise<void>
  dropFeed: (feedId: string, target: FeedDropTarget) => Promise<void>
  createFolder: (name: string) => Promise<Folder>
  renameFolder: (folderId: string, name: string) => Promise<void>
  deleteFolder: (folderId: string) => Promise<void>
  moveFeed: (feedId: string, folderId: string | undefined) => Promise<void>
}

export type AppStore = UiSlice & SettingsSlice & ArticlesSlice & AiSlice & FeedsSlice

export type StoreSlice<T> = StateCreator<AppStore, [], [], T>
