import { useState } from 'react'
import { counterShown, type Counter, type CounterMode } from '../lib/progress'

const MODES: Record<CounterMode, string> = {
  manual: 'Дотиком: +1',
  'each-row': 'Сам додає +1 після кожного ряду',
  'per-row': 'Дотиком, з нуля в кожному ряді',
}

const digits = (v: string) => Number(v.replace(/\D/g, '').slice(0, 3))

export function CounterChip({ counter, onTap }: { counter: Counter; onTap: () => void }) {
  const shown = counterShown(counter)
  const reached = counter.target > 0 && shown >= counter.target
  return (
    <button className="chip" data-reached={reached} aria-label={`${counter.name}: ${shown}, додати один`} onClick={onTap}>
      {counter.name}{' '}
      <strong>
        {shown}
        {counter.target > 0 && `/${counter.target}`}
      </strong>
    </button>
  )
}

export function CounterList({ counters, onChange }: { counters: Counter[]; onChange: (c: Counter[]) => void }) {
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [mode, setMode] = useState<CounterMode>('manual')
  const set = (id: string, p: Partial<Counter>) => onChange(counters.map((c) => (c.id === id ? { ...c, ...p } : c)))

  return (
    <>
      <ul className="counters">
        {counters.map((c) => (
          <li key={c.id}>
            <div>
              <strong>{c.name}</strong>
              <span>{MODES[c.mode]}</span>
            </div>
            <button aria-label={`${c.name}: мінус один`} onClick={() => set(c.id, { value: Math.max(0, c.value - 1) })}>
              −
            </button>
            <output>
              {counterShown(c)}
              {c.target > 0 && `/${c.target}`}
            </output>
            <button aria-label={`${c.name}: плюс один`} onClick={() => set(c.id, { value: c.value + 1 })}>
              +
            </button>
            <button className="quiet" onClick={() => set(c.id, { value: 0 })}>
              Обнулити
            </button>
            <button
              className="quiet"
              onClick={() => confirm(`Видалити лічильник «${c.name}»?`) && onChange(counters.filter((x) => x.id !== c.id))}
            >
              Видалити
            </button>
          </li>
        ))}
      </ul>
      <form
        className="new-counter"
        onSubmit={(e) => {
          e.preventDefault()
          const counter = { id: `c${Date.now()}`, name: name.trim() || 'Лічильник', value: 0, target: digits(target), mode }
          onChange([...counters, counter])
          setName('')
          setTarget('')
        }}
      >
        <label className="field">
          <span>Новий лічильник</span>
          <input value={name} maxLength={30} placeholder="напр. Рапорт у колі" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Мета</span>
          <input
            inputMode="numeric"
            value={target}
            placeholder="без мети"
            onChange={(e) => setTarget(e.target.value.replace(/\D/g, '').slice(0, 3))}
          />
        </label>
        <label className="field wide">
          <span>Як рахувати</span>
          <select value={mode} onChange={(e) => setMode(e.target.value as CounterMode)}>
            {Object.entries(MODES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="primary">Додати лічильник</button>
      </form>
    </>
  )
}
