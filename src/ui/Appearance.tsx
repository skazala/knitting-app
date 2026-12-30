import { useState } from 'react'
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
        <span>Тема</span>
        <select value={settings.theme} onChange={(e) => change({ theme: e.target.value as Theme })}>
          <option value="auto">Як на пристрої</option>
          <option value="light">Світла</option>
          <option value="dark">Темна</option>
        </select>
      </label>
      <div className="field">
        <span>Колір підсвітки</span>
        <div className="swatches">
          {MARKS.map((m) => (
            <button
              key={m.value}
              aria-label={m.name}
              aria-pressed={m.value === settings.mark}
              style={{ background: m.value }}
              onClick={() => change({ mark: m.value })}
            />
          ))}
        </div>
      </div>
    </>
  )
}
