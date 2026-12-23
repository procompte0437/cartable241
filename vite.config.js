import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Donne au service worker la liste des fichiers compilés : tout est gardé dès la première ouverture. */
function offline() {
  return {
    name: 'offline',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const files = Object.keys(bundle).filter((f) => f.startsWith('assets/')).map((f) => '/' + f).sort()
      const version = createHash('sha256').update(files.join()).digest('hex').slice(0, 10)
      const sw = join(dir, 'sw.js')
      writeFileSync(sw, readFileSync(sw, 'utf8').replace('__VERSION__', version).replace('/*__ASSETS__*/', files.map((f) => `'${f}'`).join(', ')))
    },
  }
}

export default defineConfig({
  plugins: [react(), offline()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/storage': 'http://127.0.0.1:8000',
    },
  },
})
