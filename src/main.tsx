import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applySettings } from './lib/settings'
import { App } from './ui/App'
import './style.css'

applySettings()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
