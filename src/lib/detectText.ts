import type { Chart, ChartRow } from './detectCharts'
import { t } from './i18n'
import { SIZED, sizedNumbers, sizeNames } from './textSizes'

/** Рядок тексту на сторінці; координати в пунктах від лівого верхнього кута. */
export interface TextLine {
  text: string
  page: number
  x0: number
  x1: number
  /** Базова лінія. */
  y: number
  h: number
}

export interface TextScan {
  sections: Chart[]
  /** Назви розмірів; порожньо, якщо опис для одного розміру. */
  sizes: string[]
}

interface Label {
  /** Тип ряду разом з уточненням: «short row», «rnd». */
  kind: string
  name: string
  /** Порожньо для «Next Row». */
  numbers: number[]
  /** «Row 2 and all even rows»: решта рядів тієї ж парності. */
  parity?: 0 | 1
  /** Без двокрапки: може бути просто продовженням речення. */
  weak: boolean
}

const WORD = String.raw`(?:rows?|rnds?|rounds?|ряди|рядок|ряд|р\.)`
const PREFIX = String.raw`(?:(?:short|next|last|final|first|set-?up|foundation|joining|decrease|dec|increase|inc|наступний|останній)\s+)*`
const RANGE = String.raw`\d{1,3}(?:\s*(?:,|&|and|та|і|й|to|through|-|–|—)\s*(?:and\s+)?\d{1,3})*`
const START = String.raw`^[^\p{L}\p{N}([]{0,4}`
const WORD_FIRST = new RegExp(String.raw`${START}(${PREFIX})(${WORD})(?!\p{L})\s*(${RANGE})?`, 'iu')
const NUMBER_FIRST = new RegExp(String.raw`${START}(${RANGE})(?:-?(?:st|nd|rd|th|й|ий|ій))?\s+()(${WORD})(?!\p{L})`, 'iu')
const PARITY = new RegExp(String.raw`${START}(?:all|every)\s+(?:other\s+)?(ws|rs|even|odd)\S*\s+(${WORD})[^:]{0,40}:`, 'iu')
const MAX_NUMBERS = 300

/** «2, 4, 6», «1-3», «1 and 2», «Row 1 and Row 2» → номери. */
export function parseNumbers(s: string): number[] {
  const out: number[] = []
  for (const m of s.matchAll(/(\d{1,3})(?:\s*(?:-|–|—|to|through)\s*(\d{1,3}))?/g)) {
    const a = Number(m[1])
    const b = m[2] ? Number(m[2]) : a
    for (let n = a; n <= b && out.length < MAX_NUMBERS; n++) out.push(n)
  }
  return [...new Set(out)]
}

