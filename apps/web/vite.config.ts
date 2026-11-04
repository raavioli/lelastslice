import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.API_TARGET ?? 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    // Let the token tests read tokens.css and iso.css as text (?raw); other CSS stays stubbed.
    css: { include: [/tokens\.css/, /iso\.css/] },
    exclude: [...configDefaults.exclude, 'e2e/**', 'e2e-stack/**'],
  },
})
