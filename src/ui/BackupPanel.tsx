import { useEffect, useRef, useState } from 'react'
import { buildBackup, readBackup } from '../lib/backup'
import { addProject, listProjects, loadFile, type Project } from '../lib/db'
import { currentRow } from '../lib/progress'

const KEY = 'lastBackup'
const date = (t: number) => new Date(t).toLocaleDateString('uk', { day: 'numeric', month: 'long', year: 'numeric' })

export function lastBackupText(): string {
  try {
    const t = Number(localStorage.getItem(KEY))
    return t ? `остання ${date(t)}` : 'ще не було'
  } catch {
    return ''
  }
}

const where = (p: Project) => {
  const c = p.charts.find((c) => c.id === p.chartId)
  return c ? `${c.title}, ряд ${currentRow(p, c)}` : 'не розпочато'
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
      setError('Не вдалося підготувати копію.')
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
      setMessage('Готово. Перевірте, що файл з’явився там, куди ви його зберегли.')
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      console.error(e)
      setError('Не вдалося зберегти копію.')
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
        const question =
          here &&
          `«${here.name}» уже є на цьому пристрої.\n\nЗараз: ${where(here)}\nУ копії від ${date(backup.createdAt)}: ${where(project)}\n\nЗамінити версією з копії?`
        if (question && !confirm(question)) continue
        await addProject(project, file)
        restored++
      }
      setMessage(`Відновлено проєктів: ${restored} з ${backup.items.length}.`)
      onRestored()
      await prepare()
    } catch (e) {
      console.error(e)
      setError((e as Error).name === 'QuotaExceededError' ? 'На пристрої бракує місця.' : (e as Error).message)
    }
  }

  return (
    <div className="backup">
      <p>
        Копія — один ZIP-файл з усіма PDF, рядами, рамками, нотатками й лічильниками. Збережіть його у «Файли», найкраще в
        iCloud Drive.
      </p>
      <button className="primary" disabled={!file} onClick={save}>
        {file
          ? `Зберегти копію (${(file.size / 1024 / 1024).toLocaleString('uk', { maximumFractionDigits: 1 })} МБ)`
          : count === 0
            ? 'Ще немає чого зберігати'
            : 'Готую копію…'}
      </button>
      <button className="step" onClick={() => input.current?.click()}>
        Відновити з копії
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
