export type PlatformId = 'web' | 'windows-tauri' | 'android-tauri' | 'desktop-tauri'
export type PointerMode = 'fine' | 'coarse'
export type ResolvedTheme = 'light' | 'dark'
export type LayoutMode = 'compact' | 'medium' | 'expanded' | 'wide'

export interface PlatformCapabilities {
  /** Feed drag-and-drop reordering in the sidebar (enabled on desktop/web, disabled on Android). */
  feedDragReorder: boolean
  /** Floating tooltip on truncated labels (fine pointer only; disabled on Android/touch). */
  hoverTooltips: boolean
  /** Hover quick-action toolbar on article cards (fine pointer); touch uses an explicit action button. */
  hoverActionBar: boolean
  /** Whether the user needs to configure an external FlowRead HTTP server (web only). */
  requiresServerConfig: boolean
  /** App-level reading keyboard shortcuts (enabled on desktop & web fine pointer; disabled on Android/touch). */
  keyboardShortcuts: boolean
  /** Whether desktop collapsible sidebar/list pane controls are shown. */
  collapsiblePanes: boolean
  /** Whether desktop sidebar/list split panes can be drag-resized. */
  resizablePanes: boolean
  /** Native shell already pads the top status-bar / cutout inset (Android Tauri). */
  nativeSafeAreaTop: boolean
  /** File input accept attribute for OPML import. */
  opmlAcceptMime: string
  /** Whether remote images and favicons route through the web server proxy. */
  requiresMediaProxy: boolean
  /** Uses Tauri Rust commands for HTTP/AI transport instead of Hono server API. */
  usesLocalTransport: boolean
  /** Uses SQLite via Tauri SQL plugin instead of IndexedDB. */
  usesSqlite: boolean
  /** Primary pointer precision for sizing hit targets and interaction affordances. */
  pointerMode: PointerMode
}

export type BackRequestHandler = () => boolean

export interface PlatformAdapter {
  readonly id: PlatformId
  readonly capabilities: PlatformCapabilities
  /** Apply platform attributes to the document root and perform runtime bootstrap (e.g. PWA SW). */
  bootstrap(): void
  /** Open an external http(s) URL using the platform's browser handler. */
  openExternal(url: string): Promise<void>
  /** Synchronize the resolved theme with browser chrome or native window/system bars. */
  syncSystemTheme(resolved: ResolvedTheme): Promise<void>
  /** Copy plain text to the clipboard. */
  copyText(text: string): Promise<boolean>
  /** Trigger a local file download/export. */
  saveFile(content: string, filename: string, mimeType: string): void
  /** Intercept external anchor clicks inside embedded shells (no-op on plain web). */
  bindExternalLinks(): () => void
  /** Register a back-navigation handler (LIFO stack; returning true consumes the event). */
  onBackRequest(handler: BackRequestHandler): () => void
  /** Dispatch a back request through the registered stack (e.g. Android back button / popstate). */
  dispatchBackRequest(): boolean
}
