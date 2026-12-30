import { useState } from 'react'
import { t } from '../lib/i18n'
import { loadSettings, MARKS, saveSettings, type Settings, type Theme } from '../lib/settings'

export function Appearance() {
  const [settings, setSettings] = useState(loadSettings)
  const change = (p: Partial<Settings>) => {
    const s = { ...settings, ...p }
    setSettings(s)
    saveSettings(s)
  }
  return (
    <>
      <label className="field">
        <span>{t.theme}</span>
        <select value={settings.theme} onChange={(e) => change({ theme: e.target.value as Theme })}>
          <option value="auto">{t.themeAuto}</option>
          <option value="light">{t.themeLight}</option>
          <option value="dark">{t.themeDark}</option>
        </select>
      </label>
      <div className="field">
        <span>{t.markColour}</span>
        <div className="swatches">
          {MARKS.map((mark, i) => (
            <button
              key={mark}
              aria-label={t.colours[i]}
              aria-pressed={mark === settings.mark}
              style={{ background: mark }}
              onClick={() => change({ mark })}
            />
          ))}
        </div>
      </div>
    </>
  )
}
