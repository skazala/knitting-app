import { useEffect, useMemo, useRef, useState } from 'react'
import type { Box } from '../lib/cells'
import { loadFile, saveProject, type Project } from '../lib/db'
import type { Chart } from '../lib/detectCharts'
import { openPdf, type PDFDocumentProxy } from '../lib/pdf'
import { PageView } from './PageView'
import { useWakeLock } from './useWakeLock'

type Panel = 'charts' | 'rows' | null

/** Схема з невеликими полями; знизу лишаємо місце для номерів петель. */
function chartRegion(c: Chart, page: Box): Box {
  const ys = c.rows.map((r) => r.y)
  const h = c.rowHeight
  return {
    x0: Math.max(page.x0, c.x0 - h),
    x1: Math.min(page.x1, c.x1 + h),
    y0: Math.max(page.y0, Math.min(...ys) - h * 2),
    y1: Math.min(page.y1, Math.max(...ys) + h * 5),
  }
}

/** Петлі в порядку в'язання, справа наліво. */
function stitchText(chart: Chart, row: number): string {
  const s = chart.rows.find((r) => r.n === row)?.sections
  if (!s) return ''
  const n = s.map((x) => x.stitches).reverse()
  if (n.length === 3) return `${n[0]} ← рапорт ${n[1]} ← ${n[2]}`
  return `петлі: ${n.join(' ← ')}`
}

const firstRow = (c: Chart) => c.rows[0].n
const lastRow = (c: Chart) => c.rows[c.rows.length - 1].n

