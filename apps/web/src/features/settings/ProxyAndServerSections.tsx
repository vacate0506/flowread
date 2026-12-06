import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { useAppStore } from '../../lib/store'
import { useT } from '../../lib/useT'
import { useCapabilities } from '../../platform'
import { apiUrl } from '../../lib/utils'
import { normalizeProxyUrl } from '../../lib/proxy'
import {
  Button,
  Input,
  SegmentedControl,
  SettingsRow,
  SettingsSectionCard,
  Switch,
} from '../../design-system'
import type { ProxySettings } from '../../types'

export function ProxySection() {
  const t = useT()
  const settings = useAppStore((state) => state.settings)
  const saveSettings = useAppStore((state) => state.saveSettings)

  const updateProxy = (patch: Partial<ProxySettings>): void => {
    void saveSettings({ proxy: { ...settings.proxy, ...patch } })
  }

  const proxyInvalid =
    settings.proxy.enabled && settings.proxy.url.trim().length > 0 && !normalizeProxyUrl(settings.proxy.url)

  return (
    <SettingsSectionCard id="settings-proxy" title={t('settings.section.proxy')}>
      <Switch
        checked={settings.proxy.enabled}
        onChange={(enabled) => updateProxy({ enabled })}
        label={t('settings.proxy.enable')}
        description={t('settings.proxy.enable.desc')}
      />
      {settings.proxy.enabled && (
        <>
          <SettingsRow label={t('settings.proxy.url')} htmlFor="proxy-url">
            <Input
              id="proxy-url"
              size="sm"
              mono
              error={proxyInvalid}
              aria-describedby={proxyInvalid ? 'proxy-url-error' : undefined}
              value={settings.proxy.url}
              onChange={(event) => updateProxy({ url: event.target.value })}
              placeholder={t('settings.proxy.url.placeholder')}
              className="w-full sm:w-[min(320px,100%)]"
              spellCheck={false}
              autoComplete="off"
            />
          </SettingsRow>
          {proxyInvalid && (
            <p id="proxy-url-error" role="alert" className="py-2 text-xs leading-relaxed text-danger">
              {t('settings.proxy.url.invalid')}
            </p>
          )}
          <SettingsRow label={t('settings.proxy.mode')}>
            <SegmentedControl
              fullWidth
              ariaLabel={t('a11y.proxyScope')}
              className="sm:inline-flex sm:w-auto"
              value={settings.proxy.mode}
              onChange={(mode) => updateProxy({ mode })}
              options={[
                { value: 'all', label: t('settings.proxy.mode.all') },
                { value: 'selected', label: t('settings.proxy.mode.selected') },
              ]}
            />
          </SettingsRow>
          <p className="py-2 text-xs leading-relaxed text-subtle">
            {t(
              settings.proxy.mode === 'all'
                ? 'settings.proxy.mode.allDesc'
                : 'settings.proxy.mode.selectedDesc',
            )}
          </p>
        </>
      )}
    </SettingsSectionCard>
  )
}

export function ServerSection({ modalOpen }: { modalOpen: boolean }) {
  const t = useT()
  const { requiresServerConfig } = useCapabilities()
  const settings = useAppStore((state) => state.settings)
  const saveSettings = useAppStore((state) => state.saveSettings)

  const [serverState, setServerState] = useState<{ status: 'idle' | 'testing' | 'ok' | 'fail'; message?: string }>({
    status: 'idle',
  })

  useEffect(() => {
    if (modalOpen) setServerState({ status: 'idle' })
  }, [modalOpen])

  if (!requiresServerConfig) return null

  const runServerCheck = async (): Promise<void> => {
    setServerState({ status: 'testing' })
    try {
      const response = await fetch(apiUrl('/api/health', settings.apiBase))
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = (await response.json()) as { ok?: boolean; version?: string }
      setServerState({ status: 'ok', message: data.version })
    } catch (error) {
      setServerState({ status: 'fail', message: (error as Error).message })
    }
  }

  return (
    <SettingsSectionCard id="settings-server" title={t('settings.section.server')}>
      <SettingsRow
        label={t('settings.server.url')}
        description={t('settings.server.hint')}
        htmlFor="server-url"
      >
        <div className="flex w-full items-center gap-1.5 sm:w-[min(320px,100%)]">
          <Input
            id="server-url"
            size="sm"
            value={settings.apiBase}
            onChange={(event) => void saveSettings({ apiBase: event.target.value })}
            placeholder="http://127.0.0.1:8787"
            spellCheck={false}
          />
          <Button
            variant="outline"
            size="sm"
            loading={serverState.status === 'testing'}
            onClick={() => void runServerCheck()}
          >
            {t('settings.server.check')}
          </Button>
        </div>
      </SettingsRow>
      {serverState.status === 'ok' && (
        <p role="status" className="flex items-center gap-1 py-2 text-xs text-success">
          <CheckCircle2 size={14} strokeWidth={1.5} /> {t('settings.server.ok')}
          {serverState.message && <span className="text-subtle">· v{serverState.message}</span>}
        </p>
      )}
      {serverState.status === 'fail' && (
        <p role="alert" className="flex items-center gap-1 py-2 text-xs text-danger">
          <XCircle size={14} strokeWidth={1.5} /> {t('settings.server.fail')} · {serverState.message}
        </p>
      )}
    </SettingsSectionCard>
  )
}
