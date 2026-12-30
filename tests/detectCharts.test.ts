import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { detectCharts, type Token } from '../src/lib/detectCharts'
import { addSections, type Box } from '../src/lib/cells'
import { findCharts } from '../src/lib/extract'

const num = (n: number, x: number, y: number): Token => ({ text: String(n), x, y, w: n > 9 ? 6 : 3, h: 6 })
const column = (from: number, to: number, x: number, yFirst: number, inc = 1, perRow = -8) => {
  const out: Token[] = []
  for (let n = from; n <= to; n += inc) out.push(num(n, x, yFirst + (n - from) * perRow))
  return out
}

describe('detectCharts', () => {
  it('об’єднує лівий і правий стовпчики номерів', () => {
    const [c, ...rest] = detectCharts([...column(1, 20, 50, 400), ...column(1, 20, 450, 400)], 1, 600)
    expect(rest).toEqual([])
    expect(c.rows.map((r) => r.n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
    expect(c.rows[0].y).toBeGreaterThan(c.rows[19].y)
    expect([c.x0, c.x1]).toEqual([50, 456])
    expect(c.rowHeight).toBeCloseTo(8)
  })

  it('збирає непарні ряди справа і парні зліва', () => {
    const [c, ...rest] = detectCharts([...column(1, 15, 450, 400, 2), ...column(2, 16, 50, 392, 2)], 1, 600)
    expect(rest).toEqual([])
    expect(c.rows).toHaveLength(16)
    c.rows.forEach((r) => expect(r.y).toBeCloseTo(400 - 6 * 0.35 - (r.n - 1) * 8))
  })

  it('розуміє нумерацію згори вниз і продовження з ряду 21', () => {
    const [c] = detectCharts(column(21, 40, 450, 100, 1, 8), 3, 600)
    expect(c.rows[0].n).toBe(21)
    expect(c.rows[0].y).toBeLessThan(c.rows[19].y)
    expect(c.id).toBe('p3-1')
  })

  it('розділяє дві схеми поруч', () => {
    const t = [50, 250, 320, 520].flatMap((x) => column(1, 12, x, 400))
    expect(detectCharts(t, 1, 600).map((c) => c.x0)).toEqual([50, 320])
  })

  it('не плутає номери петель і звичайний текст зі схемою', () => {
    const stitches = Array.from({ length: 24 }, (_, i) => num(24 - i, 50 + i * 8, 420))
    const joined: Token = { text: '12 11 10 9 8 7 6 5 4 3 2 1', x: 50, y: 460, w: 100, h: 6 }
    expect(detectCharts([...stitches, joined, { ...num(1, 10, 10), text: 'Row 1' }], 1, 600)).toEqual([])
  })
})

describe('addSections', () => {
  it('не рахує проміжок із пунктиром як петлю, навіть якщо він завширшки з клітинку', () => {
    const [chart] = detectCharts([...column(1, 6, 50, 400), ...column(1, 6, 200, 400)], 1, 600)
    const boxes: Box[] = chart.rows.flatMap((r) =>
      [60, 68, /* 76 — роздільник */ 84, 92, 100, /* 108 — роздільник */ 116].flatMap((x) => {
        const cell = { x0: x, x1: x + 8, y0: r.y - 4, y1: r.y + 4 }
        return [cell, { ...cell }]
      }),
    )
    boxes.push({ x0: 78, x1: 78, y0: 340, y1: 410 })
    for (const r of addSections(chart, boxes).rows) expect(r.sections?.map((s) => s.stitches)).toEqual([2, 3, 1])
  })
})

const sample = 'Blumen_charts_dark_background_V01.pdf'
// PDF захищений авторським правом і не зберігається в git, тому тест працює лише локально.
describe.skipIf(!existsSync(sample))('справжня схема Blumen', () => {
  it('знаходить усі схеми й усі ряди', async () => {
    const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const doc = await getDocument({ data: new Uint8Array(readFileSync(sample)) }).promise
    const charts = await findCharts(doc, OPS)
    if (process.env.SHOW) console.log(charts.map((c) => `${c.id} ${c.title}: ${c.rows.map((r) => r.sections?.map((x) => x.stitches).join('+')).join(' ')}`).join('\n'))
    expect(new Set(charts.map((c) => c.page)).size).toBe(28)
    expect(new Set(charts.map((c) => c.size))).toEqual(new Set(Array.from({ length: 10 }, (_, i) => String(i + 1))))
    for (const c of charts) {
      expect(c.rows).toHaveLength(19)
      expect(c.rows[0].n).toBe(1)
      for (const r of c.rows) expect(r.sections?.[1]?.stitches, `${c.id}, ряд ${r.n}`).toBe(32)
      c.rows.slice(1).forEach((r, i) => expect(Math.abs(c.rows[i].y - r.y - c.rowHeight)).toBeLessThan(c.rowHeight * 0.15))
    }
  }, 30000)
})
