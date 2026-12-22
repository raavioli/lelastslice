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
    // A focused test (it.only) fails the run everywhere, not only under CI (LLS-54).
    allowOnly: false,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    // Let the token tests read tokens.css and iso.css as text (?raw); product.css is read the same way (LLS-162); other CSS stays stubbed.
    css: { include: [/tokens\.css/, /iso\.css/, /product\.css/] },
    exclude: [...configDefaults.exclude, 'e2e/**', 'e2e-stack/**', 'e2e-preview/**'],
  },
})
