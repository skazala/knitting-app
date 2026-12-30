import type { Project } from './db'
import type { Chart } from './detectCharts'

/** Вручну; +1 після кожного зв'язаного ряду; з нуля на кожному ряді. */
export type CounterMode = 'manual' | 'each-row' | 'per-row'

export interface Counter {
  id: string
  name: string
  /** Скільки натиснуто або зв'язано загалом. */
  value: number
  /** 0 — без мети. */
  target: number
  mode: CounterMode
}

export interface Repeat {
  current: number
  total: number
}

export const firstRow = (c: Chart) => c.rows[0].n
export const lastRow = (c: Chart) => c.rows[c.rows.length - 1].n
export const currentRow = (p: Project, c: Chart) => p.rows[c.id] ?? firstRow(c)
export const repeatOf = (p: Project, c: Chart): Repeat => p.repeats?.[c.id] ?? { current: 1, total: writtenRepeats(p, c) }
export const pageOf = (c: Chart, row: number) => c.rows.find((r) => r.n === row)?.lines?.[0].page ?? c.page

/** Кількість повторів, указана в самому описі для обраного розміру. */
function writtenRepeats(p: Project, c: Chart): number {
  const r = c.text?.repeats
  if (!r) return 1
  return Math.max(1, (r.length === 1 ? r[0] : r[p.size ?? -1]) ?? 1)
}

/** Обирає розмір і оновлює повтори там, де їх задано в описі. */
export function setSize(p: Project, size: number): Project {
  const next = { ...p, size }
  const repeats = { ...p.repeats }
  for (const c of p.charts)
    if (c.text?.repeats && repeats[c.id]) {
      const total = writtenRepeats(next, c)
      repeats[c.id] = { total, current: Math.min(repeats[c.id].current, total) }
    }
  return { ...next, repeats }
}

export const rowName = (c: Chart, row: number) => c.rows.find((r) => r.n === row)?.label ?? `Ряд ${row}`

/** Де ми зараз: «ряд 7 з 19» або «Short Row 3, крок 3 з 9». */
export function positionText(p: Project, c: Chart): string {
  const row = currentRow(p, c)
  return c.text ? `${rowName(c, row)}, крок ${row} з ${lastRow(c)}` : `ряд ${row} з ${lastRow(c)}`
}

/** Значення для показу: лічильник рядів після досягнення мети йде по колу. */
export function counterShown(c: Counter): number {
  return c.mode === 'each-row' && c.target && c.value ? ((c.value - 1) % c.target) + 1 : c.value
}

function moveCounters(p: Project, rows: number): Project {
  if (!p.counters) return p
  return {
    ...p,
    counters: p.counters.map((c) => {
      if (c.mode === 'per-row') return { ...c, value: 0 }
      if (c.mode === 'each-row') return { ...c, value: Math.max(0, c.value + rows) }
      return c
    }),
  }
}

const place = (p: Project, c: Chart, row: number, repeat: Repeat, done: boolean): Project => ({
  ...p,
  chartId: c.id,
  rows: { ...p.rows, [c.id]: row },
  repeats: { ...p.repeats, [c.id]: repeat },
  done: { ...p.done, [c.id]: done },
})

/** Поточний ряд зв'язано. */
export function nextRow(p: Project, c: Chart): Project {
  const row = currentRow(p, c)
  const rep = repeatOf(p, c)
  if (row < lastRow(c)) return moveCounters(place(p, c, row + 1, rep, false), 1)
  if (rep.current < rep.total)
    return moveCounters(place(p, c, firstRow(c), { ...rep, current: rep.current + 1 }, false), 1)
  // Повторне «Готово» не рахує останній ряд удруге.
  return p.done[c.id] ? p : moveCounters(place(p, c, row, rep, true), 1)
}

export const canGoBack = (p: Project, c: Chart) => currentRow(p, c) > firstRow(c) || repeatOf(p, c).current > 1

export function previousRow(p: Project, c: Chart): Project {
  if (!canGoBack(p, c)) return p
  const row = currentRow(p, c)
  const rep = repeatOf(p, c)
  // Після «Готово» останній ряд теж уже враховано.
  const undo = p.done[c.id] && row === lastRow(c) ? -2 : -1
  const target =
    row > firstRow(c)
      ? place(p, c, row - 1, rep, false)
      : place(p, c, lastRow(c), { ...rep, current: rep.current - 1 }, false)
  return moveCounters(target, undo)
}

/** Перехід до довільного ряду: лічильники рядів не чіпаємо. */
export const goToRow = (p: Project, c: Chart, row: number) =>
  moveCounters(place(p, c, row, repeatOf(p, c), false), 0)

export function setRepeats(p: Project, c: Chart, total: number): Project {
  const { current } = repeatOf(p, c)
  return { ...p, repeats: { ...p.repeats, [c.id]: { total, current: Math.min(current, total) } } }
}

/** Відкриває схему; завершену (наприклад, для другого рукава) починає спочатку. */
export function openChart(p: Project, c: Chart): Project {
  if (!p.done[c.id] || currentRow(p, c) !== lastRow(c)) return { ...p, chartId: c.id }
  return place(p, c, firstRow(c), { ...repeatOf(p, c), current: 1 }, false)
}

export const noteOf = (p: Project, c: Chart, row: number) => p.notes?.[c.id]?.[row] ?? ''

export function setNote(p: Project, c: Chart, row: number, text: string): Project {
  const { [row]: _old, ...rest } = p.notes?.[c.id] ?? {}
  return { ...p, notes: { ...p.notes, [c.id]: text.trim() ? { ...rest, [row]: text.trim() } : rest } }
}
