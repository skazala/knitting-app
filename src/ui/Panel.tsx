import type { ReactNode } from 'react'
import { t } from '../lib/i18n'

export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="backdrop" onClick={onClose}>
      <section
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-head">
          <h2>{title}</h2>
          <button className="quiet" onClick={onClose}>
            {t.close}
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
