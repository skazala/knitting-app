import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { addSections, type Box } from './cells'
import { detectCharts, type Chart, type Token } from './detectCharts'

/** Текст сторінки в координатах «зліва згори» з урахуванням повороту сторінки. */
export async function pageTokens(page: PDFPageProxy): Promise<Token[]> {
  const [a, b, c, d, e, f] = page.getViewport({ scale: 1 }).transform as number[]
  const { items } = await page.getTextContent()
  const tokens: Token[] = []
  for (const item of items) {
    if (!('str' in item) || !item.str.trim()) continue
    const t = item.transform as number[]
    const dirX = a * t[0] + c * t[1]
    const dirY = b * t[0] + d * t[1]
    // Похилений або вертикальний текст не може бути номером ряду.
    if (dirX <= 0 || Math.abs(dirY) > dirX * 0.05) continue
    tokens.push({
      text: item.str,
      x: a * t[4] + c * t[5] + e,
      y: b * t[4] + d * t[5] + f,
      w: item.width,
      h: Math.hypot(t[2], t[3]),
    })
  }
  return tokens
}

type Matrix = number[]
const multiply = (m: Matrix, n: ArrayLike<number>): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
]

/** Габарити всіх намальованих на сторінці контурів; серед них є клітинки схеми. */
export async function pageBoxes(page: PDFPageProxy, OPS: Record<string, number>): Promise<Box[]> {
  const { fnArray, argsArray } = await page.getOperatorList()
  let m: Matrix = page.getViewport({ scale: 1 }).transform as number[]
  const stack: Matrix[] = []
  const boxes: Box[] = []
  fnArray.forEach((fn, i) => {
    const args = argsArray[i]
    if (fn === OPS.save) stack.push(m)
    else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) m = stack.pop() ?? m
    else if (fn === OPS.transform) m = multiply(m, args)
    else if (fn === OPS.paintFormXObjectBegin) {
      stack.push(m)
      if (args?.[0]) m = multiply(m, args[0])
    } else if (fn === OPS.constructPath && args?.[2]) {
      const [ax, ay, bx, by] = args[2] as ArrayLike<number> as number[]
      const p = multiply(m, [1, 0, 0, 1, ax, ay])
      const q = multiply(m, [1, 0, 0, 1, bx, by])
      boxes.push({
        x0: Math.min(p[4], q[4]),
        y0: Math.min(p[5], q[5]),
        x1: Math.max(p[4], q[4]),
        y1: Math.max(p[5], q[5]),
      })
    }
  })
  return boxes
}

export async function findCharts(
  doc: PDFDocumentProxy,
  OPS: Record<string, number>,
  onProgress?: (page: number, total: number) => void,
): Promise<Chart[]> {
  const charts: Chart[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    onProgress?.(n, doc.numPages)
    const page = await doc.getPage(n)
    const found = detectCharts(await pageTokens(page), n, page.getViewport({ scale: 1 }).width)
    if (found.length) {
      const boxes = await pageBoxes(page, OPS)
      charts.push(...found.map((c) => addSections(c, boxes)))
    }
    page.cleanup()
  }
  return charts
}
