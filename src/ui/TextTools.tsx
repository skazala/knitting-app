import type { Project } from '../lib/db'
import type { Chart } from '../lib/detectCharts'
import { mergeStep, removeStep, splitStep } from '../lib/textEdit'
import { hasSizes, pickSize } from '../lib/textSizes'

export function SizePicker({ sizes, value, onPick }: { sizes: string[]; value?: number; onPick: (i: number) => void }) {
  return (
    <div className="sizes">
      <span>Мій розмір</span>
      {sizes.map((s, i) => (
        <button key={s} aria-pressed={i === value} onClick={() => onPick(i)}>
          {s}
        </button>
      ))}
    </div>
  )
}

/** Текст поточного ряду, де з переліків лишилося число обраного розміру. */
export function Instruction({ project, chart, row, onSize }: { project: Project; chart: Chart; row: number; onSize: () => void }) {
  const text = (chart.rows.find((r) => r.n === row)?.lines ?? []).map((l) => l.text).join(' ')
  const count = project.sizes?.length ?? 0
  return (
    <div className="instruction">
      <p lang="en">
        {pickSize(text, project.size, count).map((p, i) => (p.chosen ? <mark key={i}>{p.text}</mark> : p.text))}
      </p>
      {project.size === undefined && hasSizes(text, count) && (
        <button className="quiet" onClick={onSize}>
          Обрати мій розмір
        </button>
      )}
    </div>
  )
}

export function StepEditor({ chart, onChange }: { chart: Chart; onChange: (f: (p: Project) => Project) => void }) {
  return (
    <>
      <p className="hint">Тут можна виправити, якщо додаток неправильно поділив опис на ряди.</p>
      <ol className="steps">
        {chart.rows.map((r) => (
          <li key={r.n}>
            <strong>{r.label}</strong>
            {r.lines?.map((l, i) => (
              <div key={i} className="step-line">
                {i > 0 && (
                  <button className="quiet" onClick={() => onChange((p) => splitStep(p, chart, r.n, i))}>
                    Розділити тут
                  </button>
                )}
                <span lang="en">{l.text}</span>
              </div>
            ))}
            <div>
              {r.n > 1 && (
                <button className="quiet" onClick={() => onChange((p) => mergeStep(p, chart, r.n))}>
                  Приєднати до попереднього
                </button>
              )}
              {chart.rows.length > 1 && (
                <button className="quiet" onClick={() => onChange((p) => removeStep(p, chart, r.n))}>
                  Прибрати
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}
