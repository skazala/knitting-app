import type { Section } from './cells'
import type { TextLine } from './detectText'
import { t } from './i18n'
import type { ManualInput } from './manualChart'

/** Фрагмент тексту сторінки. Координати в пунктах, початок у лівому верхньому куті. */
export interface Token {
  text: string
  x: number
  /** Базова лінія тексту. */
  y: number
  w: number
  h: number
}

export interface ChartRow {
  n: number
  /** Центр ряду по вертикалі. */
  y: number
  /** Групи петель зліва направо; немає, якщо сітку намальовано не окремими клітинками. */
  sections?: Section[]
  /** Для текстового опису: назва («Short Row 3») і рядки тексту. */
  label?: string
  lines?: TextLine[]
}

/** По колу; поворотними рядами (непарні справа наліво); поворотними навпаки. */
export type Reading = 'round' | 'flat' | 'flat-reversed'

export interface Chart {
  id: string
  page: number
  title: string
  subtitle: string
  size: string
  /** Ряди за зростанням номера. */
  rows: ChartRow[]
  rowHeight: number
  x0: number
  x1: number
  /** Немає значення — в'яжемо по колу. */
  reading?: Reading
  /** Дані рамки, якщо схему обведено вручну. */
  manual?: ManualInput
  /** Це текстовий опис; repeats — кількість повторів для кожного розміру (або одна для всіх). */
  text?: { repeats?: number[] }
}

interface Label {
  n: number
  x: number
  w: number
  h: number
  /** Центр цифри. */
  cx: number
  cy: number
}

/** Стовпчик номерів рядів уздовж краю схеми. */
interface Column {
  labels: Label[]
  inc: number
  /** Зміщення по y на один ряд; від'ємне, коли ряди йдуть знизу вгору. */
  perRow: number
}

const MIN_LABELS = 4
const SIZE_RE = /^(?:size|розмір|größe|størrelse|taille|talla)\s*:?\s*(\S.*)$/i

/** Ділить рядок «32 31 30» на окремі числа, якщо PDF зберіг їх разом. */
function toLabels(tokens: Token[]): Label[] {
  const out: Label[] = []
  for (const t of tokens) {
    if (!/^\s*\d{1,3}(\s+\d{1,3})*\s*$/.test(t.text)) continue
    const charW = t.w / t.text.length
    for (const m of t.text.matchAll(/\d+/g)) {
      const x = t.x + m.index * charW
      const w = m[0].length * charW
      out.push({ n: Number(m[0]), x, w, h: t.h, cx: x + w / 2, cy: t.y - t.h * 0.35 })
    }
  }
  return out
}

function growColumn(start: Label, byNumber: Map<number, Label[]>, inc: number, dir: 1 | -1): Label[] {
  const chain = [start]
  let step = 0
  for (;;) {
    const last = chain[chain.length - 1]
    let best: Label | undefined
    let bestCost = Infinity
    for (const c of byNumber.get(last.n + inc) ?? []) {
      if (Math.abs(c.h - last.h) > last.h * 0.15) continue
      const dy = (c.cy - last.cy) * dir
      if (dy < last.h * 0.6 || dy > last.h * 8) continue
      if (step && Math.abs(dy - step) > step * 0.25) continue
      const dx = Math.abs(c.cx - last.cx)
      if (dx > dy * 1.6 + last.h) continue
      const cost = dx + dy
      if (cost < bestCost) {
        best = c
        bestCost = cost
      }
    }
    if (!best) return chain
    chain.push(best)
    step = ((best.cy - start.cy) * dir) / (chain.length - 1)
  }
}

function findColumns(labels: Label[]): Column[] {
  const byNumber = new Map<number, Label[]>()
  for (const l of labels) byNumber.set(l.n, [...(byNumber.get(l.n) ?? []), l])

  const candidates: Column[] = []
  for (const start of labels) {
    for (const inc of [1, 2]) {
      for (const dir of [-1, 1] as const) {
        const chain = growColumn(start, byNumber, inc, dir)
        if (chain.length < MIN_LABELS) continue
        const last = chain[chain.length - 1]
        candidates.push({ labels: chain, inc, perRow: (last.cy - start.cy) / (last.n - start.n) })
      }
    }
  }
  candidates.sort((a, b) => b.labels.length - a.labels.length || a.inc - b.inc)

  const used = new Set<Label>()
  const columns: Column[] = []
  for (const c of candidates) {
    if (c.labels.some((l) => used.has(l))) continue
    c.labels.forEach((l) => used.add(l))
    columns.push(c)
  }
  return columns
}

