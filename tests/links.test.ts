import { existsSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import type { Project } from '../src/lib/db'
import type { Chart } from '../src/lib/detectCharts'
import { findCharts } from '../src/lib/extract'
import { setLang, t } from '../src/lib/i18n'
import * as P from '../src/lib/progress'

const chart = (id: string, subtitle: string, rest: Partial<Chart> = {}): Chart => ({
  id, page: 6, title: 'CHART B', subtitle, size: '2', rowHeight: 8, x0: 0, x1: 9,
  rows: [1, 2, 3].map((n) => ({ n, y: 100 - n * 8 })), ...rest,
})
const sleeves = chart('s', 'CW PATTERN SLEEVES')
const body = chart('b', 'CW PATTERN BODY')
const project = (rest: Partial<Project> = {}): Project => ({
  id: 'p', name: 'P', pages: 9, createdAt: 1, openedAt: 1, charts: [sleeves, body], chartId: null, rows: {}, done: {}, zoom: null, ...rest,
})
const rows = (p: Project) => [P.currentRow(p, sleeves), P.currentRow(p, body)]

describe('спільний ряд', () => {
  it('веде обидві схеми разом: вперед, назад, стрибок, повтори, завершення', () => {
    let p = P.linkNew(project())
    expect(P.isLinked(p, body)).toBe(true)
    p = P.nextRow(P.nextRow(p, sleeves), body)
    expect(rows(p)).toEqual([3, 3])
    p = P.previousRow(p, sleeves)
    expect(rows(p)).toEqual([2, 2])
    p = P.setRepeats(P.goToRow(p, body, 3), body, 2)
    expect(P.repeatOf(p, sleeves)).toEqual({ current: 1, total: 2 })
    p = P.nextRow(p, sleeves)
    expect([rows(p), P.repeatOf(p, body).current]).toEqual([[1, 1], 2])
    p = P.nextRow(P.goToRow(p, body, 3), body)
    expect([p.done.s, p.done.b]).toEqual([true, true])
  })

  it('лічильник додає один раз за коло, а не за кожну схему', () => {
    const counters: P.Counter[] = [{ id: 'c', name: 'c', mode: 'each-row', target: 0, value: 0 }]
    expect(P.nextRow(P.linkNew(project({ counters })), sleeves).counters![0].value).toBe(1)
  })

  it('не змінює різні ряди, збережені раніше, доки людина не обере', () => {
    const p = P.linkNew(project({ chartId: 'b', rows: { s: 3, b: 2 } }))
    expect([P.isLinked(p, sleeves), rows(p), p.chartId]).toEqual([false, [3, 2], 'b'])
    expect(rows(P.nextRow(p, body))).toEqual([3, 3])
    expect(rows(P.previousRow(p, body))).toEqual([3, 1])
    const on = P.setLinked(p, sleeves, true)
    expect(rows(on)).toEqual([3, 3])
    expect(rows(P.previousRow(P.setLinked(on, body, false), body))).toEqual([3, 2])
  })

  it('бере ряд єдиної розпочатої схеми й не перемикає відкриту', () => {
    const p = P.linkNew(project({ chartId: 'b', rows: { s: 2 } }))
    expect([P.isLinked(p, body), rows(p), p.chartId]).toEqual([true, [2, 2], 'b'])
    expect(P.linkNew(p)).toBe(p)
  })

  it('не зв’язує схеми з іншою назвою, сторінкою, кількістю рядів або без підпису', () => {
    for (const other of [
      chart('b', 'BODY', { title: 'CHART C' }),
      chart('b', 'BODY', { page: 7 }),
      chart('b', 'BODY', { rows: sleeves.rows.slice(1) }),
      chart('b', ''),
      chart('b', 'CW PATTERN SLEEVES'),
    ])
      expect(P.siblings(project({ charts: [sleeves, other] }), sleeves)).toEqual([])
  })

  it('скорочує підписи й не зависає без схем', () => {
    expect(P.shortNames(['CW PATTERN SLEEVES', 'CW PATTERN BODY'])).toEqual(['SLEEVES', 'BODY'])
    expect(P.shortNames(['BODY', 'BODY LEFT'])).toEqual(['BODY', 'BODY LEFT'])
    expect([P.shortNames([]), P.shortNames(['A B'])]).toEqual([[], ['A B']])
  })
})

describe('мова', () => {
  afterEach(() => setLang('uk'))
  it('перемикає тексти, зокрема в позиції ряду', () => {
    const p = project({ rows: { s: 2 } })
    expect(P.positionText(p, sleeves)).toBe('ряд 2 з 3')
    setLang('en')
    expect([P.positionText(p, sleeves), t.charts(1), t.charts(2)]).toEqual(['row 2 of 3', '1 chart', '2 charts'])
    const texts = Object.values(t).flatMap((v) => (typeof v === 'function' ? (v as (...a: unknown[]) => string)(1, 2, 3, 4) : v))
    expect(texts.filter((x) => /[а-яіїєґ]/i.test(x))).toEqual([])
  })
})

const sample = 'Blumen_charts_dark_background_V01.pdf'
describe.skipIf(!existsSync(sample))('Blumen: пари схем', () => {
  it('зв’язує лише рукави й тулуб схеми B', async () => {
    const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const doc = await getDocument({ data: new Uint8Array(readFileSync(sample)) }).promise
    const charts = await findCharts(doc, OPS)
    const p = project({ charts })
    const groups = charts.map((c) => P.siblings(p, c)).filter((g) => g.length)
    expect(new Set(groups.map((g) => g[0].page))).toEqual(new Set([3, 6, 13, 16, 19, 22, 25, 28]))
    for (const g of groups) {
      expect(g[0].title).toMatch(/^CHART B/)
      expect(P.shortNames(g.map((c) => c.subtitle))).toEqual(['SLEEVES', 'BODY'])
    }
  }, 30000)
})
