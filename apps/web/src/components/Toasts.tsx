import { useAppStore } from '../lib/store'
import { useT } from '../lib/useT'
import { ToastViewport } from '../design-system'

export function Toasts() {
  const t = useT()
  const toasts = useAppStore((state) => state.toasts)
  const dismiss = useAppStore((state) => state.dismissToast)

  return <ToastViewport toasts={toasts} onDismiss={dismiss} closeLabel={t('common.close')} />
}
