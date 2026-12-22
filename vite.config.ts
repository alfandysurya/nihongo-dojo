/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// BASE_PATH lets the same build run at a sub-path (GitHub Pages: /nihongo-dojo/). Default '/'.
const base = process.env.BASE_PATH ?? '/'
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  base,
  define: {
    // App version from package.json: bump it (and cut a CHANGELOG section) when releasing.
    __APP_VERSION__: JSON.stringify(pkg.version),
    // Shown in Settings so it is easy to tell which build a phone is running.
    __BUILD_ID__: JSON.stringify(`${(process.env.GITHUB_SHA ?? 'local').slice(0, 7)} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/main.tsx so updates reload the page
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Nihongo Dojo',
        short_name: 'Dojo',
        description: 'JLPT N5 and N4 study: kana, kanji and vocabulary',
        theme_color: '#58cc02',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'content/kana.json', 'content/n5.json', 'content/n4.json', 'content/grammar.json', 'content/manifest.json', 'content/kanji-parts.json', 'content/sentences.json', 'content/word-sentences.json', 'content/glossary.json', 'content/kanji-study.json'],
        navigateFallback: base + 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          { urlPattern: /\/content\/lookup\//, handler: 'NetworkFirst', options: { cacheName: 'lookup' } },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
})
