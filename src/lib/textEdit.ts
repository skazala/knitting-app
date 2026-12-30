import type { Project } from './db'
import type { Chart, ChartRow } from './detectCharts'
import { parseLabel, rangeText } from './detectText'
import { t } from './i18n'

/** Замінює ряди опису й переносить поточний ряд і нотатки на нові номери. */
function replaceRows(p: Project, c: Chart, rows: ChartRow[], moved: (n: number) => number): Project {
  const numbered = rows.map((r, i) => ({ ...r, n: i + 1 }))
  const clamp = (n: number) => Math.min(numbered.length, Math.max(1, n))
  const notes: Record<number, string> = {}
  for (const [n, text] of Object.entries(p.notes?.[c.id] ?? {})) {
    const to = clamp(moved(Number(n)))
    notes[to] = notes[to] ? `${notes[to]}\n${text}` : text
  }
  const chart = { ...c, rows: numbered, page: numbered[0].lines?.[0].page ?? c.page, subtitle: rangeText(numbered) }
  return {
    ...p,
    charts: p.charts.map((x) => (x.id === c.id ? chart : x)),
    rows: { ...p.rows, [c.id]: clamp(moved(p.rows[c.id] ?? 1)) },
    notes: { ...p.notes, [c.id]: notes },
  }
}

export function removeStep(p: Project, c: Chart, n: number): Project {
  if (c.rows.length < 2) return p
  return replaceRows(p, c, c.rows.filter((r) => r.n !== n), (k) => (k > n ? k - 1 : k))
}

/** Приєднує ряд до попереднього: наприклад, якщо абзац помилково розділено. */
export function mergeStep(p: Project, c: Chart, n: number): Project {
  const i = c.rows.findIndex((r) => r.n === n)
  if (i < 1) return p
  const [a, b] = [c.rows[i - 1], c.rows[i]]
  const joined = { ...a, lines: [...a.lines!, ...b.lines!] }
  return replaceRows(p, c, [...c.rows.slice(0, i - 1), joined, ...c.rows.slice(i + 1)], (k) => (k >= n ? k - 1 : k))
}

/** Ділить ряд: рядки тексту від `line` стають окремим рядом. */
export function splitStep(p: Project, c: Chart, n: number, line: number): Project {
  const i = c.rows.findIndex((r) => r.n === n)
  const row = c.rows[i]
  if (!row?.lines || line < 1 || line >= row.lines.length) return p
  const tail = row.lines.slice(line)
  const label = parseLabel(tail[0].text)
  const added: ChartRow = {
    n: 0,
    y: tail[0].y,
    lines: tail,
    label: label ? [label.name, label.numbers[0]].filter(Boolean).join(' ') : t.continued(row.label ?? ''),
  }
  const rows = [...c.rows.slice(0, i), { ...row, lines: row.lines.slice(0, line) }, added, ...c.rows.slice(i + 1)]
  return replaceRows(p, c, rows, (k) => (k > n ? k + 1 : k))
}
