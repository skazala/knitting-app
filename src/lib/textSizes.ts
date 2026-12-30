const NUM = String.raw`(?:\d+(?:[.,]\d+)?(?:\s?[¼½¾⅓⅔⅛⅜⅝⅞])?|[¼½¾⅓⅔⅛⅜⅝⅞]|[-–](?=\s*[(,)]))`
const GROUP = String.raw`\s*[([{]\s*${NUM}(?:\s*,\s*${NUM})*\s*[)\]}]`
/** «92 (108, 124)(156, 172)» або «92 (108) 124 (140) 156». */
export const SIZED = `${NUM}(?:(?:${GROUP}\\s*${NUM})+(?:${GROUP})?(?![\\d,])|(?:${GROUP})+)`

const values = (list: string) => list.match(new RegExp(NUM, 'g'))!.map((v) => v.trim())

/** Скільки розмірів в описі: найчастіша довжина переліку. */
export function countSizes(texts: string[]): number {
  const seen = new Map<number, number>()
  for (const t of texts)
    for (const m of t.matchAll(new RegExp(SIZED, 'g'))) {
      const n = values(m[0]).length
      seen.set(n, (seen.get(n) ?? 0) + 1)
    }
  const [best] = [...seen].sort((a, b) => b[1] - a[1] || b[0] - a[0])
  // Поодинокий збіг може бути випадковим, наприклад «10 (11) sts».
  return best && best[1] >= 3 ? best[0] : 0
}

/** Назви розмірів: «XS (S, M, L)», якщо вони є в тексті, інакше порядкові номери. */
export function sizeNames(texts: string[]): string[] {
  const n = countSizes(texts)
  if (!n) return []
  const name = String.raw`(?:\d?X{0,4}[SML]|\dX)`
  const list = new RegExp(String.raw`(?<![\p{L}\d])${name}(?:[\s,()[\]{}]+${name}(?![\p{L}\d]))+`, 'gu')
  for (const t of texts)
    for (const m of t.matchAll(list)) {
      const names = m[0].match(new RegExp(name, 'g'))!
      if (names.length === n && new Set(names).size === n) return names
    }
  return Array.from({ length: n }, (_, i) => String(i + 1))
}

export interface Part {
  text: string
  /** Число, підставлене для обраного розміру. */
  chosen: boolean
}

/** Залишає в переліках лише число обраного розміру. Переліки іншої довжини не чіпає. */
export function pickSize(text: string, size: number | undefined, count: number): Part[] {
  const parts: Part[] = []
  let from = 0
  if (size !== undefined && count)
    for (const m of text.matchAll(new RegExp(SIZED, 'g'))) {
      const v = values(m[0])
      if (v.length !== count) continue
      parts.push({ text: text.slice(from, m.index), chosen: false }, { text: v[size], chosen: true })
      from = m.index + m[0].length
    }
  parts.push({ text: text.slice(from), chosen: false })
  return parts.filter((p) => p.text)
}

export const hasSizes = (text: string, count: number) => pickSize(text, 0, count).some((p) => p.chosen)

/** «4 (4, 5, 5)» → [4, 4, 5, 5]; одне число → [4]. Прочерк означає, що розміру це не стосується. */
export const sizedNumbers = (list: string) => values(list).map((v) => Number(v) || 0)
