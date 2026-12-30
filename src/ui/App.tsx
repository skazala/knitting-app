import { useState, useSyncExternalStore } from 'react'
import type { Project } from '../lib/db'
import { getLang, onLang } from '../lib/i18n'
import { Library } from './Library'
import { Viewer } from './Viewer'

export function App() {
  // Зміна мови перемальовує весь додаток, не скидаючи його стан.
  useSyncExternalStore(onLang, getLang)
  const [project, setProject] = useState<Project | null>(null)
  return project ? (
    <Viewer key={project.id} initial={project} onClose={() => setProject(null)} />
  ) : (
    <Library onOpen={setProject} />
  )
}