const yAt = (c: Column, n: number) => c.labels[0].cy + (n - c.labels[0].n) * c.perRow

/** Чи нумерують два стовпчики ті самі ряди (лівий і правий край). */
function sameRows(a: Column, b: Column): boolean {
  const h = Math.abs(a.perRow)
  if (Math.abs(a.perRow - b.perRow) > h * 0.1) return false
  const n = b.labels[0].n
  const overlap =
    n <= a.labels[a.labels.length - 1].n + 1 && b.labels[b.labels.length - 1].n >= a.labels[0].n - 1
  return overlap && Math.abs(yAt(a, n) - yAt(b, n)) < h * 0.45
}

function pairColumns(columns: Column[]): Column[][] {
  const groups: Column[][] = []
  for (const c of [...columns].sort((a, b) => a.labels[0].cx - b.labels[0].cx)) {
    const g = groups.find((g) => sameRows(g[0], c))
    if (g) g.push(c)
    else groups.push([c])
  }
  // Кілька схем поруч: стовпчики йдуть парами «лівий, правий».
  return groups.flatMap((g) => {
    const pairs: Column[][] = []
    for (let i = 0; i < g.length; i += 2) pairs.push(g.slice(i, i + 2))
    return pairs
  })
}

/** Склеює фрагменти одного рядка тексту. */
function toLines(tokens: Token[]): Token[] {
  const lines: Token[] = []
  const sorted = tokens.filter((t) => t.text.trim()).sort((a, b) => a.y - b.y || a.x - b.x)
  for (const t of sorted) {
    const prev = lines.find((l) => {
      const gap = t.x - (l.x + l.w)
      return Math.abs(l.y - t.y) < t.h * 0.2 && Math.abs(l.h - t.h) < 1 && gap > -t.h && gap < t.h
    })
    if (prev) {
      const gap = t.x - (prev.x + prev.w)
      prev.text = prev.text.trimEnd() + (gap > t.h * 0.12 ? ' ' : '') + t.text.trim()
      prev.w = t.x + t.w - prev.x
    } else lines.push({ ...t, text: t.text.trim() })
  }
  return lines
}

export function detectCharts(tokens: Token[], page: number, pageWidth: number): Chart[] {
  const pairs = pairColumns(findColumns(toLabels(tokens)))
  const lines = toLines(tokens).filter((l) => /\p{L}/u.test(l.text))
  const sizes = lines.filter((l) => SIZE_RE.test(l.text))
  const texts = lines.filter((l) => !SIZE_RE.test(l.text))

  const charts = pairs.map((cols) => {
    const labels = cols.flatMap((c) => c.labels)
    const first = Math.min(...labels.map((l) => l.n))
    const last = Math.max(...labels.map((l) => l.n))
    const rows: ChartRow[] = []
    for (let n = first; n <= last; n++) {
      const own = labels.filter((l) => l.n === n)
      const y = own.length
        ? own.reduce((s, l) => s + l.cy, 0) / own.length
        : cols.reduce((s, c) => s + yAt(c, n), 0) / cols.length
      rows.push({ n, y })
    }

    let x0 = Math.min(...labels.map((l) => l.x))
    let x1 = Math.max(...labels.map((l) => l.x + l.w))
    if (cols.length === 1) {
      // Номери лише з одного боку: сітка тягнеться до протилежного краю сторінки.
      if ((x0 + x1) / 2 > pageWidth / 2) x0 = pageWidth * 0.03
      else x1 = pageWidth * 0.97
    }

    const rowHeight = Math.abs(cols[0].perRow)
    const top = Math.min(...rows.map((r) => r.y)) - rowHeight / 2
    const labelH = labels[0].h
    const above = texts.filter((l) => l.y < top && l.h > labelH * 1.15).sort((a, b) => b.y - a.y)
    const maxH = Math.max(0, ...above.map((l) => l.h))
    const heading = above.find((l) => l.h > maxH - 0.5)
    const near = above.find((l) => l.x < x1 && l.x + l.w > x0)
    return {
      page,
      title: heading?.text ?? '',
      subtitle: near && heading && near !== heading && near.y > heading.y ? near.text : '',
      size: sizes[0]?.text.match(SIZE_RE)?.[1] ?? '',
      rows,
      rowHeight,
      x0,
      x1,
      top,
    }
  })

  charts.sort((a, b) => (Math.abs(a.top - b.top) > a.rowHeight ? a.top - b.top : a.x0 - b.x0))
  return charts.map(({ top: _top, ...c }, i) => ({
    ...c,
    id: `p${page}-${i + 1}`,
    title: c.title || t.untitledChart(i + 1, page),
  }))
}
