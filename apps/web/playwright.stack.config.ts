import { defineConfig, devices } from '@playwright/test'

// The full stack suite: no mocks, no dev server. It drives the running compose
// stack (web on 8081 proxying the server, Mailpit on 8025). Start the stack first:
//   podman compose -f deploy/compose.yaml up -d --build
export default defineConfig({
  testDir: 'e2e-stack',
  fullyParallel: false,
  // A focused test (test.only) fails the run everywhere, not only under CI (LLS-54).
  forbidOnly: true,
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  use: { ...devices['Desktop Chrome'], baseURL: process.env.STACK_URL ?? 'http://localhost:8081', viewport: { width: 1280, height: 800 } },
})
