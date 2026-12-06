import { Monitor, Moon, Sun } from 'lucide-react'
import { useAppStore } from '../../lib/store'
import { useT } from '../../lib/useT'
import {
  SegmentedControl,
  Select,
  SettingsRow,
  SettingsSectionCard,
  Slider,
  Switch,
} from '../../design-system'
import type { Locale, ThemeMode } from '../../types'

const REFRESH_OPTIONS = [0, 15, 30, 60, 180]

export function AppearanceSection() {
  const t = useT()
  const settings = useAppStore((state) => state.settings)
  const saveSettings = useAppStore((state) => state.saveSettings)

  return (
    <SettingsSectionCard id="settings-appearance" title={t('settings.section.appearance')}>
      <SettingsRow label={t('settings.theme')}>
        <SegmentedControl<ThemeMode>
          fullWidth
          ariaLabel={t('a11y.themeSelect')}
          className="sm:inline-flex sm:w-auto"
          value={settings.theme}
          onChange={(theme) => void saveSettings({ theme })}
          options={[
            { value: 'light', label: t('settings.theme.light'), icon: <Sun size={14} strokeWidth={1.5} /> },
            { value: 'dark', label: t('settings.theme.dark'), icon: <Moon size={14} strokeWidth={1.5} /> },
            { value: 'system', label: t('settings.theme.system'), icon: <Monitor size={14} strokeWidth={1.5} /> },
          ]}
        />
      </SettingsRow>
      <SettingsRow label={t('settings.locale')}>
        <SegmentedControl<Locale>
          fullWidth
          ariaLabel={t('a11y.localeSelect')}
          className="sm:inline-flex sm:w-auto"
          value={settings.locale}
          onChange={(locale) => void saveSettings({ locale })}
          options={[
            { value: 'zh', label: '中文' },
            { value: 'en', label: 'English' },
          ]}
        />
      </SettingsRow>
      <div className="py-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-fg">{t('settings.fontSize')}</span>
          <span className="font-mono text-xs tabular-nums text-subtle">{settings.fontSize}px</span>
        </div>
        <Slider
          aria-label={t('settings.fontSize')}
          min={15}
          max={22}
          step={1}
          value={settings.fontSize}
          onChange={(fontSize) => void saveSettings({ fontSize })}
          className="mt-3"
        />
        <p
          className="mt-3 rounded-md bg-hover px-3 py-2 text-muted"
          style={{ fontSize: settings.fontSize, lineHeight: 1.7 }}
        >
          {t('settings.preview')}
        </p>
      </div>
    </SettingsSectionCard>
  )
}

export function ReadingSection() {
  const t = useT()
  const settings = useAppStore((state) => state.settings)
  const saveSettings = useAppStore((state) => state.saveSettings)

  return (
    <SettingsSectionCard id="settings-reading" title={t('settings.section.reading')}>
      <Switch
        checked={settings.markReadOnOpen}
        onChange={(value) => void saveSettings({ markReadOnOpen: value })}
        label={t('settings.markReadOnOpen')}
        description={t('settings.markReadOnOpen.desc')}
      />
      <Switch
        checked={settings.autoExtract}
        onChange={(value) => void saveSettings({ autoExtract: value })}
        label={t('settings.autoExtract')}
        description={t('settings.autoExtract.desc')}
      />
      <SettingsRow
        label={t('settings.refreshInterval')}
        description={t('settings.refreshInterval.desc')}
        htmlFor="settings-refresh-interval"
      >
        <Select
          id="settings-refresh-interval"
          size="sm"
          value={settings.refreshMinutes}
          onChange={(event) => void saveSettings({ refreshMinutes: Number(event.target.value) })}
          wrapperClassName="w-full sm:w-auto"
        >
          {REFRESH_OPTIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes === 0 ? t('settings.refresh.never') : t('settings.refresh.minutes', { n: minutes })}
            </option>
          ))}
        </Select>
      </SettingsRow>
    </SettingsSectionCard>
  )
}
