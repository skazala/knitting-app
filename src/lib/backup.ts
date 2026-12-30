import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import type { Project } from './db'

const FORMAT = 'knitting-app-backup'
const VERSION = 1

export interface BackupItem {
  project: Project
  file: ArrayBuffer
}

export interface Backup {
  createdAt: number
  items: BackupItem[]
}

/** Копія — звичайний ZIP: PDF можна дістати й без додатка. */
export function buildBackup(items: BackupItem[], createdAt: number): Uint8Array<ArrayBuffer> {
  const zip: Zippable = {}
  const projects = items.map(({ project, file }) => {
    const base = project.name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim() || 'Схема'
    let path = `pdf/${base}.pdf`
    for (let i = 2; path in zip; i++) path = `pdf/${base} (${i}).pdf`
    // PDF уже стиснутий, тож лише складаємо його в архів.
    zip[path] = [new Uint8Array(file), { level: 0 }]
    return { path, project }
  })
  zip['backup.json'] = strToU8(JSON.stringify({ format: FORMAT, version: VERSION, createdAt, projects }))
  return zipSync(zip) as Uint8Array<ArrayBuffer>
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function isProject(v: unknown): v is Project {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.pages === 'number' &&
    typeof v.openedAt === 'number' &&
    isObject(v.rows) &&
    isObject(v.done) &&
    Array.isArray(v.charts) &&
    v.charts.every((c) => isObject(c) && typeof c.id === 'string' && Array.isArray(c.rows) && c.rows.length > 0)
  )
}

/** Кидає помилку зі зрозумілим текстом, якщо файл не є цілою копією. */
export function readBackup(data: Uint8Array): Backup {
  let files: Record<string, Uint8Array>
  let json: unknown
  try {
    files = unzipSync(data)
    json = JSON.parse(strFromU8(files['backup.json']))
  } catch {
    throw new Error('Це не резервна копія додатка або файл пошкоджено.')
  }
  if (!isObject(json) || json.format !== FORMAT || !Array.isArray(json.projects))
    throw new Error('Це не резервна копія додатка.')
  if (Number(json.version) > VERSION) throw new Error('Копію зроблено в новішій версії. Спершу оновіть додаток.')
  const items = json.projects.map((entry: unknown): BackupItem => {
    const file = isObject(entry) && typeof entry.path === 'string' ? files[entry.path] : undefined
    if (!file || !isObject(entry) || !isProject(entry.project)) throw new Error('Резервна копія пошкоджена.')
    return { project: entry.project, file: file.slice().buffer as ArrayBuffer }
  })
  return { createdAt: Number(json.createdAt), items }
}
