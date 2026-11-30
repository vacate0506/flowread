import { useEffect, useState } from 'react'
import { CheckCircle2, KeyRound, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import { AI_PRESETS, type AiProvider } from '@flowread/shared'
import { aiNeedsKey, useAppStore } from '../../lib/store'
import { useT } from '../../lib/useT'
import { fetchAiModels, testAi } from '../../lib/api'
import { proxyForAi } from '../../lib/proxy'
import { languageLabel } from '../../lib/languages'
import { Button, Input, Select, SettingsRow, SettingsSectionCard } from '../../design-system'

const LANGUAGES = ['auto', 'zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'fr', 'de', 'es']
const TRANSLATE_LANGUAGES = LANGUAGES.filter((code) => code !== 'auto')

export function AiServiceSection({ modalOpen }: { modalOpen: boolean }) {
  const t = useT()
  const settings = useAppStore((state) => state.settings)
  const saveSettings = useAppStore((state) => state.saveSettings)

  const [testState, setTestState] = useState<{ status: 'idle' | 'testing' | 'ok' | 'fail'; message?: string }>({
    status: 'idle',
  })
  const [showKey, setShowKey] = useState(false)
  const [models, setModels] = useState<string[]>([])
  const [modelsLoading, setModelsLoading] = useState(false)
  const [modelsError, setModelsError] = useState<string | null>(null)

  useEffect(() => {
    if (modalOpen) setTestState({ status: 'idle' })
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
      } else if (!list.includes(ai.model)) {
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

  return (
    <SettingsSectionCard id="settings-ai" title={t('settings.section.ai')} icon={<KeyRound size={14} />}>
      <SettingsRow label={t('settings.ai.provider')}>
        <Select
          size="sm"
          aria-label={t('settings.ai.provider')}
          value={ai.provider}
          onChange={(event) => onProviderChange(event.target.value as AiProvider)}
          wrapperClassName="w-full sm:w-auto"
        >
          {AI_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </Select>
      </SettingsRow>

      <SettingsRow label={t('settings.ai.baseUrl')}>
        <Input
          size="sm"
          value={ai.baseUrl}
          onChange={(event) => updateAi({ baseUrl: event.target.value })}
          className="w-full sm:w-[300px]"
          placeholder="https://api.deepseek.com/v1"
          spellCheck={false}
        />
      </SettingsRow>

      <SettingsRow label={t('settings.ai.apiKey')}>
        <div className="w-full sm:w-[300px]">
          <div className="flex items-center gap-1.5">
            <Input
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
          {ai.apiKey && (
            <p className="mt-1 flex items-center gap-1 text-xs text-success">
              <ShieldCheck size={12} /> {t('ai.keySaved')}
              <button
                type="button"
                onClick={() => updateAi({ apiKey: '' })}
                className="ml-1 text-subtle underline-offset-2 hover:text-danger hover:underline"
              >
                {t('ai.clearKey')}
              </button>
            </p>
          )}
        </div>
      </SettingsRow>

      <SettingsRow label={t('settings.ai.model')}>
        <div className="w-full sm:w-[340px]">
          <div className="flex items-center gap-1.5">
            <Select
              size="sm"
              mono
              aria-label={t('settings.ai.model')}
              value={ai.model}
              onChange={(event) => updateAi({ model: event.target.value })}
              wrapperClassName="min-w-0 flex-1"
            >
              {ai.model && !models.includes(ai.model) && <option value={ai.model}>{ai.model}</option>}
              {models.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
              {!ai.model && <option value="">{t('settings.ai.models.pick')}</option>}
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadModels()}
              disabled={!canFetchModels}
              loading={modelsLoading}
              leftIcon={<RefreshCw size={12} />}
              title={!canFetchModels ? undefined : t('settings.ai.fetchModels')}
            >
              {modelsLoading ? t('settings.ai.fetchingModels') : t('settings.ai.fetchModels')}
            </Button>
          </div>
          {modelsError && <p className="mt-1 break-words text-xs text-danger">{modelsError}</p>}
          {!modelsError && models.length > 0 && (
            <p className="mt-1 text-xs text-subtle">{t('settings.ai.models.loaded', { n: models.length })}</p>
          )}
          {!modelsError && models.length === 0 && aiNeedsKey(ai) && (
            <p className="mt-1 text-xs text-subtle">{t('settings.ai.keyRequired')}</p>
          )}
        </div>
      </SettingsRow>

      <SettingsRow label={t('settings.ai.summaryLanguage')}>
        <Select
          size="sm"
          aria-label={t('settings.ai.summaryLanguage')}
          value={settings.aiLanguage}
          onChange={(event) => void saveSettings({ aiLanguage: event.target.value })}
          wrapperClassName="w-full sm:w-auto"
        >
          {LANGUAGES.map((code) => (
            <option key={code} value={code}>
              {code === 'auto' ? t('settings.ai.autoLanguage') : languageLabel(code)}
            </option>
          ))}
        </Select>
      </SettingsRow>

      <SettingsRow label={t('settings.ai.targetLanguage')}>
        <Select
          size="sm"
          aria-label={t('settings.ai.targetLanguage')}
          value={settings.targetLanguage}
          onChange={(event) => void saveSettings({ targetLanguage: event.target.value })}
          wrapperClassName="w-full sm:w-auto"
        >
          {TRANSLATE_LANGUAGES.map((code) => (
            <option key={code} value={code}>
              {languageLabel(code)}
            </option>
          ))}
        </Select>
      </SettingsRow>

      <div className="py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void runAiTest()}
            disabled={aiNeedsKey(ai)}
            loading={testState.status === 'testing'}
            leftIcon={<RefreshCw size={12} />}
          >
            {testState.status === 'testing' ? t('settings.ai.testing') : t('settings.ai.test')}
          </Button>
          {testState.status === 'ok' && (
            <span className="flex items-center gap-1 text-xs text-success">
              <CheckCircle2 size={14} /> {t('settings.ai.ok')}
              {testState.message && <span className="text-subtle">· {testState.message}</span>}
            </span>
          )}
          {testState.status === 'fail' && (
            <span className="flex items-start gap-1 text-xs text-danger">
              <XCircle size={14} className="mt-0.5 shrink-0" />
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
  )
}
