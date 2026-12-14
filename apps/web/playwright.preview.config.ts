import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

// The real server suite (e2e-preview): no mocks. It starts deploy/preview.sh on this checkout's courses folder,
// so the real server serves the real episode video from the media folder (MEDIA_DIR, LLS-99) behind Vite, and
// stops it when the run ends. Run it with `pnpm test:e2e:preview`.
//
// Local only. The default suite (playwright.config.ts, `pnpm test:e2e`, the one the hosted CI runs) has
// testDir e2e and never reads e2e-preview; the hosted CI has no media folder, so this suite cannot pass there.
//
// It needs what a preview needs (docs/specs/episode-pages.md, "Previewing a draft"): the local test Postgres, cargo,
// and both ports free. PREVIEW_E2E_PORT moves the lane port (the server takes the next one); PREVIEW_MEDIA_DIR
// names another media folder, as it does for any preview.
const PREVIEW = fileURLToPath(new URL('../../deploy/preview.sh', import.meta.url))
const PORT = process.env.PREVIEW_E2E_PORT ?? '60840'

// The media folder the preview will serve from, as the preview itself works it out: the specs read the MP4 there
// to check the bytes the server sends. A worker (which loads this file again) keeps what the runner found.
if (!process.env.TEST_WORKER_INDEX) {
  const plan = execFileSync('bash', [PREVIEW, '--plan', '--port', PORT], { encoding: 'utf8' })
  const media = /^media: (.+)$/m.exec(plan)?.[1]
  if (!media) throw new Error(`deploy/preview.sh --plan named no media folder:\n${plan}`)
  process.env.PREVIEW_E2E_MEDIA = media
}

export default defineConfig({
  testDir: 'e2e-preview',
  fullyParallel: false,
  forbidOnly: true,
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}`, viewport: { width: 1280, height: 800 } },
  webServer: {
    command: `bash "${PREVIEW}" --port ${PORT}`,
    // The preview prints this line last, once the server and Vite both answer.
    wait: { stdout: /Ctrl\+C stops the preview and drops its database/ },
    // The first start in a worktree builds the server with cargo.
    timeout: 900_000,
    reuseExistingServer: false,
    // SIGTERM, which the preview traps: it stops its server and Vite and drops its database. The default, SIGKILL,
    // would leave all three behind.
    gracefulShutdown: { signal: 'SIGTERM', timeout: 30_000 },
  },
})
