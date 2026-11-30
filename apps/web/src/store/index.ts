import { create } from 'zustand'
import { createUiSlice } from './slices/uiSlice'
import { createSettingsSlice } from './slices/settingsSlice'
import { createArticlesSlice } from './slices/articlesSlice'
import { createAiSlice } from './slices/aiSlice'
import { createFeedsSlice } from './slices/feedsSlice'
import type { AppStore } from './types'

export { aiNeedsKey, applyTheme, sortArticles } from './helpers'
export type { AppStore } from './types'

export const useAppStore = create<AppStore>((...args) => ({
  ...createUiSlice(...args),
  ...createSettingsSlice(...args),
  ...createArticlesSlice(...args),
  ...createAiSlice(...args),
  ...createFeedsSlice(...args),
}))
