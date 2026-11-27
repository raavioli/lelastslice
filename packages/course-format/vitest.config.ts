import { defineConfig } from 'vitest/config'

export default defineConfig({
  // A focused test (it.only) fails the run everywhere, not only under CI (LLS-54).
  test: { allowOnly: false },
})
