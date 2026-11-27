import { defineConfig, devices } from '@playwright/test'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Each run builds into a directory of its own under apps/web/dist-e2e/: two runs in one worktree (or a run
// that outlives its predecessor) share no hashed asset files, so one cannot delete the files the other's
// preview serves (LLS-19). The path is absolute. The runner process overwrites E2E_DIST here, whatever the
// environment held, so the build and e2e/global-teardown.ts (which removes it, and only inside dist-e2e/)
// agree on it; a process with TEST_WORKER_INDEX (a worker, which loads this file again) leaves it alone.
// Playwright's UI mode and test server also load this file in a process without that variable, which is why
// the sweep of old leftovers lives in e2e/global-setup.ts, run once by the runner, and not here.
const DIST_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'dist-e2e')
if (!process.env.TEST_WORKER_INDEX) {
  process.env.E2E_DIST = join(DIST_ROOT, `${process.pid}-${Date.now()}`)
}

// Builds the app and serves that build with `vite preview`, not the dev server (LLS-19). The campus map is a
// CPU bound first render that came up late on the self hosted runner, about 8x slower than a laptop around the
// failure (1.4x over the whole run), and missed the five second expect budget once. The dev server's React is
// the slow development build: measured here at 852 ms to the map against 396 ms on the production build, about
// 2.2x. Vite takes the first free port from 5190 up; the port it prints is captured into E2E_PORT
// (webServer.wait) for the tests.
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  fullyParallel: false,
  // A focused test (test.only) fails the run everywhere, not only under CI (LLS-54).
  forbidOnly: true,
  workers: 1,
  // CI also writes the HTML report (playwright-report/) that the e2e job uploads on failure.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { viewport: { width: 1280, height: 800 } },
  projects: [{ name: 'svg', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } }],
  webServer: {
    command: 'vite build --outDir "${E2E_DIST:?}" && vite preview --outDir "${E2E_DIST:?}" --host 127.0.0.1 --port 5190',
    env: { NO_COLOR: '1' },
    wait: { stdout: /Local:\s+http:\/\/127\.0\.0\.1:(?<e2e_port>\d+)/ },
    timeout: 60_000,
    reuseExistingServer: false,
  },
})
