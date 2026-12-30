import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { detectText, parseLabel, parseNumbers, type TextLine } from '../src/lib/detectText'
import type { Project } from '../src/lib/db'
import { findCharts, findText } from '../src/lib/extract'
import { nextRow, repeatOf, setSize } from '../src/lib/progress'
import { mergeStep, removeStep, splitStep } from '../src/lib/textEdit'
import { countSizes, pickSize, sizeNames } from '../src/lib/textSizes'

/** Кожен елемент — рядок сторінки; порожній елемент — відступ між абзацами. */
const page = (n: number, texts: string[]): TextLine[] =>
  texts.flatMap((text, i) => (text ? [{ text, page: n, x0: 72, x1: 72 + text.length * 5, y: 100 + i * 13, h: 10 }] : []))
const labels = (texts: string[]) => detectText([page(1, texts)]).sections.map((s) => s.rows.map((r) => r.label).join(', '))

describe('назви рядів', () => {
  it.each([
    ['Row 1 (RS): K to end.', [1]],
    ['▲ Row 2 (WS): P1', [2]],
    ['Rows 2, 4, 6, 8 (WS): Purl', [2, 4, 6, 8]],
    ['Rnds 3-5: Knit', [3, 4, 5]],
    ['Rnd 1 (Joining Rnd) (RS): K1', [1]],
    ['Rows 1 and 3: K', [1, 3]],
    ['Row 7 K2, P2', [7]],
    ['1st row: K', [1]],
    ['Ряди 3–4: лицьові', [3, 4]],
    ['2 ряд: виворітні', [2]],
    ['Next Row (WS): K2tog', []],
  ])('%s', (text, numbers) => expect(parseLabel(text)?.numbers).toEqual(numbers))

  it.each(['Rep Rows 1 and 2', 'Rows 1-8 below are worked', 'Row 1 is the RS', 'Rows are worked flat:', 'Work Rows 1-8', '21.5 sts and 24 rows = 10 cm'])(
    'не ряд: %s',
    (text) => expect(parseLabel(text)).toBeNull(),
  )

  it('розбирає переліки номерів', () => expect(parseNumbers('Row 1 and Row 2, 5–7')).toEqual([1, 2, 5, 6, 7]))
})

describe('розділи опису', () => {
  it('впорядковує парні ряди й збирає опис із кількох рядків тексту', () => {
    const { sections } = detectText([page(1, ['Lace', '', 'Row 1: K1, yo,', 'k2tog to end.', 'Rows 2, 4: Purl.', 'Row 3: Knit.'])])
    expect(sections).toHaveLength(1)
    expect(sections[0].title).toBe('Lace')
    expect(sections[0].rows.map((r) => r.label)).toEqual(['Row 1', 'Row 2', 'Row 3', 'Row 4'])
    expect(sections[0].rows[0].lines).toHaveLength(2)
  })

  it('заповнює «all WS rows»', () =>
    expect(labels(['Row 1: K.', 'Row 2 and all WS rows: P.', 'Row 3: K.', 'Row 5: K.'])).toEqual([
      'Row 1, Row 2, Row 3, Row 4, Row 5, Row 6',
    ]))

  it('починає новий розділ, коли нумерація починається знову', () =>
    expect(labels(['Row 1: K.', 'Row 2: P.', '', 'Row 1: P.', 'Row 2: K.', 'Next Row: K.'])).toEqual([
      'Row 1, Row 2',
      'Row 1, Row 2, Next Row',
    ]))

  it('не долучає «Next Row» до частини, що повторюється', () => {
    const { sections } = detectText([page(1, ['Work Rows 1-2 below 5 times in total.', '', 'Row 1: K.', 'Row 2: P.', 'Next Row: K.'])])
    expect(sections.map((s) => [s.rows.length, s.text?.repeats])).toEqual([[2, [5]], [1, undefined]])
  })

  it('читає кількість повторів, якщо стосується саме цих рядів', () => {
    const get = (last: string) => detectText([page(1, ['Row 1: K.', 'Row 2: P.', last])]).sections[0].text?.repeats
    expect(get('Rep Rows 1 and 2, 4 (4, 5) more times.')).toEqual([5, 5, 6])
    expect(get('Repeat Row 2, 3 more times.')).toBeUndefined()
  })
})

