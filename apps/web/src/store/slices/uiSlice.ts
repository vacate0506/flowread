import type { Toast } from '../../types'
import { uid } from '../../lib/utils'
import type { StoreSlice, UiSlice } from '../types'

const toastTimers = new Map<string, ReturnType<typeof setTimeout>>()

export const createUiSlice: StoreSlice<UiSlice> = (set) => ({
  query: '',
  sidebarOpen: false,
  settingsOpen: false,
  settingsSection: null,
  shortcutsOpen: false,
  addFeedOpen: false,
  opmlImport: { running: false, done: 0, total: 0 },
  toasts: [],
  online: true,

  toast: (message, kind = 'info', action) => {
    const toast: Toast = { id: uid(), kind, message, ...(action ? { action } : {}) }
    set((state) => ({ toasts: [...state.toasts.slice(-3), toast] }))
    const duration = action ? 6500 : 4200
    const timer = setTimeout(() => {
      toastTimers.delete(toast.id)
      set((state) => ({ toasts: state.toasts.filter((item) => item.id !== toast.id) }))
    }, duration)
    toastTimers.set(toast.id, timer)
  },

  dismissToast: (id) => {
    const timer = toastTimers.get(id)
    if (timer !== undefined) {
      clearTimeout(timer)
      toastTimers.delete(id)
    }
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  },
  setQuery: (query) => set({ query }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setSettingsOpen: (settingsOpen, section) =>
    set({ settingsOpen, settingsSection: settingsOpen ? (section ?? null) : null }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  setAddFeedOpen: (addFeedOpen) => set({ addFeedOpen }),
  setOnline: (online) => set({ online }),
})
