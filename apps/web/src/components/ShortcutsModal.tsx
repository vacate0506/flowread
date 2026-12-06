import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { Modal } from '../design-system'

interface ShortcutRow {
  keys: string[]
  labelKey: string
  separator?: string
}

const SHORTCUTS: ShortcutRow[] = [
  { keys: ['J', 'K'], labelKey: 'shortcuts.nav', separator: '/' },
  { keys: ['S'], labelKey: 'shortcuts.star' },
  { keys: ['M'], labelKey: 'shortcuts.read' },
  { keys: ['Shift', 'A'], labelKey: 'shortcuts.markAllRead', separator: '+' },
  { keys: ['U'], labelKey: 'shortcuts.unread' },
  { keys: ['R'], labelKey: 'shortcuts.refresh' },
  { keys: ['/'], labelKey: 'shortcuts.search' },
  { keys: ['O'], labelKey: 'shortcuts.openOriginal' },
  { keys: ['A'], labelKey: 'shortcuts.ai' },
  { keys: ['T'], labelKey: 'shortcuts.translate' },
  { keys: ['[', ']'], labelKey: 'shortcuts.panes', separator: '/' },
  { keys: ['Esc'], labelKey: 'shortcuts.esc' },
  { keys: ['?'], labelKey: 'shortcuts.openHelp' },
]

export function ShortcutsModal() {
  const t = useT()
  const shortcutsOpen = useAppStore((state) => state.shortcutsOpen)
  const setShortcutsOpen = useAppStore((state) => state.setShortcutsOpen)

  return (
    <Modal
      open={shortcutsOpen}
      onClose={() => setShortcutsOpen(false)}
      title={t('shortcuts.title')}
      closeLabel={t('common.close')}
      width="sm"
    >
      <div className="divide-y divide-line">
        {SHORTCUTS.map((row) => (
          <div key={row.labelKey} className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
            <span className="text-sm text-fg">{t(row.labelKey)}</span>
            <span className="inline-flex shrink-0 items-center gap-1.5">
              {row.keys.map((key, index) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  {index > 0 && row.separator && (
                    <span className="text-xs text-subtle" aria-hidden="true">
                      {row.separator}
                    </span>
                  )}
                  <kbd className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-xs border border-line bg-surface px-1.5 font-mono text-xs text-fg shadow-xs">
                    {key}
                  </kbd>
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </Modal>
  )
}
