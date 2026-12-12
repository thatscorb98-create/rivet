import { defineConfig } from 'vite'

// GitHub Actions builds this and publishes dist/ to Pages.
// His state is not in here: the page reads it from the repository.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 2048,
  },
  server: { host: '0.0.0.0', port: 3000 },
  preview: { host: '0.0.0.0', port: 3001 },
})
