import type { Toast } from '../../types'
import { uid } from '../../lib/utils'
import type { StoreSlice, UiSlice } from '../types'

export const createUiSlice: StoreSlice<UiSlice> = (set) => ({
  query: '',
  sidebarOpen: false,
  sidebarCollapsed: false,
  settingsOpen: false,
  addFeedOpen: false,
  toasts: [],
  online: true,

  toast: (message, kind = 'info') => {
    const toast: Toast = { id: uid(), kind, message }
    set((state) => ({ toasts: [...state.toasts.slice(-3), toast] }))
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((item) => item.id !== toast.id) }))
    }, 4200)
  },

  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
  setQuery: (query) => set({ query }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setAddFeedOpen: (addFeedOpen) => set({ addFeedOpen }),
  setOnline: (online) => set({ online }),
})
