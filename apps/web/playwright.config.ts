import { defineConfig, devices } from '@playwright/test'

// Starts its own Vite dev server. Vite takes the first free port from 5190 up;
// the port it prints is captured into E2E_PORT (webServer.wait) for the tests.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  // CI also writes the HTML report (playwright-report/) that the e2e job uploads on failure.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { viewport: { width: 1280, height: 800 } },
  // The same suite under each renderer; the fixture appends ?renderer=<name>.
  projects: (['svg', 'canvas'] as const).map((renderer) => ({
    name: renderer,
    use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, renderer },
  })),
  webServer: {
    command: 'vite --host 127.0.0.1 --port 5190',
    env: { NO_COLOR: '1' },
    wait: { stdout: /Local:\s+http:\/\/127\.0\.0\.1:(?<e2e_port>\d+)/ },
    timeout: 60_000,
    reuseExistingServer: false,
  },
})
