import { useState } from 'react'
import { t } from '../lib/i18n'
import { counterShown, type Counter, type CounterMode } from '../lib/progress'

const modes = (): Record<CounterMode, string> => ({
  manual: t.countManual,
  'each-row': t.countEachRow,
  'per-row': t.countPerRow,
})

const digits = (v: string) => Number(v.replace(/\D/g, '').slice(0, 3))

export function CounterChip({ counter, onTap }: { counter: Counter; onTap: () => void }) {
  const shown = counterShown(counter)
  const reached = counter.target > 0 && shown >= counter.target
  return (
    <button className="chip" data-reached={reached} aria-label={t.addOne(counter.name, shown)} onClick={onTap}>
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
              <span>{modes()[c.mode]}</span>
            </div>
            <button aria-label={t.minusOne(c.name)} onClick={() => set(c.id, { value: Math.max(0, c.value - 1) })}>
              −
            </button>
            <output>
              {counterShown(c)}
              {c.target > 0 && `/${c.target}`}
            </output>
            <button aria-label={t.plusOne(c.name)} onClick={() => set(c.id, { value: c.value + 1 })}>
              +
            </button>
            <button className="quiet" onClick={() => set(c.id, { value: 0 })}>
              {t.reset}
            </button>
            <button
              className="quiet"
              onClick={() => confirm(t.confirmCounter(c.name)) && onChange(counters.filter((x) => x.id !== c.id))}
            >
              {t.remove}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="new-counter"
        onSubmit={(e) => {
          e.preventDefault()
          const counter = {
            id: `c${Date.now()}`,
            name: name.trim() || t.counter,
            value: 0,
            target: digits(target),
            mode,
          }
          onChange([...counters, counter])
          setName('')
          setTarget('')
        }}
      >
        <label className="field">
          <span>{t.newCounter}</span>
          <input
            value={name}
            maxLength={30}
            placeholder={t.counterPlaceholder}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          <span>{t.target}</span>
          <input
            inputMode="numeric"
            value={target}
            placeholder={t.noTarget}
            onChange={(e) => setTarget(e.target.value.replace(/\D/g, '').slice(0, 3))}
          />
        </label>
        <label className="field wide">
          <span>{t.howToCount}</span>
          <select value={mode} onChange={(e) => setMode(e.target.value as CounterMode)}>
            {Object.entries(modes()).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="primary">{t.addCounter}</button>
      </form>
    </>
  )
}