export function Viewer({ initial, onClose }: { initial: Project; onClose: () => void }) {
  const [project, setProject] = useState(initial)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [error, setError] = useState('')
  const [pageSize, setPageSize] = useState<{ page: number; box: Box } | null>(null)
  const [panel, setPanel] = useState<Panel>(initial.charts.length && !initial.chartId ? 'charts' : null)
  /** Номер сторінки в режимі «вся сторінка»; null — показуємо лише схему. */
  const [fullPage, setFullPage] = useState<number | null>(initial.charts.length ? null : 1)
  const [pageZoom, setPageZoom] = useState<number | null>(null)
  useWakeLock()

  const chart = project.charts.find((c) => c.id === project.chartId) ?? project.charts[0] ?? null
  const row = chart ? (project.rows[chart.id] ?? firstRow(chart)) : 0
  const page = fullPage ?? chart?.page ?? 1

  useEffect(() => {
    let alive = true
    let opened: PDFDocumentProxy | undefined
    void (async () => {
      const file = await loadFile(initial.id)
      if (!file) throw new Error('missing file')
      opened = await openPdf(file)
      if (alive) setDoc(opened)
      else void opened.loadingTask.destroy()
    })().catch((e) => {
      console.error(e)
      if (alive) setError('Не вдалося відкрити PDF. Спробуйте додати його ще раз.')
    })
    return () => {
      alive = false
      void opened?.loadingTask.destroy()
    }
  }, [initial.id])

  useEffect(() => {
    if (!doc) return
    let alive = true
    void doc.getPage(page).then((p) => {
      const v = p.getViewport({ scale: 1 })
      if (alive) setPageSize({ page, box: { x0: 0, y0: 0, x1: v.width, y1: v.height } })
    })
    return () => void (alive = false)
  }, [doc, page])

  const first = useRef(true)
  useEffect(() => {
    const p = first.current ? { ...project, openedAt: Date.now() } : project
    first.current = false
    saveProject(p).catch((e) => {
      console.error(e)
      setError('Прогрес не зберігається: сховище телефона недоступне або заповнене.')
    })
  }, [project])

  const region = useMemo(() => {
    if (!pageSize || pageSize.page !== page) return null
    return fullPage === null && chart ? chartRegion(chart, pageSize.box) : pageSize.box
  }, [pageSize, page, fullPage, chart])

  const patch = (p: Partial<Project>) => setProject((old) => ({ ...old, ...p }))
  const setRow = (n: number) => chart && patch({ chartId: chart.id, rows: { ...project.rows, [chart.id]: n } })

  function openChart(c: Chart) {
    // Завершену схему (наприклад, другий рукав) починаємо спочатку.
    const restart = project.done[c.id] && project.rows[c.id] === lastRow(c)
    patch({ chartId: c.id, rows: restart ? { ...project.rows, [c.id]: firstRow(c) } : project.rows })
    setFullPage(null)
    setPanel(null)
  }

  function next() {
    if (!chart) return
    if (row < lastRow(chart)) return setRow(row + 1)
    patch({ chartId: chart.id, rows: { ...project.rows, [chart.id]: row }, done: { ...project.done, [chart.id]: true } })
    setPanel('charts')
  }

  const shown = fullPage !== null && chart?.page !== fullPage ? null : chart

  return (
    <div className="viewer">
      <header>
        <button className="quiet" onClick={onClose}>
          ‹ Схеми
        </button>
        {chart ? (
          <button className="title" onClick={() => setPanel('charts')}>
            <strong>{chart.title}</strong>
            <span>{[chart.size && `Розмір ${chart.size}`, chart.subtitle].filter(Boolean).join(' · ') || 'Обрати схему'}</span>
          </button>
        ) : (
          <div className="title">
            <strong>{project.name}</strong>
          </div>
        )}
        {chart && (
          <button className="quiet" onClick={() => setFullPage(fullPage === null ? chart.page : null)}>
            {fullPage === null ? 'Сторінка' : 'Схема'}
          </button>
        )}
      </header>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {doc && region ? (
        <PageView
          doc={doc}
          page={page}
          region={region}
          chart={shown}
          row={row}
          whole={fullPage !== null}
          zoom={fullPage === null ? project.zoom : pageZoom}
          onZoom={fullPage === null ? (zoom) => patch({ zoom }) : setPageZoom}
        />
      ) : (
        <div className="stage loading">{!error && 'Відкриваю…'}</div>
      )}

      {fullPage !== null ? (
        <footer>
          <button className="step" disabled={fullPage <= 1} onClick={() => setFullPage(fullPage - 1)}>
            ‹
          </button>
          <div className="counter">
            <strong>
              Сторінка {fullPage} <small>з {project.pages}</small>
            </strong>
          </div>
          <button className="step" disabled={fullPage >= project.pages} onClick={() => setFullPage(fullPage + 1)}>
            ›
          </button>
        </footer>
      ) : (
        chart && (
          <footer>
            <button className="step" disabled={row <= firstRow(chart)} onClick={() => setRow(row - 1)}>
              Назад
            </button>
            <button className="counter" onClick={() => setPanel('rows')}>
              <strong>
                Ряд {row} <small>з {lastRow(chart)}</small>
              </strong>
              <span>{stitchText(chart, row)}</span>
            </button>
            <button className="primary" onClick={next}>
              {row < lastRow(chart) ? 'Наступний' : 'Готово'}
            </button>
          </footer>
        )
      )}

      {panel && (
        <div className="backdrop" onClick={() => setPanel(null)}>
          <section className="panel" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <h2>{panel === 'charts' ? 'Яку схему в’яжемо?' : 'Перейти до ряду'}</h2>
              <button className="quiet" onClick={() => setPanel(null)}>
                Закрити
              </button>
            </div>
            {panel === 'charts' ? (
              <ChartList project={project} current={chart} onPick={openChart} />
            ) : (
              <div className="rows">
                {chart?.rows.map((r) => (
                  <button
                    key={r.n}
                    aria-current={r.n === row}
                    onClick={() => {
                      setRow(r.n)
                      setPanel(null)
                    }}
                  >
                    {r.n}
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

function ChartList({ project, current, onPick }: { project: Project; current: Chart | null; onPick: (c: Chart) => void }) {
  const sizes = [...new Set(project.charts.map((c) => c.size))]
  const [size, setSize] = useState(current?.size ?? sizes[0])
  return (
    <>
      {sizes.length > 1 && (
        <div className="sizes">
          <span>Розмір</span>
          {sizes.map((s) => (
            <button key={s} aria-pressed={s === size} onClick={() => setSize(s)}>
              {s || '—'}
            </button>
          ))}
        </div>
      )}
      <ul className="charts">
        {project.charts
          .filter((c) => c.size === size)
          .map((c) => (
            <li key={c.id}>
              <button aria-current={c.id === project.chartId} onClick={() => onPick(c)}>
                <strong>{c.title}</strong>
                <span>
                  {[
                    c.subtitle,
                    project.done[c.id] ? 'завершено' : `ряд ${project.rows[c.id] ?? firstRow(c)} з ${lastRow(c)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
            </li>
          ))}
      </ul>
    </>
  )
}
