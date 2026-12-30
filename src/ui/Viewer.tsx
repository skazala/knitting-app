import { useEffect, useMemo, useRef, useState } from 'react'
import type { Box } from '../lib/cells'
import { loadFile, saveProject, SCAN_VERSION, type Project } from '../lib/db'
import type { Chart } from '../lib/detectCharts'
import { findText } from '../lib/extract'
import { isRightToLeft } from '../lib/manualChart'
import { openPdf, type PDFDocumentProxy } from '../lib/pdf'
import {
  canGoBack,
  currentRow,
  firstRow,
  goToRow,
  lastRow,
  nextRow,
  noteOf,
  openChart,
  pageOf,
  positionText,
  previousRow,
  repeatOf,
  rowName,
  setNote,
  setRepeats,
  setSize,
} from '../lib/progress'
import { Appearance } from './Appearance'
import { CounterChip, CounterList } from './Counters'
import { FrameEditor } from './FrameEditor'
import { PageView } from './PageView'
import { Panel } from './Panel'
import { ReadingSelect } from './ReadingSelect'
import { Instruction, SizePicker, StepEditor } from './TextTools'
import { usePageBox } from './usePageBox'
import { useWakeLock } from './useWakeLock'

type PanelName = 'charts' | 'rows' | 'counters' | 'note' | 'look' | 'steps' | null

/** Схема з невеликими полями; знизу лишаємо місце для номерів петель. */
function chartRegion(c: Chart, page: Box): Box {
  const h = c.rowHeight
  if (c.text) return { ...page, x0: Math.max(page.x0, c.x0 - 14), x1: Math.min(page.x1, c.x1 + 14) }
  if (c.manual) {
    const pad = Math.max(h, 16)
    const ys = c.manual.quad.map((p) => p.y)
    return {
      x0: Math.max(page.x0, c.x0 - pad),
      x1: Math.min(page.x1, c.x1 + pad),
      y0: Math.max(page.y0, Math.min(...ys) - pad),
      y1: Math.min(page.y1, Math.max(...ys) + pad),
    }
  }
  const ys = c.rows.map((r) => r.y)
  return {
    x0: Math.max(page.x0, c.x0 - h),
    x1: Math.min(page.x1, c.x1 + h),
    y0: Math.max(page.y0, Math.min(...ys) - h * 2),
    y1: Math.min(page.y1, Math.max(...ys) + h * 5),
  }
}

/** Петлі в порядку в'язання зі стрілкою напрямку. */
function stitchText(chart: Chart, row: number): string {
  if (chart.text) return `крок ${row} з ${lastRow(chart)}`
  const s = chart.rows.find((r) => r.n === row)?.sections
  const rtl = isRightToLeft(chart, row)
  if (!s) return rtl ? '← справа наліво' : 'зліва направо →'
  const n = s.map((x) => x.stitches)
  if (rtl) n.reverse()
  const arrow = rtl ? '←' : '→'
  if (n.length === 1) return rtl ? `← петель: ${n[0]}` : `петель: ${n[0]} →`
  if (n.length === 3) return `${n[0]} ${arrow} рапорт ${n[1]} ${arrow} ${n[2]}`
  return `петлі: ${n.join(` ${arrow} `)}`
}

