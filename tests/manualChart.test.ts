import { describe, expect, it } from 'vitest'
import { isRightToLeft, isValidQuad, makeManualChart, strip, type ManualInput, type Quad } from '../src/lib/manualChart'

const quad: Quad = [{ x: 100, y: 100 }, { x: 300, y: 110 }, { x: 300, y: 310 }, { x: 100, y: 300 }]
const input: ManualInput = {
  id: 'm1', page: 2, title: 'Моя', quad, rows: 20, stitches: 24, firstRow: 1, fromBottom: true, reading: 'flat',
}

describe('схема, обведена вручну', () => {
  it('ділить рамку на рівні ряди знизу вгору', () => {
    const c = makeManualChart(input)
    expect(c.rows).toHaveLength(20)
    expect(c.rowHeight).toBeCloseTo(10)
    expect(c.rows[0].y).toBeCloseTo(300)
    expect(c.rows[19].y).toBeCloseTo(110)
    expect(c.rows[0].sections?.[0].stitches).toBe(24)
  })

  it('нумерує згори вниз і з довільного ряду', () => {
    const c = makeManualChart({ ...input, fromBottom: false, firstRow: 21, stitches: 0 })
    expect([c.rows[0].n, c.rows[19].n]).toEqual([21, 40])
    expect(c.rows[0].y).toBeLessThan(c.rows[19].y)
    expect(c.rows[0].sections).toBeUndefined()
  })

  it('смуга повторює нахил скану', () => {
    const [a, b, c, d] = strip(quad, 0.5, 0.6)
    expect([a.y, b.y, c.y, d.y].map(Math.round)).toEqual([200, 210, 230, 220])
  })

  it('визначає напрямок ряду', () => {
    const c = makeManualChart(input)
    expect([1, 2].map((n) => isRightToLeft(c, n))).toEqual([true, false])
    expect([1, 2].map((n) => isRightToLeft({ ...c, reading: 'flat-reversed' }, n))).toEqual([false, true])
    expect([1, 2].map((n) => isRightToLeft({ ...c, reading: undefined }, n))).toEqual([true, true])
  })

  it('відхиляє вивернуту рамку', () => {
    expect(isValidQuad(quad)).toBe(true)
    expect(isValidQuad([quad[1], quad[0], quad[2], quad[3]])).toBe(false)
  })
})
