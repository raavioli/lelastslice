import { readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIST_ROOT = join(fileURLToPath(new URL('..', import.meta.url)), 'dist-e2e')
const DAY_MS = 24 * 60 * 60 * 1000

// Once per run, in the runner: a run whose webServer failed to start skips its teardown, so the builds of old
// runs (older than a day) are swept here. See playwright.config.ts.
//
// Age is the directory's mtime, which `vite preview` never updates, so a session serving one build for more than
// a day (Playwright's UI mode) can have it swept by another run; start a new session then.
export default function setup() {
  let names: string[]
  try {
    names = readdirSync(DIST_ROOT)
  } catch {
    return // No dist-e2e/ yet: nothing to sweep.
  }
  for (const name of names) {
    const dir = join(DIST_ROOT, name)
    // A directory another run removed since the listing is not ours to sweep, and not a failure.
    const stat = statSync(dir, { throwIfNoEntry: false })
    if (stat && Date.now() - stat.mtimeMs > DAY_MS) rmSync(dir, { recursive: true, force: true })
  }
}
