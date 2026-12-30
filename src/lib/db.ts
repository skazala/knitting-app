import { openDB, type DBSchema } from 'idb'
import type { Chart } from './detectCharts'
import type { Counter, Repeat } from './progress'

export interface Project {
  id: string
  name: string
  pages: number
  createdAt: number
  openedAt: number
  charts: Chart[]
  chartId: string | null
  /** Поточний ряд кожної схеми. */
  rows: Record<string, number>
  done: Record<string, boolean>
  /** Пікселів на пункт PDF; null — підібрати автоматично. */
  zoom: number | null
  // Поля нижче з'явилися пізніше, тож у старих проєктах їх може не бути.
  repeats?: Record<string, Repeat>
  /** Нотатки: схема → ряд → текст. */
  notes?: Record<string, Record<number, string>>
  counters?: Counter[]
  /** Назви розмірів у текстовому описі та номер обраного (від 0). */
  sizes?: string[]
  size?: number
  /** Спільний ряд: перша схема розділу → чи зв'язано. */
  links?: Record<string, boolean>
  /** Версія пошуку, якою вже переглянуто PDF. */
  scanned?: number
}

/** 2 — додано пошук текстових описів. */
export const SCAN_VERSION = 2

interface Schema extends DBSchema {
  projects: { key: string; value: Project }
  files: { key: string; value: ArrayBuffer }
}

const db = openDB<Schema>('knitting', 1, {
  upgrade(d) {
    d.createObjectStore('projects')
    d.createObjectStore('files')
  },
})

export async function listProjects(): Promise<Project[]> {
  return (await (await db).getAll('projects')).sort((a, b) => b.openedAt - a.openedAt)
}

export async function addProject(p: Project, file: ArrayBuffer): Promise<void> {
  const tx = (await db).transaction(['projects', 'files'], 'readwrite')
  await Promise.all([tx.objectStore('projects').put(p, p.id), tx.objectStore('files').put(file, p.id), tx.done])
  // Просимо систему не чистити дані додатка.
  void navigator.storage?.persist?.()
}

export const saveProject = async (p: Project) => void (await (await db).put('projects', p, p.id))
export const loadFile = async (id: string) => (await db).get('files', id)

export async function deleteProject(id: string): Promise<void> {
  const tx = (await db).transaction(['projects', 'files'], 'readwrite')
  await Promise.all([tx.objectStore('projects').delete(id), tx.objectStore('files').delete(id), tx.done])
}
