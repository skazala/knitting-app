import { useEffect, useRef, useState } from 'react'
import { addProject, deleteProject, listProjects, saveProject, type Project } from '../lib/db'
import { findCharts } from '../lib/extract'
import { openPdf, OPS } from '../lib/pdf'

const plural = (n: number, one: string, few: string, many: string) => {
  const d = n % 10
  const h = n % 100
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`
}

function progressText(p: Project): string {
  const chart = p.charts.find((c) => c.id === p.chartId)
  if (!chart) return p.charts.length ? plural(p.charts.length, 'схема', 'схеми', 'схем') : 'Обведіть схему рамкою, щоб почати'
  return `${chart.title} · ряд ${p.rows[chart.id] ?? chart.rows[0].n} з ${chart.rows[chart.rows.length - 1].n}`
}

export function Library({ onOpen }: { onOpen: (p: Project) => void }) {
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const refresh = () =>
    listProjects().then(setProjects, () => {
      setProjects([])
      setError('Не вдалося відкрити сховище. У приватному режимі Safari дані не зберігаються.')
    })
  useEffect(() => void refresh(), [])

  async function add(file: File) {
    setError('')
    setBusy('Відкриваю PDF…')
    try {
      const data = await file.arrayBuffer()
      const doc = await openPdf(data)
      const charts = await findCharts(doc, OPS, (n, total) => setBusy(`Шукаю схеми: сторінка ${n} з ${total}`))
      const now = Date.now()
      const project: Project = {
        id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name.replace(/\.pdf$/i, '').replace(/_+/g, ' '),
        pages: doc.numPages,
        createdAt: now,
        openedAt: now,
        charts,
        chartId: null,
        rows: {},
        done: {},
        zoom: null,
      }
      void doc.loadingTask.destroy()
      await addProject(project, data)
      onOpen(project)
    } catch (e) {
      console.error(e)
      const name = (e as Error)?.name
      setError(
        name === 'PasswordException'
          ? 'Цей PDF захищено паролем.'
          : name === 'QuotaExceededError'
            ? 'На телефоні бракує місця для цього файлу.'
            : 'Не вдалося прочитати файл. Перевірте, що це PDF.',
      )
    } finally {
      setBusy('')
    }
  }

  return (
    <main className="library">
      <h1>Мої схеми</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {projects?.length === 0 && !busy && (
        <p className="empty">Додайте PDF зі схемою. Додаток знайде ряди за номерами й підсвітить той, який ви в’яжете. Скан або схему без номерів можна обвести рамкою.</p>
      )}
      <ul className="projects">
        {projects?.map((p) => (
          <li key={p.id}>
            <button className="open" onClick={() => onOpen(p)}>
              <strong>{p.name}</strong>
              <span>{progressText(p)}</span>
            </button>
            <button
              className="quiet"
              onClick={async () => {
                const name = prompt('Назва проєкту', p.name)?.trim()
                if (name) await saveProject({ ...p, name }).then(refresh)
              }}
            >
              Назвати
            </button>
            <button
              className="quiet"
              onClick={async () => {
                if (confirm(`Видалити «${p.name}» разом із прогресом?`)) await deleteProject(p.id).then(refresh)
              }}
            >
              Видалити
            </button>
          </li>
        ))}
      </ul>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void add(file)
        }}
      />
      <button className="primary" disabled={!!busy} onClick={() => input.current?.click()}>
        {busy || 'Додати PDF'}
      </button>
    </main>
  )
}
