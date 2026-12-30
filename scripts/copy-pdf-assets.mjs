// Копіює допоміжні файли PDF.js, щоб вони працювали офлайн.
import { cpSync, mkdirSync } from 'node:fs'
mkdirSync('public/pdfjs', { recursive: true })
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  cpSync(`node_modules/pdfjs-dist/${dir}`, `public/pdfjs/${dir}`, { recursive: true })
}
