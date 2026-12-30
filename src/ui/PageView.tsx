import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Box } from '../lib/cells'
import type { Chart } from '../lib/detectCharts'
import { t } from '../lib/i18n'
import { isRightToLeft, rowSpan, strip, type Point } from '../lib/manualChart'
import type { PDFDocumentProxy } from '../lib/pdf'

/** iOS не малює надто великі полотна. */
const MAX_PIXELS = 12_000_000
const MIN_ROW_PX = 15

interface Props {
  doc: PDFDocumentProxy
  page: number
  /** Видима частина сторінки в пунктах. */
  region: Box
  chart: Chart | null
  row: number
  /** Показати сторінку цілком, а не наблизити до схеми. */
  whole: boolean
  zoom: number | null
  onZoom: (z: number | null) => void
  /** Додатковий шар над сторінкою. */
  children?: (scale: number) => ReactNode
}

export function PageView({ doc, page, region, chart, row, whole, zoom, onZoom, children }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const width = region.x1 - region.x0
  const height = region.y1 - region.y0

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const o = new ResizeObserver(measure)
    o.observe(el)
    return () => o.disconnect()
  }, [])

  const fit = size.w / width
  const auto = chart && !whole ? Math.max(fit, MIN_ROW_PX / chart.rowHeight) : fit
  const max = Math.max(8, fit)
  const scale = size.w ? Math.min(max, Math.max(fit, zoom ?? auto)) : 0

  // Після зміни масштабу точка під пальцями (або центр) лишається на місці.
  const anchor = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const zoomTo = (next: number, px = size.w / 2, py = size.h / 2) => {
    const el = box.current!
    anchor.current = { x: (el.scrollLeft + px) / scale, y: (el.scrollTop + py) / scale, px, py }
    onZoom(Math.min(max, Math.max(fit, next)))
  }
  useLayoutEffect(() => {
    const a = anchor.current
    if (!a) return
    anchor.current = null
    box.current!.scrollTo(a.x * scale - a.px, a.y * scale - a.py)
  }, [scale])

  const pinch = useRef({ scale, zoomTo })
  pinch.current = { scale, zoomTo }
  useEffect(() => {
    const el = box.current!
    let from: { d: number; scale: number } | null = null
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const start = (e: TouchEvent) => {
      from = e.touches.length === 2 ? { d: dist(e.touches), scale: pinch.current.scale } : null
    }
    const move = (e: TouchEvent) => {
      if (!from || e.touches.length !== 2) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const x = (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left
      const y = (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top
      pinch.current.zoomTo((from.scale * dist(e.touches)) / from.d, x, y)
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', start, { passive: true })
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', start)
    }
  }, [])

  // Малюємо чітко лише тоді, коли масштаб перестав змінюватися.
  const drawn = useRef('')
  useEffect(() => {
    if (!scale) return
    let cancelled = false
    let stop = () => {}
    const target = `${page}:${region.x0}:${region.y0}:${region.x1}:${region.y1}`
    const timer = setTimeout(
      async () => {
        const p = await doc.getPage(page)
        if (cancelled) return
        const dpr = Math.min(window.devicePixelRatio || 1, 3)
        const s = Math.min(scale * dpr, Math.sqrt(MAX_PIXELS / (width * height)))
        // Малюємо осторонь, щоб екран не блимав порожнім полотном.
        const buffer = document.createElement('canvas')
        buffer.width = Math.round(width * s)
        buffer.height = Math.round(height * s)
        const viewport = p.getViewport({ scale: s, offsetX: -region.x0 * s, offsetY: -region.y0 * s })
        const task = p.render({ canvas: buffer, viewport })
        stop = () => task.cancel()
        try {
          await task.promise
        } catch (e) {
          if ((e as Error).name === 'RenderingCancelledException') return
          throw e
        }
        const c = canvas.current
        if (cancelled || !c) return
        c.width = buffer.width
        c.height = buffer.height
        c.getContext('2d')!.drawImage(buffer, 0, 0)
        // Одразу звільняємо пам'ять: Safari інакше тримає її довго.
        buffer.width = buffer.height = 0
        drawn.current = target
      },
      drawn.current === target ? 200 : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
      stop()
    }
  }, [doc, page, region, scale, width, height])

  // Нова схема відкривається з правого краю: по колу ряд читають справа наліво.
  const placed = useRef('')
  const current = chart?.rows.find((r) => r.n === row)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !scale || !size.h) return
    const key = `${page}:${whole ? 'page' : chart?.id}`
    const isNew = placed.current !== key
    placed.current = key
    const top = current ? (current.y - region.y0) * scale - size.h / 2 : isNew ? 0 : el.scrollTop
    const left = isNew ? (whole ? 0 : el.scrollWidth) : el.scrollLeft
    el.scrollTo({ top, left, behavior: isNew ? 'auto' : 'smooth' })
    // Масштабування саме тримає позицію, тож scale тут навмисно не відстежуємо.
  }, [page, whole, chart?.id, row, size.w, size.h, scale > 0])

  return (
    <div className="stage">
      <div className="scroll" ref={box}>
        <div className="sheet-page" style={{ width: width * scale, height: height * scale }}>
          <canvas ref={canvas} />
          {chart && current && <Highlight chart={chart} row={row} region={region} page={page} />}
          {scale > 0 && children?.(scale)}
        </div>
      </div>
      <div className="zoom">
        <button aria-label={t.zoomIn} onClick={() => zoomTo(scale * 1.3)}>
          +
        </button>
        <button aria-label={t.zoomOut} onClick={() => zoomTo(scale / 1.3)}>
          −
        </button>
      </div>
    </div>
  )
}

