import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    // Let the token test read tokens.css as text (?raw); other CSS stays stubbed.
    css: { include: [/tokens\.css/] },
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
