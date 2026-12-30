import { useRef, useState, type PointerEvent } from 'react'
import type { Box } from '../lib/cells'
import type { Chart, Reading } from '../lib/detectCharts'
import { isValidQuad, makeManualChart, rowSpan, strip, type Point, type Quad } from '../lib/manualChart'
import type { PDFDocumentProxy } from '../lib/pdf'
import { PageView } from './PageView'
import { ReadingSelect } from './ReadingSelect'
import { usePageBox } from './usePageBox'

const CORNERS = ['Лівий верхній кут', 'Правий верхній кут', 'Правий нижній кут', 'Лівий нижній кут']
/** Ручки винесено назовні, щоб палець не закривав сам кут. */
const OUT: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
const MAX = 500

const startQuad = (b: Box): Quad => {
  const x = (t: number) => b.x0 + (b.x1 - b.x0) * t
  const y = (t: number) => b.y0 + (b.y1 - b.y0) * t
  return [{ x: x(0.2), y: y(0.25) }, { x: x(0.8), y: y(0.25) }, { x: x(0.8), y: y(0.75) }, { x: x(0.2), y: y(0.75) }]
}

const points = (q: Point[]) => q.map((p) => `${p.x},${p.y}`).join(' ')

interface Props {
  doc: PDFDocumentProxy
  page: number
  /** Схема, яку виправляємо; null — нова. */
  chart: Chart | null
  defaultTitle: string
  onCancel: () => void
  onSave: (c: Chart) => void
}

export function FrameEditor({ doc, page, chart, defaultTitle, onCancel, onSave }: Props) {
  const old = chart?.manual
  const box = usePageBox(doc, page)
  const [moved, setMoved] = useState<Quad | null>(old?.quad ?? null)
  const [title, setTitle] = useState(old?.title ?? defaultTitle)
  const [rows, setRows] = useState(old ? String(old.rows) : '')
  const [stitches, setStitches] = useState(old?.stitches ? String(old.stitches) : '')
  const [firstRow, setFirstRow] = useState(String(old?.firstRow ?? 1))
  const [fromBottom, setFromBottom] = useState(old?.fromBottom ?? true)
  const [reading, setReading] = useState<Reading>(old?.reading ?? 'round')
  const [zoom, setZoom] = useState<number | null>(null)

  const quad = moved ?? (box && startQuad(box))
  const count = Number(rows)
  const cols = Number(stitches || 0)
  const first = Number(firstRow)
  const ready = !!quad && count >= 1 && count <= MAX && cols <= MAX && first >= 1

  function save() {
    if (!ready) return
    onSave(
      makeManualChart({
        id: old?.id ?? `m${Date.now()}`,
        page,
        title: title.trim() || defaultTitle,
        quad,
        rows: count,
        stitches: cols,
        firstRow: first,
        fromBottom,
        reading,
      }),
    )
  }

  const number = (label: string, value: string, set: (v: string) => void, placeholder = '') => (
    <label className="field">
      <span>{label}</span>
      <input
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value.replace(/\D/g, '').slice(0, 3))}
      />
    </label>
  )

  return (
    <div className="viewer">
      <header>
        <button className="quiet" onClick={onCancel}>
          Скасувати
        </button>
        <div className="title">
          <strong>Обведіть схему</strong>
          <span>Поставте кути рамки на кути сітки</span>
        </div>
        <button className="primary" disabled={!ready} onClick={save}>
          Зберегти
        </button>
      </header>
      {box && quad ? (
        <PageView doc={doc} page={page} region={box} chart={null} row={0} whole zoom={zoom} onZoom={setZoom}>
          {(scale) => (
            <Frame
              quad={quad}
              box={box}
              scale={scale}
              rows={count <= MAX ? count : 0}
              cols={cols <= MAX ? cols : 0}
              fromBottom={fromBottom}
              onChange={setMoved}
            />
          )}
        </PageView>
      ) : (
        <div className="stage loading">Відкриваю…</div>
      )}
      <div className="form">
        <label className="field wide">
          <span>Назва</span>
          <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
        </label>
        {number('Рядів', rows, setRows, 'скільки?')}
        {number('Петель', stitches, setStitches, 'можна пропустити')}
        {number('Номер першого ряду', firstRow, setFirstRow)}
        <label className="field">
          <span>Перший ряд</span>
          <select value={fromBottom ? 'bottom' : 'top'} onChange={(e) => setFromBottom(e.target.value === 'bottom')}>
            <option value="bottom">унизу</option>
            <option value="top">угорі</option>
          </select>
        </label>
        <ReadingSelect value={reading} onChange={setReading} />
      </div>
    </div>
  )
}

interface FrameProps {
  quad: Quad
  box: Box
  scale: number
  rows: number
  cols: number
  fromBottom: boolean
  onChange: (q: Quad) => void
}

function Frame({ quad, box, scale, rows, cols, fromBottom, onChange }: FrameProps) {
  const drag = useRef<{ i: number; id: number; x: number; y: number; from: Point } | null>(null)
  const [tl, tr, br, bl] = quad

  const down = (i: number) => (e: PointerEvent) => {
    if (drag.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { i, id: e.pointerId, x: e.clientX, y: e.clientY, from: quad[i] }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
    const next = [...quad] as Quad
    next[d.i] = {
      x: clamp(d.from.x + (e.clientX - d.x) / scale, box.x0, box.x1),
      y: clamp(d.from.y + (e.clientY - d.y) / scale, box.y0, box.y1),
    }
    if (isValidQuad(next)) onChange(next)
  }
  const up = (e: PointerEvent) => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }

  const lines: string[] = []
  for (let i = 1; i < rows; i++) {
    const [a, b] = strip(quad, i / rows, i / rows)
    lines.push(`M${a.x} ${a.y}L${b.x} ${b.y}`)
  }
  for (let i = 1; i < cols; i++) {
    const t = i / cols
    lines.push(
      `M${tl.x + (tr.x - tl.x) * t} ${tl.y + (tr.y - tl.y) * t}L${bl.x + (br.x - bl.x) * t} ${bl.y + (br.y - bl.y) * t}`,
    )
  }

  return (
    <>
      <svg className="highlight" viewBox={`${box.x0} ${box.y0} ${box.x1 - box.x0} ${box.y1 - box.y0}`}>
        {rows > 0 && <polygon className="first-row" points={points(strip(quad, ...rowSpan(0, rows, fromBottom)))} />}
        <path className="grid" d={lines.join('')} />
        <polygon className="frame" points={points(quad)} />
      </svg>
      {quad.map((p, i) => (
        <button
          key={i}
          className="handle"
          aria-label={CORNERS[i]}
          style={{ left: (p.x - box.x0) * scale + OUT[i][0] * 20, top: (p.y - box.y0) * scale + OUT[i][1] * 20 }}
          onPointerDown={down(i)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
      ))}
    </>
  )
}
