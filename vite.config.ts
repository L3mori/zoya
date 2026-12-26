import { defineConfig } from 'vite'

// Relative asset paths work on GitHub Pages project sites such as
// https://l3mori.github.io/zoya/, and also on Grok Build and Vercel.
// The Pages workflow sets GITHUB_PAGES=true; the base stays './' either way.
const githubPages = process.env.GITHUB_PAGES === 'true'

export default defineConfig({
  base: githubPages ? './' : './',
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
