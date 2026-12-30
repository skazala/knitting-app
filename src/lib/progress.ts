import type { Project } from './db'
import type { Chart } from './detectCharts'
import { t } from './i18n'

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
export const repeatOf = (p: Project, c: Chart): Repeat =>
  p.repeats?.[c.id] ?? { current: 1, total: writtenRepeats(p, c) }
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

export const rowName = (c: Chart, row: number) => c.rows.find((r) => r.n === row)?.label ?? t.row(row)

/** Де ми зараз: «ряд 7 з 19» або «Short Row 3, крок 3 з 9». */
export function positionText(p: Project, c: Chart): string {
  const row = currentRow(p, c)
  return c.text ? `${rowName(c, row)}, ${t.stepOf(row, lastRow(c))}` : t.rowOf(row, lastRow(c))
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

/**
 * Схеми, які можна в'язати одним рядом: частини того самого розділу на тій самій сторінці,
 * наприклад рукави й тулуб реглана. Порожньо, якщо таких немає.
 */
export function siblings(p: Project, c: Chart): Chart[] {
  if (c.text || c.manual || !c.subtitle) return []
  const group = p.charts.filter(
    (x) =>
      !x.text &&
      !x.manual &&
      x.subtitle &&
      x.page === c.page &&
      x.title === c.title &&
      firstRow(x) === firstRow(c) &&
      lastRow(x) === lastRow(c),
  )
  return group.length > 1 && new Set(group.map((x) => x.subtitle)).size === group.length ? group : []
}

export function isLinked(p: Project, c: Chart): boolean {
  const [first] = siblings(p, c)
  return !!first && p.links?.[first.id] === true
}

/** Схеми, чий ряд змінюється разом із рядом цієї. */
const together = (p: Project, c: Chart) => (isLinked(p, c) ? siblings(p, c) : [c])

function place(p: Project, c: Chart, row: number, repeat: Repeat, done: boolean): Project {
  const next = { ...p, chartId: c.id, rows: { ...p.rows }, repeats: { ...p.repeats }, done: { ...p.done } }
  for (const { id } of together(p, c)) {
    next.rows[id] = row
    next.repeats[id] = repeat
    next.done[id] = done
  }
  return next
}

/** Вмикає спільний ряд (решта схем переходить на ряд цієї) або вимикає його. */
export function setLinked(p: Project, c: Chart, on: boolean): Project {
  const [first] = siblings(p, c)
  if (!first) return p
  const next = { ...p, links: { ...p.links, [first.id]: on } }
  return on ? place(next, c, currentRow(p, c), repeatOf(p, c), !!p.done[c.id]) : next
}

/**
 * Зв'язує частини одного розділу, якщо про них ще не вирішено.
 * Коли їх уже в'язали окремо й ряди різні, нічого не змінює: який ряд правильний, знає лише людина.
 */
export function linkNew(p: Project): Project {
  let next = p
  for (const c of p.charts) {
    const group = siblings(next, c)
    if (group[0]?.id !== c.id || next.links?.[c.id] !== undefined) continue
    const started = group.filter((x) => next.rows[x.id] !== undefined)
    const places = new Set(started.map((x) => `${next.rows[x.id]}/${repeatOf(next, x).current}`))
    next =
      places.size > 1
        ? { ...next, links: { ...next.links, [c.id]: false } }
        : started.length
          ? { ...setLinked(next, started[0], true), chartId: next.chartId }
          : { ...next, links: { ...next.links, [c.id]: true } }
  }
  return next
}

/** Підписи без спільних слів: «CW PATTERN SLEEVES», «CW PATTERN BODY» → «SLEEVES», «BODY». */
export function shortNames(names: string[]): string[] {
  if (names.length < 2) return names
  const words = names.map((n) => n.split(' '))
  while (words.every((w) => w.length > 1 && w[0] === words[0][0])) words.forEach((w) => w.shift())
  return words.map((w) => w.join(' '))
}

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
export const goToRow = (p: Project, c: Chart, row: number) => moveCounters(place(p, c, row, repeatOf(p, c), false), 0)

export function setRepeats(p: Project, c: Chart, total: number): Project {
  const { current } = repeatOf(p, c)
  const repeats = { ...p.repeats }
  for (const { id } of together(p, c)) repeats[id] = { total, current: Math.min(current, total) }
  return { ...p, repeats }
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
