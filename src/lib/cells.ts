import type { Chart } from './detectCharts'

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** Суцільна група петель у ряду: край із прибавками або рапорт. */
export interface Section {
  x0: number
  x1: number
  stitches: number
}

/**
 * Розкладає клітинки по рядах і ділить ряд на секції там, де між клітинками є проміжок.
 * Проміжок (наприклад, із пунктиром, що відділяє рапорт) петлею не вважається.
 */
export function addSections(chart: Chart, boxes: Box[]): Chart {
  const h = chart.rowHeight
  const cells = boxes.filter((b) => {
    const w = b.x1 - b.x0
    const bh = b.y1 - b.y0
    const cx = (b.x0 + b.x1) / 2
    return w > h * 0.5 && w < h * 2 && bh > h * 0.75 && bh < h * 1.25 && cx > chart.x0 && cx < chart.x1
  })
  const rows = chart.rows.map((row) => {
    const own = cells
      .filter((b) => Math.abs((b.y0 + b.y1) / 2 - row.y) < h * 0.4)
      .sort((a, b) => a.x0 - b.x0)
    const sections: Section[] = []
    let prev: Box | undefined
    for (const b of own) {
      const w = b.x1 - b.x0
      // Заливка й контур тієї самої клітинки накладаються.
      if (prev && b.x0 - prev.x0 < w * 0.4) continue
      const s = sections[sections.length - 1]
      if (s && b.x0 - s.x1 < w * 0.3) {
        s.x1 = b.x1
        s.stitches++
      } else sections.push({ x0: b.x0, x1: b.x1, stitches: 1 })
      prev = b
    }
    return sections.length ? { ...row, sections } : row
  })
  return { ...chart, rows }
}
