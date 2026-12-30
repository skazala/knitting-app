import { useState } from 'react'
import type { Project } from '../lib/db'
import { Library } from './Library'
import { Viewer } from './Viewer'

export function App() {
  const [project, setProject] = useState<Project | null>(null)
  return project ? (
    <Viewer key={project.id} initial={project} onClose={() => setProject(null)} />
  ) : (
    <Library onOpen={setProject} />
  )
}
