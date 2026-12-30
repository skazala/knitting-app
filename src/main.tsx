import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { listProjects } from './lib/db'
import { initLang } from './lib/i18n'
import { applySettings } from './lib/settings'
import { App } from './ui/App'
import './style.css'

applySettings()

void initLang(async () => (await listProjects()).length > 0).then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)
