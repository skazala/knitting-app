import type { Reading } from '../lib/detectCharts'
import { t } from '../lib/i18n'

export function ReadingSelect({ value, onChange }: { value: Reading; onChange: (r: Reading) => void }) {
  return (
    <label className="field wide">
      <span>{t.howWorked}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as Reading)}>
        <option value="round">{t.round}</option>
        <option value="flat">{t.flat}</option>
        <option value="flat-reversed">{t.flatReversed}</option>
      </select>
    </label>
  )
}
