import type { Reading } from '../lib/detectCharts'

export function ReadingSelect({ value, onChange }: { value: Reading; onChange: (r: Reading) => void }) {
  return (
    <label className="field wide">
      <span>Як в’яжемо</span>
      <select value={value} onChange={(e) => onChange(e.target.value as Reading)}>
        <option value="round">По колу: усі ряди справа наліво</option>
        <option value="flat">Поворотні ряди: непарні справа наліво</option>
        <option value="flat-reversed">Поворотні ряди: непарні зліва направо</option>
      </select>
    </label>
  )
}
