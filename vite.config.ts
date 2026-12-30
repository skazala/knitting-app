import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'manifest.en.webmanifest'],
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,png,wasm,bcmap,pfb,ttf,icc}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
      manifest: {
        name: 'Рядок за рядком',
        short_name: 'Рядок',
        description: 'Підсвічує поточний ряд у схемі для в’язання',
        lang: 'uk',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#f6f2ec',
        theme_color: '#f6f2ec',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