export function Viewer({ initial, onClose }: { initial: Project; onClose: () => void }) {
  const [project, setProject] = useState(initial)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<PanelName>(initial.charts.length && !initial.chartId ? 'charts' : null)
  /** Номер сторінки в режимі «вся сторінка»; null — показуємо лише схему. */
  const [fullPage, setFullPage] = useState<number | null>(initial.charts.length ? null : 1)
  const [pageZoom, setPageZoom] = useState<number | null>(null)
  /** Відкритий редактор рамки: сторінка та схема, яку змінюємо. */
  const [editing, setEditing] = useState<{ page: number; chart: Chart | null } | null>(null)
  useWakeLock()

  const chart = project.charts.find((c) => c.id === project.chartId) ?? project.charts[0] ?? null
  const row = chart ? currentRow(project, chart) : 0
  const repeat = chart ? repeatOf(project, chart) : { current: 1, total: 1 }
  const note = chart ? noteOf(project, chart, row) : ''
  const counters = project.counters ?? []
  const close = () => setPanel(null)
  const page = fullPage ?? (chart ? pageOf(chart, row) : 1)
  const pageBox = usePageBox(doc, page)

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

  // Проєкти, додані до появи цієї можливості, переглядаємо ще раз.
  const outdated = (project.scanned ?? 1) < SCAN_VERSION
  useEffect(() => {
    if (!doc || !outdated) return
    let alive = true
    findText(doc).then(
      ({ sections, sizes }) => {
        if (!alive) return
        setProject((old) =>
          (old.scanned ?? 1) >= SCAN_VERSION
            ? old
            : { ...old, charts: [...old.charts, ...sections], sizes, scanned: SCAN_VERSION },
        )
        if (sections.length && !initial.charts.length) {
          setFullPage(null)
          setPanel('charts')
        }
      },
      (e) => console.error(e),
    )
    return () => void (alive = false)
  }, [doc, outdated, initial.charts.length])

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
    if (!pageBox) return null
    return fullPage === null && chart ? chartRegion(chart, pageBox) : pageBox
  }, [pageBox, fullPage, chart])

  const patch = (p: Partial<Project>) => setProject((old) => ({ ...old, ...p }))

  function pickChart(c: Chart) {
    setProject((old) => openChart(old, c))
    setFullPage(null)
    setPanel(null)
  }

  function next() {
    if (!chart) return
    setProject((old) => nextRow(old, chart))
    if (row === lastRow(chart) && repeat.current >= repeat.total) setPanel('charts')
  }

  function saveChart(c: Chart) {
    const exists = project.charts.some((x) => x.id === c.id)
    const row = Math.min(lastRow(c), Math.max(firstRow(c), project.rows[c.id] ?? firstRow(c)))
    patch({
      charts: exists ? project.charts.map((x) => (x.id === c.id ? c : x)) : [...project.charts, c],
      chartId: c.id,
      rows: { ...project.rows, [c.id]: row },
    })
    setEditing(null)
    setFullPage(null)
  }

  function removeChart(c: Chart) {
    if (!confirm(`Видалити схему «${c.title}» і її прогрес?`)) return
    const charts = project.charts.filter((x) => x.id !== c.id)
    const { [c.id]: _row, ...rows } = project.rows
    const { [c.id]: _done, ...done } = project.done
    const { [c.id]: _repeat, ...repeats } = project.repeats ?? {}
    const { [c.id]: _notes, ...notes } = project.notes ?? {}
    patch({ charts, rows, done, repeats, notes, chartId: project.chartId === c.id ? null : project.chartId })
    if (!charts.length) {
      setPanel(null)
      setFullPage(c.page)
    }
  }

  function edit(page: number, chart: Chart | null) {
    setPanel(null)
    setEditing({ page, chart })
  }

  if (editing && doc) {
    const n = project.charts.filter((c) => c.manual).length + 1
    return (
      <FrameEditor
        doc={doc}
        page={editing.page}
        chart={editing.chart}
        defaultTitle={`Моя схема ${n}`}
        onCancel={() => setEditing(null)}
        onSave={saveChart}
      />
    )
  }

  const shown = fullPage !== null && (!chart || pageOf(chart, row) !== fullPage) ? null : chart
  // Текст показуємо на всю ширину, сітку — збільшеною.
  const whole = fullPage !== null || !!chart?.text

  return (
    <div className="viewer">
      <header>
        <button className="quiet" onClick={onClose}>
          ‹ Проєкти
        </button>
        {chart ? (
          <button
            className="title pick"
            aria-label={`Обрати іншу схему. Зараз: ${chart.title}`}
            onClick={() => setPanel('charts')}
          >
            <strong>{chart.title}</strong>
            <span>
              {[chart.size && `Розмір ${chart.size}`, chart.subtitle].filter(Boolean).join(' · ') || 'Обрати схему'}
            </span>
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
          whole={whole}
          zoom={whole ? pageZoom : project.zoom}
          onZoom={whole ? setPageZoom : (zoom) => patch({ zoom })}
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
          <button
            className={`frame-button ${project.charts.length ? 'quiet' : 'primary'}`}
            disabled={!doc}
            onClick={() => edit(fullPage, null)}
          >
            Обвести схему на цій сторінці
          </button>
        </footer>
      ) : (
        chart && (
          <footer>
            {chart.text && <Instruction project={project} chart={chart} row={row} onSize={() => setPanel('charts')} />}
            {note && (
              <button className="note" onClick={() => setPanel('note')}>
                {note}
              </button>
            )}
            <div className="tools">
              {counters.map((c) => (
                <CounterChip
                  key={c.id}
                  counter={c}
                  onTap={() =>
                    patch({ counters: counters.map((x) => (x.id === c.id ? { ...x, value: x.value + 1 } : x)) })
                  }
                />
              ))}
              <button className="quiet" onClick={() => setPanel('counters')}>
                Лічильники
              </button>
              {!note && (
                <button className="quiet" onClick={() => setPanel('note')}>
                  Нотатка
                </button>
              )}
              <button className="quiet" onClick={() => setPanel('look')}>
                Вигляд
              </button>
            </div>
            <button
              className="step"
              disabled={!canGoBack(project, chart)}
              onClick={() => setProject((old) => previousRow(old, chart))}
            >
              Назад
            </button>
            <button className="counter" onClick={() => setPanel('rows')}>
              <strong>
                {rowName(chart, row)} {!chart.text && <small>з {lastRow(chart)}</small>}
              </strong>
              <span>{stitchText(chart, row)}</span>
              {repeat.total > 1 && (
                <span>
                  повтор {repeat.current} з {repeat.total}
                </span>
              )}
            </button>
            <button className="primary" onClick={next}>
              {row < lastRow(chart) ? 'Наступний' : repeat.current < repeat.total ? 'Повторити' : 'Готово'}
            </button>
          </footer>
        )
      )}

      {panel === 'charts' && (
        <Panel title="Яку схему в’яжемо?" onClose={close}>
          <ChartList
            project={project}
            current={chart}
            onPick={pickChart}
            onEdit={(c) => {
              if (!c.text) return edit(c.page, c)
              setProject((old) => ({ ...old, chartId: c.id }))
              setFullPage(null)
              setPanel('steps')
            }}
            onSize={(i) => setProject((old) => setSize(old, i))}
            onRemove={removeChart}
          />
          <button
            className="quiet"
            onClick={() => {
              close()
              setFullPage(page)
            }}
          >
            Обвести ще одну схему
          </button>
        </Panel>
      )}
      {panel === 'rows' && chart && (
        <Panel title="Ряди" onClose={close}>
          <div className="row-settings">
            {!chart.text && (
              <ReadingSelect
                value={chart.reading ?? 'round'}
                onChange={(reading) =>
                  patch({
                    charts: project.charts.map((c) =>
                      c.id === chart.id ? { ...c, reading, ...(c.manual && { manual: { ...c.manual, reading } }) } : c,
                    ),
                  })
                }
              />
            )}
            <div className="field">
              <span>{chart.text ? 'Скільки разів в’язати ці ряди' : 'Повторів схеми у висоту'}</span>
              <div className="stepper">
                <button
                  aria-label="Менше повторів"
                  disabled={repeat.total <= 1}
                  onClick={() => setProject((old) => setRepeats(old, chart, repeat.total - 1))}
                >
                  −
                </button>
                <output>{repeat.total}</output>
                <button
                  aria-label="Більше повторів"
                  disabled={repeat.total >= 99}
                  onClick={() => setProject((old) => setRepeats(old, chart, repeat.total + 1))}
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <div className="rows" data-text={!!chart.text}>
            {chart.rows.map((r) => (
              <button
                key={r.n}
                aria-current={r.n === row}
                data-note={!!noteOf(project, chart, r.n)}
                onClick={() => {
                  setProject((old) => goToRow(old, chart, r.n))
                  close()
                }}
              >
                {r.label ?? r.n}
              </button>
            ))}
          </div>
        </Panel>
      )}
      {panel === 'steps' && chart?.text && (
        <Panel title={`${chart.title}: ряди`} onClose={close}>
          <StepEditor chart={chart} onChange={setProject} />
        </Panel>
      )}
      {panel === 'counters' && (
        <Panel title="Лічильники" onClose={close}>
          <CounterList counters={counters} onChange={(counters) => patch({ counters })} />
        </Panel>
      )}
      {panel === 'look' && (
        <Panel title="Вигляд" onClose={close}>
          <Appearance />
        </Panel>
      )}
      {panel === 'note' && chart && (
        <Panel title={chart.text ? `Нотатка: ${rowName(chart, row)}` : `Нотатка до ряду ${row}`} onClose={close}>
          <NoteForm
            text={note}
            onSave={(text) => {
              setProject((old) => setNote(old, chart, row, text))
              close()
            }}
          />
        </Panel>
      )}
    </div>
  )
}

