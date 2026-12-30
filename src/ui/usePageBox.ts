import { useEffect, useState } from 'react'
import type { Box } from '../lib/cells'
import type { PDFDocumentProxy } from '../lib/pdf'

/** Розмір сторінки в пунктах; null, доки він невідомий. */
export function usePageBox(doc: PDFDocumentProxy | null, page: number): Box | null {
  const [size, setSize] = useState<{ page: number; box: Box } | null>(null)
  useEffect(() => {
    if (!doc) return
    let alive = true
    void doc.getPage(page).then((p) => {
      const v = p.getViewport({ scale: 1 })
      if (alive) setSize({ page, box: { x0: 0, y0: 0, x1: v.width, y1: v.height } })
    })
    return () => void (alive = false)
  }, [doc, page])
  return size?.page === page ? size.box : null
}
