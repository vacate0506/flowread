import { useT } from '../lib/useT'
import { ConfirmDialog as DsConfirmDialog } from '../design-system'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}

/** App-level confirmation dialog with localized default labels. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = true,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const t = useT()
  return (
    <DsConfirmDialog
      open={open}
      title={title}
      message={message}
      confirmLabel={confirmLabel ?? t('common.confirm')}
      cancelLabel={t('common.cancel')}
      closeLabel={t('common.close')}
      danger={danger}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  )
}