const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: Math.max(y0, y1) },
  { x: x0, y: Math.max(y0, y1) },
]

function shapes(chart: Chart, row: number, page: number): { dims: Point[][]; bands: Point[][] } {
  const m = chart.manual
  if (m) {
    const [t0, t1] = rowSpan(row - m.firstRow, m.rows, m.fromBottom)
    return { dims: [strip(m.quad, 0, t0), strip(m.quad, t1, 1)], bands: [strip(m.quad, t0, t1)] }
  }
  const h = chart.rowHeight
  const r = chart.rows.find((r) => r.n === row)!
  if (r.lines) {
    // Решту тексту не приглушуємо: там бувають потрібні пояснення.
    const own = r.lines.filter((l) => l.page === page)
    if (!own.length) return { dims: [], bands: [] }
    const x0 = Math.min(...own.map((l) => l.x0)) - 3
    const x1 = Math.max(...own.map((l) => l.x1)) + 3
    const y0 = Math.min(...own.map((l) => l.y - l.h * 0.95))
    const y1 = Math.max(...own.map((l) => l.y + l.h * 0.35))
    return { dims: [], bands: [rect(x0, y0, x1, y1)] }
  }
  const ys = chart.rows.map((r) => r.y)
  const x0 = chart.x0 - 2
  const x1 = chart.x1 + 2
  const y = r.y - h / 2
  return {
    dims: [rect(x0, Math.min(...ys) - h / 2, x1, y), rect(x0, y + h, x1, Math.max(...ys) + h / 2)],
    // Кожну групу петель обводимо окремо: роздільник рапорту лишається поза підсвіткою.
    bands: (r.sections ?? [chart]).map((b) => rect(b.x0, y, b.x1, y + h)),
  }
}

/** Трикутник з того боку, звідки починають ряд; для схем із номерами — за номером ряду. */
function startArrow(chart: Chart, row: number, bands: Point[][]): Point[] {
  const rtl = isRightToLeft(chart, row)
  const start = rtl ? bands[bands.length - 1] : bands[0]
  const [a, b] = rtl ? [start[1], start[2]] : [start[0], start[3]]
  const s = Math.min(chart.rowHeight, 14) * (rtl ? 1 : -1)
  const labelled = !chart.manual && chart.rows.find((r) => r.n === row)?.sections
  const x = (a.x + b.x) / 2 + s * (labelled ? 1.5 : 0.3)
  const y = (a.y + b.y) / 2
  return [
    { x, y },
    { x: x + s * 0.8, y: y - s * 0.45 },
    { x: x + s * 0.8, y: y + s * 0.45 },
  ]
}

function Highlight({ chart, row, region, page }: { chart: Chart; row: number; region: Box; page: number }) {
  const { dims, bands } = shapes(chart, row, page)
  const points = (q: Point[]) => q.map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <svg className="highlight" viewBox={`${region.x0} ${region.y0} ${region.x1 - region.x0} ${region.y1 - region.y0}`}>
      {dims.map((q, i) => (
        <polygon key={i} className="dim" points={points(q)} />
      ))}
      {bands.map((q, i) => (
        <polygon key={i} className="band" points={points(q)} />
      ))}
      {!chart.text && <polygon className="arrow" points={points(startArrow(chart, row, bands))} />}
    </svg>
  )
}
