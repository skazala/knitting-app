import { useEffect, useRef, useState } from 'react'
import { addProject, deleteProject, listProjects, saveProject, SCAN_VERSION, type Project } from '../lib/db'
import { findCharts, findText } from '../lib/extract'
import { lang, setLang, t, type Lang } from '../lib/i18n'
import { openPdf, OPS } from '../lib/pdf'
import { positionText, repeatOf } from '../lib/progress'
import { Appearance } from './Appearance'
import { BackupPanel, lastBackupText } from './BackupPanel'
import { Panel } from './Panel'

const LANGS: [Lang, string, string][] = [
  ['uk', 'Укр', 'Українська'],
  ['en', 'Eng', 'English'],
]

function progressText(p: Project): string {
  const chart = p.charts.find((c) => c.id === p.chartId)
  if (!chart) return p.charts.length ? t.charts(p.charts.length) : t.drawFrameFirst
  const { current, total } = repeatOf(p, chart)
  const repeat = total > 1 ? ` · ${t.repeatOf(current, total)}` : ''
  return `${chart.title} · ${positionText(p, chart)}${repeat}`
}

export function Library({ onOpen }: { onOpen: (p: Project) => void }) {
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<'backup' | 'look' | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const refresh = () =>
    listProjects().then(setProjects, () => {
      setProjects([])
      setError(t.noStorage)
    })
  useEffect(() => void refresh(), [])

  async function add(file: File) {
    setError('')
    setBusy(t.openingPdf)
    try {
      const data = await file.arrayBuffer()
      const doc = await openPdf(data)
      const charts = await findCharts(doc, OPS, (n, total) => setBusy(t.scanning(n, total)))
      const text = await findText(doc)
      const now = Date.now()
      const project: Project = {
        id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name.replace(/\.pdf$/i, '').replace(/_+/g, ' '),
        pages: doc.numPages,
        createdAt: now,
        openedAt: now,
        charts: [...charts, ...text.sections],
        sizes: text.sizes,
        scanned: SCAN_VERSION,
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
      setError(name === 'PasswordException' ? t.password : name === 'QuotaExceededError' ? t.noSpace : t.badPdf)
    } finally {
      setBusy('')
    }
  }

  return (
    <main className="library">
      <div className="library-head">
        <h1>{t.projects}</h1>
        <div className="segmented" role="group" aria-label="Мова / Language">
          {LANGS.map(([code, short, name]) => (
            <button key={code} lang={code} aria-label={name} aria-pressed={code === lang} onClick={() => setLang(code)}>
              {short}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {projects?.length === 0 && !busy && <p className="empty">{t.empty}</p>}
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
                const name = prompt(t.projectName, p.name)?.trim()
                if (name) await saveProject({ ...p, name }).then(refresh)
              }}
            >
              {t.rename}
            </button>
            <button
              className="quiet"
              onClick={async () => {
                if (confirm(t.confirmProject(p.name))) await deleteProject(p.id).then(refresh)
              }}
            >
              {t.remove}
            </button>
          </li>
        ))}
      </ul>
      <div className="links">
        <button className="quiet" onClick={() => setPanel('backup')}>
          {t.backup}
          <span>{lastBackupText()}</span>
        </button>
        <button className="quiet" onClick={() => setPanel('look')}>
          {t.look}
        </button>
      </div>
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
        {busy || t.addPdf}
      </button>
      {panel && (
        <Panel title={panel === 'backup' ? t.backup : t.look} onClose={() => setPanel(null)}>
          {panel === 'backup' ? <BackupPanel onRestored={refresh} /> : <Appearance />}
        </Panel>
      )}
    </main>
  )
}
