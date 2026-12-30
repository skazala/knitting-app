import { useEffect, useRef, useState } from 'react'
import { buildBackup, readBackup } from '../lib/backup'
import { addProject, listProjects, loadFile, type Project } from '../lib/db'
import { lang, t } from '../lib/i18n'
import { positionText } from '../lib/progress'

const KEY = 'lastBackup'
const date = (time: number) =>
  new Date(time).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })

export function lastBackupText(): string {
  try {
    const time = Number(localStorage.getItem(KEY))
    return time ? t.backupLast(date(time)) : t.backupNever
  } catch {
    return ''
  }
}

const where = (p: Project) => {
  const c = p.charts.find((c) => c.id === p.chartId)
  return c ? `${c.title}, ${positionText(p, c)}` : t.notStarted
}

export function BackupPanel({ onRestored }: { onRestored: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  async function prepare() {
    setFile(null)
    const projects = await listProjects()
    const items = []
    for (const project of projects) {
      const data = await loadFile(project.id)
      if (data) items.push({ project, file: data })
    }
    setCount(items.length)
    if (!items.length) return
    const now = Date.now()
    const d = new Date(now)
    const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
    setFile(new File([buildBackup(items, now)], `ryadok-${day}.zip`, { type: 'application/zip' }))
  }
  // Готуємо файл заздалегідь: iOS відкриває «Поділитися» лише одразу після дотику.
  useEffect(() => {
    prepare().catch((e) => {
      console.error(e)
      setError(t.backupPrepareFailed)
    })
  }, [])

  async function save() {
    if (!file) return
    setError('')
    setMessage('')
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else {
        const url = URL.createObjectURL(file)
        const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 60_000)
      }
      localStorage.setItem(KEY, String(Date.now()))
      setMessage(t.backupSaved)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      console.error(e)
      setError(t.backupSaveFailed)
    }
  }

  async function restore(f: File) {
    setError('')
    setMessage('')
    try {
      const backup = readBackup(new Uint8Array(await f.arrayBuffer()))
      const existing = new Map((await listProjects()).map((p) => [p.id, p]))
      let restored = 0
      for (const { project, file } of backup.items) {
        const here = existing.get(project.id)
        const question = here && t.backupReplace(here.name, where(here), date(backup.createdAt), where(project))
        if (question && !confirm(question)) continue
        await addProject(project, file)
        restored++
      }
      setMessage(t.backupRestored(restored, backup.items.length))
      onRestored()
      await prepare()
    } catch (e) {
      console.error(e)
      setError((e as Error).name === 'QuotaExceededError' ? t.deviceFull : (e as Error).message)
    }
  }

  return (
    <div className="backup">
      <p>{t.backupAbout}</p>
      <button className="primary" disabled={!file} onClick={save}>
        {file
          ? t.backupSave((file.size / 1024 / 1024).toLocaleString(lang, { maximumFractionDigits: 1 }))
          : count === 0
            ? t.backupNothing
            : t.backupPreparing}
      </button>
      <button className="step" onClick={() => input.current?.click()}>
        {t.backupRestore}
      </button>
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void restore(f)
        }}
      />
      {message && <p role="status">{message}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
