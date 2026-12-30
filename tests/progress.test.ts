import { describe, expect, it } from 'vitest'
import { buildBackup, readBackup } from '../src/lib/backup'
import type { Project } from '../src/lib/db'
import { makeManualChart } from '../src/lib/manualChart'
import * as P from '../src/lib/progress'

const chart = makeManualChart({
  id: 'a', page: 1, title: 'A', rows: 3, stitches: 0, firstRow: 1, fromBottom: true, reading: 'round',
  quad: [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }, { x: 0, y: 9 }],
})
/** Проєкт у форматі першої версії, без нових полів. */
const old: Project = {
  id: 'p', name: 'Светр: A/B', pages: 1, createdAt: 1, openedAt: 1, charts: [chart], chartId: null, rows: {}, done: {}, zoom: null,
}
const counter = (mode: P.CounterMode, target = 0, value = 0): P.Counter => ({ id: mode, name: mode, mode, target, value })
const times = (n: number, p: Project, f: (p: Project, c: typeof chart) => Project) =>
  Array.from({ length: n }).reduce<Project>((q) => f(q, chart), p)
const at = (p: Project) => [P.currentRow(p, chart), P.repeatOf(p, chart).current, !!p.done.a]

describe('хід в’язання', () => {
  it('працює зі старим проєктом і завершує схему', () => {
    expect(at(times(2, old, P.nextRow))).toEqual([3, 1, false])
    expect(at(times(5, old, P.nextRow))).toEqual([3, 1, true])
  })

  it('повторює схему задану кількість разів і повертається назад', () => {
    const p = P.setRepeats(old, chart, 2)
    expect(at(times(3, p, P.nextRow))).toEqual([1, 2, false])
    expect(at(P.previousRow(times(3, p, P.nextRow), chart))).toEqual([3, 1, false])
    expect(at(times(6, p, P.nextRow))).toEqual([3, 2, true])
    expect(at(P.openChart(times(6, p, P.nextRow), chart))).toEqual([1, 1, false])
  })

  it('лічильники: «назад» точно скасовує «наступний», навіть після «Готово»', () => {
    const p = { ...old, counters: [counter('each-row', 2), counter('manual', 0, 5), counter('per-row', 8, 4)] }
    const values = (q: Project) => q.counters!.map((c) => c.value)
    expect(values(P.nextRow(p, chart))).toEqual([1, 5, 0])
    const done = times(5, p, P.nextRow)
    expect(values(done)).toEqual([3, 5, 0])
    expect(P.counterShown(done.counters![0])).toBe(1)
    const back = P.previousRow(done, chart)
    expect([at(back), values(back)]).toEqual([[2, 1, false], [1, 5, 0]])
    expect(values(P.goToRow(done, chart, 2))[0]).toBe(3)
  })

  it('зберігає й видаляє нотатки', () => {
    const p = P.setNote(old, chart, 2, '  спиці 4 мм ')
    expect([P.noteOf(p, chart, 2), P.noteOf(p, chart, 1)]).toEqual(['спиці 4 мм', ''])
    expect(P.setNote(p, chart, 2, ' ').notes).toEqual({ a: {} })
  })
})

describe('резервна копія', () => {
  const file = new TextEncoder().encode('%PDF-1').buffer as ArrayBuffer

  it('відновлює все без змін, навіть з однаковими назвами', () => {
    const items = [
      { project: P.setNote({ ...old, counters: [counter('each-row', 6, 2)] }, chart, 1, 'ого 🧶'), file },
      { project: { ...old, id: 'q' }, file: new Uint8Array([1, 2, 3]).buffer },
    ]
    const back = readBackup(buildBackup(items, 42))
    expect(back.createdAt).toBe(42)
    expect(back.items.map((i) => i.project)).toEqual(items.map((i) => i.project))
    expect(back.items.map((i) => [...new Uint8Array(i.file)])).toEqual(items.map((i) => [...new Uint8Array(i.file)]))
  })

  it('відхиляє чужі та пошкоджені файли', () => {
    expect(() => readBackup(new Uint8Array([1, 2, 3]))).toThrow('не резервна копія')
    const bytes = buildBackup([{ project: { ...old, charts: 'x' as never }, file }], 1)
    expect(() => readBackup(bytes)).toThrow('пошкоджена')
  })
})
