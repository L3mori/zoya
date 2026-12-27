import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

function stampServiceWorker(): Plugin {
  return {
    name: 'stamp-service-worker',
    apply: 'build',
    closeBundle() {
      const dist = 'dist'
      const swPath = join(dist, 'sw.js')
      const assets = readdirSync(join(dist, 'assets'))
        .filter((name) => name.endsWith('.js') || name.endsWith('.css'))
        .sort()
      const hash = createHash('sha1')
        .update(readFileSync(join(dist, 'index.html')))
        .update(assets.join('|'))
        .digest('hex')
        .slice(0, 10)
      const extra = assets.map((name) => `  './assets/${name}',`).join('\n')
      const src = readFileSync(swPath, 'utf8')
        .replace('zoya-shell-__BUILD__', `zoya-shell-${hash}`)
        .replace('  /* BUILD_ASSETS */', extra)
      writeFileSync(swPath, src)
    },
  }
}

// Relative asset paths work on GitHub Pages project sites such as
// https://l3mori.github.io/zoya/, and also on Grok Build and Vercel.
export default defineConfig({
  base: './',
  plugins: [stampServiceWorker()],
  build: {
    assetsDir: 'assets',
    sourcemap: false,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
})
