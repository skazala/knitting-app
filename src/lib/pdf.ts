// Сумісна (legacy) збірка потрібна, щоб PDF.js працював і на не найновіших iOS.
import { getDocument, GlobalWorkerOptions, OPS, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

const asset = (dir: string) => new URL(`pdfjs/${dir}/`, document.baseURI).href

export function openPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  return getDocument({
    // PDF.js забирає буфер собі, тому передаємо копію.
    data: new Uint8Array(data.slice(0)),
    cMapUrl: asset('cmaps'),
    cMapPacked: true,
    standardFontDataUrl: asset('standard_fonts'),
    wasmUrl: asset('wasm'),
    iccUrl: asset('iccs'),
  }).promise
}

export { OPS }
export type { PDFDocumentProxy }