describe('робота з описом', () => {
  const chart = detectText([page(1, ['Row 1: K1,', 'yo, k2tog.', 'Row 2: Purl.', 'Row 3: Knit.', 'Rep Rows 1-3, 4 (5, 6) more times.'])]).sections[0]
  const project: Project = {
    id: 'p', name: 'P', pages: 1, createdAt: 1, openedAt: 1, charts: [chart], chartId: chart.id, rows: { t1: 3 }, done: {}, zoom: null,
    notes: { t1: { 3: 'ой' } }, sizes: ['1', '2', '3'],
  }
  const look = (p: Project) => [p.charts[0].rows.map((r) => `${r.n} ${r.label}`).join(', '), p.rows.t1, p.notes!.t1]

  it('бере повтори з опису для обраного розміру', () => {
    expect(repeatOf(project, chart).total).toBe(1)
    expect(repeatOf(setSize(project, 1), chart).total).toBe(6)
    expect(repeatOf(setSize(nextRow(setSize(project, 1), chart), 2), chart)).toEqual({ current: 2, total: 7 })
  })

  it('виправлення рядів зберігає місце й нотатки', () => {
    expect(look(removeStep(project, chart, 1))).toEqual(['1 Row 2, 2 Row 3', 2, { 2: 'ой' }])
    expect(look(mergeStep(project, chart, 2))).toEqual(['1 Row 1, 2 Row 3', 2, { 2: 'ой' }])
    const split = splitStep(project, chart, 1, 1)
    expect(look(split)).toEqual(['1 Row 1, 2 Row 1 (далі), 3 Row 2, 4 Row 3', 4, { 4: 'ой' }])
    expect(look(mergeStep(split, split.charts[0], 2))).toEqual(look(project))
  })
})

describe('розміри', () => {
  const seven = 'P4 (6, 8, 10)(12, 14, 16), TW.'
  it('підставляє число обраного розміру', () => {
    expect(pickSize(seven, 4, 7).map((p) => p.text).join('')).toBe('P12, TW.')
    expect(pickSize('- (212, 244) sts, ¾ (¾, 1¼)”', 2, 3).map((p) => p.text).join('')).toBe('244 sts, 1¼”')
    expect(pickSize('84 (88) 92 (96) 104 sts', 3, 5).map((p) => p.text).join('')).toBe('96 sts')
  })
  it('не чіпає переліки іншої довжини і дужки з текстом', () => {
    const text = 'K2 (selvedge), [K1, P2] 3 (4) times'
    expect(pickSize(text, 1, 7)).toEqual([{ text, chosen: false }])
  })
  it('знаходить назви розмірів', () => {
    expect(countSizes([seven, seven, seven])).toBe(7)
    expect(sizeNames(['Sizes: XS (S, M) L', ...Array(3).fill('10 (11, 12, 13)')])).toEqual(['XS', 'S', 'M', 'L'])
  })
})

// PDF захищені авторським правом і не зберігаються в git, тому тести працюють лише локально.
const open = async (file: string) => {
  const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  return { OPS, doc: await getDocument({ data: new Uint8Array(readFileSync(file)) }).promise }
}
const terrain = 'New_Terrain_Instructions_17August2026.pdf'
describe.skipIf(!existsSync(terrain))('справжній опис New Terrain', () => {
  it('знаходить усі розділи', async () => {
    const { doc, OPS } = await open(terrain)
    const { sections, sizes } = await findText(doc)
    if (process.env.SHOW)
      console.log(sizes.join(' '), '\n' + sections.map((s) => `${s.id} с.${s.page} [${s.title}] ${s.subtitle} (${s.rows.length}) ×${s.text?.repeats ?? 1}\n` + s.rows.map((r) => `    ${r.label} | ${r.lines!.map((l) => l.text).join(' / ')}`).join('\n')).join('\n'))
    expect(sizes).toHaveLength(7)
    expect(sections.map((s) => [s.page, s.rows.length, s.text?.repeats?.join() ?? ''])).toEqual([
      [6, 34, ''], [7, 9, ''], [7, 9, ''], [7, 2, '5,5,6,6,7,7,7'], [8, 6, ''], [8, 8, '3,3,3,4,4,5,5'],
      [9, 2, '5,5,6,6,7,7,7'], [9, 1, ''], [9, 2, '15,15,15,19,19,23,23'], [9, 4, ''],
      [10, 8, '6,7,8,8,9,9,10'], [10, 2, ''], [10, 2, ''], [10, 2, ''], [10, 1, ''],
    ])
    expect(await findCharts(doc, OPS)).toEqual([])
  }, 30000)
})
const blumen = 'Blumen_charts_dark_background_V01.pdf'
it.skipIf(!existsSync(blumen))('у схемах Blumen немає зайвих текстових рядів', async () => {
  expect((await findText((await open(blumen)).doc)).sections).toEqual([])
}, 30000)
