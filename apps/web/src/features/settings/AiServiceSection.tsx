import { useEffect, useState } from 'react'
import { CheckCircle2, ChevronRight, ExternalLink, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import { AI_PRESETS, type AiProvider } from '@flowread/shared'
import { aiNeedsKey, useAppStore } from '../../lib/store'
import { useT } from '../../lib/useT'
import { fetchAiModels, testAi } from '../../lib/api'
import { proxyForAi } from '../../lib/proxy'
import { languageLabel } from '../../lib/languages'
import { cn } from '../../lib/utils'
import { Button, Input, Select, SettingsRow, SettingsSectionCard } from '../../design-system'

const LANGUAGES = ['auto', 'zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'fr', 'de', 'es']
const TRANSLATE_LANGUAGES = LANGUAGES.filter((code) => code !== 'auto')

const PROVIDER_KEY_URLS: Partial<Record<AiProvider, string>> = {
  deepseek: 'https://platform.deepseek.com/api_keys',
  openai: 'https://platform.openai.com/api-keys',
  siliconflow: 'https://cloud.siliconflow.cn/account/ak',
}

export function AiServiceSection({ modalOpen }: { modalOpen: boolean }) {
  const t = useT()
  const settings = useAppStore((state) => state.settings)
  const saveSettings = useAppStore((state) => state.saveSettings)
  const toast = useAppStore((state) => state.toast)

  const [testState, setTestState] = useState<{ status: 'idle' | 'testing' | 'ok' | 'fail'; message?: string }>({
    status: 'idle',
  })
  const [showKey, setShowKey] = useState(false)
  const [showEndpoint, setShowEndpoint] = useState(false)
  const [models, setModels] = useState<string[]>([])
  const [modelsLoading, setModelsLoading] = useState(false)
  const [modelsError, setModelsError] = useState<string | null>(null)

  useEffect(() => {
    if (modalOpen) {
      setTestState({ status: 'idle' })
      setShowEndpoint(false)
    }
  }, [modalOpen])

  const ai = settings.ai

  const updateAi = (patch: Partial<typeof ai>): void => {
    if ('provider' in patch || 'baseUrl' in patch || 'apiKey' in patch) {
      setModels([])
      setModelsError(null)
    }
    void saveSettings({ ai: { ...ai, ...patch } })
    setTestState({ status: 'idle' })
  }

  const clearApiKey = (): void => {
    const prevKey = ai.apiKey
    if (!prevKey) return
    updateAi({ apiKey: '' })
    toast(t('settings.ai.clearKeyDone'), 'info', {
      label: t('common.undo'),
      onClick: () => {
        const latestAi = useAppStore.getState().settings.ai
        void saveSettings({ ai: { ...latestAi, apiKey: prevKey } })
      },
    })
  }

  const canFetchModels = ai.baseUrl.trim().length > 0 && !aiNeedsKey(ai)

  const loadModels = async (): Promise<void> => {
    if (!canFetchModels) return
    setModelsLoading(true)
    setModelsError(null)
    try {
      const list = await fetchAiModels(ai, settings.apiBase, proxyForAi(settings))
      setModels(list)
      if (list.length === 0) {
        setModelsError(t('settings.ai.models.empty'))
      } else if (!ai.model.trim()) {
        updateAi({ model: list[0]! })
      }
    } catch (error) {
      setModelsError((error as Error).message)
    } finally {
      setModelsLoading(false)
    }
  }

  const onProviderChange = (provider: AiProvider): void => {
    const preset = AI_PRESETS.find((candidate) => candidate.id === provider)
    updateAi({
      provider,
      ...(preset && preset.baseUrl ? { baseUrl: preset.baseUrl } : {}),
      ...(preset && preset.model ? { model: preset.model } : {}),
    })
  }

  const runAiTest = async (): Promise<void> => {
    setTestState({ status: 'testing' })
    try {
      const result = await testAi(ai, settings.apiBase, proxyForAi(settings))
      if (result.ok) setTestState({ status: 'ok', message: result.reply })
      else setTestState({ status: 'fail', message: result.error })
    } catch (error) {
      setTestState({ status: 'fail', message: (error as Error).message })
    }
  }

  const keyGuideUrl = PROVIDER_KEY_URLS[ai.provider]
  const showBaseUrlDirectly = ai.provider === 'custom' || ai.provider === 'ollama'
  const currentPreset = AI_PRESETS.find((candidate) => candidate.id === ai.provider)
  const datalistModels = Array.from(
    new Set([...(currentPreset?.model ? [currentPreset.model] : []), ...models]),
  )

  return (
    <div id="settings-ai" data-settings-section="settings-ai" className="scroll-mt-4 space-y-6">
      <SettingsSectionCard title={t('settings.ai.connectionSection')}>
        <SettingsRow label={t('settings.ai.provider')} htmlFor="ai-provider">
          <Select
            id="ai-provider"
            size="sm"
            value={ai.provider}
            onChange={(event) => onProviderChange(event.target.value as AiProvider)}
            wrapperClassName="w-full lg:w-[320px]"
          >
            {AI_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </Select>
        </SettingsRow>

        {showBaseUrlDirectly && (
          <SettingsRow label={t('settings.ai.baseUrl')} htmlFor="ai-base-url">
            <Input
              id="ai-base-url"
              size="sm"
              mono
              value={ai.baseUrl}
              onChange={(event) => updateAi({ baseUrl: event.target.value })}
              className="w-full lg:w-[320px]"
              placeholder="https://api.deepseek.com/v1"
              spellCheck={false}
              autoComplete="off"
            />
          </SettingsRow>
        )}

        <SettingsRow label={t('settings.ai.apiKey')} htmlFor="ai-api-key">
          <div className="w-full lg:w-[320px]">
            <div className="flex items-center gap-1.5">
              <Input
                id="ai-api-key"
                size="sm"
                mono
                value={ai.apiKey}
                onChange={(event) => updateAi({ apiKey: event.target.value })}
                type={showKey ? 'text' : 'password'}
                placeholder={t('settings.ai.apiKey.placeholder')}
                autoComplete="off"
                spellCheck={false}
              />
              <Button variant="ghost" size="sm" onClick={() => setShowKey((value) => !value)}>
                {showKey ? t('settings.ai.hideKey') : t('settings.ai.showKey')}
              </Button>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              {ai.apiKey && (
                <>
                  <span className="inline-flex items-center gap-1 text-success">
                    <ShieldCheck size={12} strokeWidth={1.5} />
                    {t('ai.keySaved')}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={clearApiKey}
                    className="px-2 text-xs text-subtle hover:bg-danger-soft hover:text-danger"
                  >
                    {t('ai.clearKey')}
                  </Button>
                </>
              )}
              {keyGuideUrl && (
                <a
                  href={keyGuideUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent underline-offset-2 hover:underline"
                >
                  {t('settings.ai.keyGuide')}
                  <ExternalLink size={12} strokeWidth={1.5} />
                </a>
              )}
            </div>
          </div>
        </SettingsRow>

        <SettingsRow label={t('settings.ai.model')} htmlFor="ai-model">
          <div className="w-full lg:w-[320px]">
            <div className="flex items-center gap-1.5">
              <Input
                id="ai-model"
                size="sm"
                mono
                list="ai-model-options"
                value={ai.model}
                onChange={(event) => updateAi({ model: event.target.value })}
                placeholder={t('settings.ai.modelPlaceholder')}
                spellCheck={false}
                autoComplete="off"
                className="min-w-0 flex-1"
              />
              <datalist id="ai-model-options">
                {datalistModels.map((model) => (
                  <option key={model} value={model} />
                ))}
              </datalist>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadModels()}
                disabled={!canFetchModels}
                loading={modelsLoading}
                leftIcon={<RefreshCw size={12} strokeWidth={1.5} />}
                title={!canFetchModels ? undefined : t('settings.ai.fetchModels')}
                className="shrink-0"
              >
                {modelsLoading ? t('settings.ai.fetchingModels') : t('settings.ai.fetchModels')}
              </Button>
            </div>
            {modelsError && (
              <p role="alert" className="mt-1 break-words text-xs text-danger">
                {modelsError}
              </p>
            )}
            {!modelsError && models.length > 0 && (
              <p role="status" className="mt-1 text-xs text-subtle">
                {t('settings.ai.models.loaded', { n: models.length })}
              </p>
            )}
            {!modelsError && models.length === 0 && aiNeedsKey(ai) && (
              <p className="mt-1 text-xs text-subtle">{t('settings.ai.keyRequired')}</p>
            )}
          </div>
        </SettingsRow>

        {!showBaseUrlDirectly && (
          <div className="py-3">
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={showEndpoint}
              onClick={() => setShowEndpoint((open) => !open)}
              leftIcon={
                <ChevronRight
                  size={14}
                  strokeWidth={1.5}
                  className={cn('transition-transform', showEndpoint && 'rotate-90')}
                />
              }
              className="-ml-2 text-muted hover:text-fg"
            >
              {t('settings.ai.customEndpoint')}
            </Button>
            {showEndpoint && (
              <div className="mt-2.5 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
                <label htmlFor="ai-base-url" className="text-sm font-medium text-fg">
                  {t('settings.ai.baseUrl')}
                </label>
                <Input
                  id="ai-base-url"
                  size="sm"
                  mono
                  value={ai.baseUrl}
                  onChange={(event) => updateAi({ baseUrl: event.target.value })}
                  className="w-full lg:w-[320px]"
                  placeholder="https://api.deepseek.com/v1"
                  spellCheck={false}
                  autoComplete="off"
                />
              </div>
            )}
          </div>
        )}

        <div className="py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void runAiTest()}
              disabled={aiNeedsKey(ai)}
              loading={testState.status === 'testing'}
              leftIcon={<RefreshCw size={12} strokeWidth={1.5} />}
            >
              {testState.status === 'testing' ? t('settings.ai.testing') : t('settings.ai.test')}
            </Button>
            {testState.status === 'ok' && (
              <span role="status" className="flex items-center gap-1 text-xs text-success">
                <CheckCircle2 size={14} strokeWidth={1.5} /> {t('settings.ai.ok')}
                {testState.message && <span className="text-subtle">· {testState.message}</span>}
              </span>
            )}
            {testState.status === 'fail' && (
              <span role="alert" className="flex items-start gap-1 text-xs text-danger">
                <XCircle size={14} strokeWidth={1.5} className="mt-0.5 shrink-0" />
                <span className="max-w-[360px] break-words">{testState.message}</span>
              </span>
            )}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-subtle">
            {t('settings.ai.hint')}
            <br />
            {t('settings.ai.localHint')}
          </p>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard title={t('settings.ai.languageSection')}>
        <SettingsRow label={t('settings.ai.summaryLanguage')} htmlFor="ai-summary-language">
          <Select
            id="ai-summary-language"
            size="sm"
            value={settings.aiLanguage}
            onChange={(event) => void saveSettings({ aiLanguage: event.target.value })}
            wrapperClassName="w-full lg:w-[320px]"
          >
            {LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {code === 'auto' ? t('settings.ai.autoLanguage') : languageLabel(code)}
              </option>
            ))}
          </Select>
        </SettingsRow>

        <SettingsRow label={t('settings.ai.targetLanguage')} htmlFor="ai-target-language">
          <Select
            id="ai-target-language"
            size="sm"
            value={settings.targetLanguage}
            onChange={(event) => void saveSettings({ targetLanguage: event.target.value })}
            wrapperClassName="w-full lg:w-[320px]"
          >
            {TRANSLATE_LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {languageLabel(code)}
              </option>
            ))}
          </Select>
        </SettingsRow>
      </SettingsSectionCard>
    </div>
  )
}
