import type { Chart, Reading } from './detectCharts'

export interface Point {
  x: number
  y: number
}

/** Кути рамки: лівий верхній, правий верхній, правий нижній, лівий нижній. */
export type Quad = [Point, Point, Point, Point]

export interface ManualInput {
  id: string
  page: number
  title: string
  quad: Quad
  rows: number
  /** 0 — кількість петель не вказано. */
  stitches: number
  firstRow: number
  /** Перший ряд унизу схеми. */
  fromBottom: boolean
  reading: Reading
}

const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

/** Смуга рамки між частками висоти t0 і t1. Працює й для перекошеного скану. */
export function strip([tl, tr, br, bl]: Quad, t0: number, t1: number): Quad {
  return [lerp(tl, bl, t0), lerp(tr, br, t0), lerp(tr, br, t1), lerp(tl, bl, t1)]
}

/** Положення ряду як частки висоти рамки, рахуючи згори. */
export function rowSpan(index: number, count: number, fromBottom: boolean): [number, number] {
  const i = fromBottom ? count - 1 - index : index
  return [i / count, (i + 1) / count]
}

/** Рамка не вивернута: кути йдуть за годинниковою стрілкою і не перетинаються. */
export function isValidQuad(q: Quad): boolean {
  return q.every((p, i) => {
    const b = q[(i + 1) % 4]
    const c = q[(i + 2) % 4]
    return (b.x - p.x) * (c.y - b.y) - (b.y - p.y) * (c.x - b.x) > 0
  })
}

export function makeManualChart(m: ManualInput): Chart {
  const [tl, tr, br, bl] = m.quad
  const height = (bl.y - tl.y + (br.y - tr.y)) / 2
  const rows = Array.from({ length: m.rows }, (_, i) => {
    const s = strip(m.quad, ...rowSpan(i, m.rows, m.fromBottom))
    const xs = s.map((p) => p.x)
    return {
      n: m.firstRow + i,
      y: s.reduce((sum, p) => sum + p.y, 0) / 4,
      ...(m.stitches ? { sections: [{ x0: Math.min(...xs), x1: Math.max(...xs), stitches: m.stitches }] } : {}),
    }
  })
  return {
    id: m.id,
    page: m.page,
    title: m.title,
    subtitle: '',
    size: '',
    rows,
    rowHeight: height / m.rows,
    x0: Math.min(tl.x, bl.x),
    x1: Math.max(tr.x, br.x),
    reading: m.reading,
    manual: m,
  }
}

/** Чи читають ряд справа наліво. */
export function isRightToLeft(chart: Chart, row: number): boolean {
  if (chart.reading === 'flat') return row % 2 === 1
  if (chart.reading === 'flat-reversed') return row % 2 === 0
  return true
}