const singular = (w: string) => w.replace(/^(row|rnd|round)s$/i, '$1').replace(/^ряди$/i, 'ряд')
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function parseLabel(text: string): Label | null {
  const even = text.match(PARITY)
  if (even) {
    const word = singular(even[2])
    const parity = /ws|even/i.test(even[1]) ? 0 : 1
    return { kind: word.toLowerCase(), name: capital(word), numbers: [], parity, weak: false }
  }
  let m = text.match(WORD_FIRST)
  let [prefix, word, range] = m ? [m[1], m[2], m[3]] : ['', '', '']
  if (!m) {
    m = text.match(NUMBER_FIRST)
    if (!m) return null
    ;[range, prefix, word] = [m[1], m[2], m[3]]
  }
  if (!range && !prefix) return null
  let rest = text.slice(m[0].length)
  const name = capital(`${prefix.trim().toLowerCase()} ${singular(word)}`.trim())
  const label = { kind: name.toLowerCase(), name, numbers: range ? parseNumbers(range) : [] }
  const all = range && rest.match(/^\s*(?:and|&)\s+(?:all|every|each)[^:]{0,50}:/i)
  if (all) return { ...label, parity: (label.numbers[0] % 2) as 0 | 1, weak: false }
  rest = rest.replace(/^(?:\s*\([^)]{0,40}\))+/, '')
  if (/^\s*:/.test(rest)) return { ...label, weak: false }
  if (!range) return null
  // «Row 1 K2, P2», «Row 1. K2», «Row 1 – K2», але не «Rows 1-8 below» чи «Row 1 is…».
  return /^\s*[.–—-]?\s*[\p{Lu}[(*]/u.test(rest) ? { ...label, weak: true } : null
}

/** Колонтитули: той самий текст (без номера сторінки) на багатьох сторінках. */
function dropRunningLines(pages: TextLine[][]): TextLine[][] {
  const key = (l: TextLine) => `${l.text.replace(/\d+/g, '#')}@${Math.round(l.y / 4)}`
  const seen = new Map<string, number>()
  for (const p of pages) for (const k of new Set(p.map(key))) seen.set(k, (seen.get(k) ?? 0) + 1)
  return pages.map((p) => p.filter((l) => seen.get(key(l))! < 3))
}

/** Звичайна відстань між рядками абзацу. */
function leading(lines: TextLine[]): number {
  const gaps: number[] = []
  for (let i = 1; i < lines.length; i++) {
    const d = lines[i].y - lines[i - 1].y
    if (d > lines[i].h * 0.8 && d < lines[i].h * 2.5) gaps.push(d)
  }
  gaps.sort((a, b) => a - b)
  return gaps[Math.floor(gaps.length * 0.4)] ?? (lines[0]?.h ?? 10) * 1.3
}

const NEW_SENTENCE =
  /^(?:rep|repeat|work|cont|continue|then|break|place|bo|bind|co|cast|from|note|body|armhole|sleeve|these|when|change|повтор|продовж)(?!\p{L})/iu
const SIZE_HEADING = /^(?:all |other )?sizes?(?!\p{L})[^.]{0,40}:?$/iu
const CAPTION = /^(?:chart|fig|figure|photo|page|www|http)/i

export function detectText(input: TextLine[][]): TextScan {
  const pages = dropRunningLines(input)
  const sizes = sizeNames(pages.flat().map((l) => l.text))
  const more = new RegExp(String.raw`^rep(?:eat)?\.?(?!\p{L})(.*?)[\s,]+(${SIZED}|\d+)\s+(?:more\s+)times`, 'iu')
  const total = new RegExp(String.raw`^(?:work|rep(?:eat)?)\s+(.*?)[\s,]+(${SIZED}|\d+)\s+times`, 'iu')

  interface Draft {
    kind: string
    title: string
    steps: { key: number; label: string; lines: TextLine[]; number?: number }[]
    fills: { parity: 0 | 1; name: string; lines: TextLine[] }[]
    repeats?: number[]
    fixed: boolean
  }
  const drafts: Draft[] = []
  let cur: Draft | null = null
  let heading = ''
  let qualifier = ''
  /** Між попереднім рядом і цим місцем був інший текст. */
  let broken = true
  let pending: { numbers: number[]; repeats: number[] } | null = null
  const numbersOf = (d: Draft) => d.steps.flatMap((s) => s.number ?? [])

  for (const lines of pages) {
    const gap = leading(lines) * 1.35
    const follows = (i: number) => {
      const [a, b] = [lines[i - 1], lines[i]]
      return !!a && !!b && b.y - a.y > 0 && b.y - a.y <= gap && b.x0 < a.x1 && b.x1 > a.x0
    }
    const labelAt = (i: number) => {
      const label = lines[i] ? parseLabel(lines[i].text) : null
      if (label?.weak && follows(i) && !/[.:;!)★]\s*$/.test(lines[i - 1].text)) return null
      return label
    }

    for (let i = 0; i < lines.length; i++) {
      const label = labelAt(i)
      if (!label) {
        const text = lines[i].text
        const isolated = !follows(i) && (!follows(i + 1) || !!labelAt(i + 1))
        if (isolated && SIZE_HEADING.test(text)) qualifier = /^all/i.test(text) ? '' : text.replace(/:$/, '')
        else if (isolated && text.length <= 60 && /^\d*x?\d*\s*\p{Lu}/u.test(text) && !/[.,;:]$/.test(text)) {
          if (!CAPTION.test(text)) [heading, qualifier] = [text, '']
        } else {
          // Речення може перейти на наступний рядок.
          const sentence = follows(i + 1) && !labelAt(i + 1) ? `${text} ${lines[i + 1].text}` : text
          const again: RegExpMatchArray | null = sentence.match(more)
          const times: RegExpMatchArray | null = again ? null : sentence.match(total)
          if (again && cur) {
            const own = numbersOf(cur)
            const listed = parseNumbers(again[1])
            if (own.length && own.every((n) => listed.includes(n)) && listed.length === own.length)
              cur.repeats = sizedNumbers(again[2]).map((n) => n + 1)
          } else if (times) pending = { numbers: parseNumbers(times[1]), repeats: sizedNumbers(times[2]) }
        }
        broken = true
        continue
      }

      const own = [lines[i]]
      while (follows(i + 1) && !labelAt(i + 1)) {
        if (/[.!★❋▲△]\s*$/.test(lines[i].text) && NEW_SENTENCE.test(lines[i + 1].text)) break
        own.push(lines[++i])
      }

      const seen: number[] = cur ? numbersOf(cur) : []
      const numbered = label.numbers.length > 0 || label.parity !== undefined
      const fresh: boolean =
        !cur ||
        (numbered
          ? cur.kind !== label.kind || !seen.length || label.numbers.some((n) => seen.includes(n))
          : broken || cur.fixed)
      if (fresh || !cur) {
        cur = {
          kind: numbered ? label.kind : '',
          title: [heading, qualifier].filter(Boolean).join(' · '),
          steps: [],
          fills: [],
          fixed: false,
        }
        drafts.push(cur)
        if (pending && label.numbers.length) {
          cur.repeats = pending.repeats
          cur.fixed = true
        }
        pending = null
      }
      broken = false
      const last = Math.max(0, ...cur.steps.map((s) => s.key))
      if (label.parity !== undefined) cur.fills.push({ parity: label.parity, name: label.name, lines: own })
      if (numbered)
        for (const n of label.numbers) cur.steps.push({ key: n, number: n, label: `${label.name} ${n}`, lines: own })
      else cur.steps.push({ key: last + 0.001, label: label.name, lines: own })
    }
  }

  const sections = drafts
    .map((d) => {
      for (const f of d.fills) {
        const seen = numbersOf(d)
        for (let n = 1; n <= Math.max(...seen, 0) + 1; n++)
          if (n % 2 === f.parity && !seen.includes(n)) d.steps.push({ key: n, number: n, label: `${f.name} ${n}`, lines: f.lines })
      }
      d.steps.sort((a, b) => a.key - b.key)
      return d
    })
    .filter((d) => d.steps.length)
    .map((d, i) => {
      const rows: ChartRow[] = d.steps.map((s, k) => ({ n: k + 1, y: s.lines[0].y, label: s.label, lines: s.lines }))
      const first = rows[0].lines![0]
      const around = pages.flat().filter((l) => rows.some((r) => r.lines![0].page === l.page))
      return {
        id: `t${i + 1}`,
        page: first.page,
        title: d.title || t.untitledText(first.page),
        subtitle: rangeText(rows),
        size: '',
        rows,
        rowHeight: first.h * 1.3,
        x0: Math.min(...around.map((l) => l.x0)),
        x1: Math.max(...around.map((l) => l.x1)),
        text: { repeats: d.repeats },
      } satisfies Chart
    })
  return { sections, sizes: sections.length ? sizes : [] }
}

export function rangeText(rows: ChartRow[]): string {
  const [a, b] = [rows[0].label, rows[rows.length - 1].label]
  return a === b ? a! : `${a} – ${b}`
}