function NoteForm({ text, onSave }: { text: string; onSave: (t: string) => void }) {
  const [value, setValue] = useState(text)
  return (
    <form
      className="note-form"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(value)
      }}
    >
      <textarea
        autoFocus
        rows={4}
        maxLength={500}
        aria-label="Текст нотатки"
        placeholder="напр. перейти на спиці 4 мм"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button className="primary">Зберегти</button>
      {text && (
        <button type="button" className="quiet" onClick={() => onSave('')}>
          Видалити нотатку
        </button>
      )}
    </form>
  )
}

interface ChartListProps {
  project: Project
  current: Chart | null
  onPick: (c: Chart) => void
  onEdit: (c: Chart) => void
  onRemove: (c: Chart) => void
  onSize: (i: number) => void
}

/** Схеми ділимо за розмірами; описи й обведені вручну — окремо. */
const groupOf = (c: Chart) => (c.text ? 'Текст' : c.size || 'Мої')

function ChartList({ project, current, onPick, onEdit, onRemove, onSize }: ChartListProps) {
  const sizes = [...new Set(project.charts.map(groupOf))]
  const [picked, setPicked] = useState(current ? groupOf(current) : sizes[0])
  const size = sizes.includes(picked) ? picked : sizes[0]
  return (
    <>
      {sizes.length > 1 && (
        <div className="sizes">
          <span>Розмір</span>
          {sizes.map((s) => (
            <button key={s} aria-pressed={s === size} onClick={() => setPicked(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {size === 'Текст' && !!project.sizes?.length && (
        <SizePicker sizes={project.sizes} value={project.size} onPick={onSize} />
      )}
      <ul className="charts">
        {project.charts
          .filter((c) => groupOf(c) === size)
          .map((c) => (
            <li key={c.id}>
              <button aria-current={c.id === project.chartId} onClick={() => onPick(c)}>
                <strong>{c.title}</strong>
                <span>
                  {[
                    c.subtitle,
                    c.text && `с. ${c.page}`,
                    project.done[c.id]
                      ? 'завершено'
                      : c.text && !project.rows[c.id]
                        ? `рядів: ${c.rows.length}`
                        : positionText(project, c),
                    repeatOf(project, c).total > 1 && `повторів: ${repeatOf(project, c).total}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
              {(c.manual || (c.text && c.id === project.chartId)) && (
                <div>
                  <button className="quiet" onClick={() => onEdit(c)}>
                    {c.text ? 'Виправити ряди' : 'Змінити рамку'}
                  </button>
                  <button className="quiet" onClick={() => onRemove(c)}>
                    Видалити
                  </button>
                </div>
              )}
            </li>
          ))}
      </ul>
    </>
  )
}
