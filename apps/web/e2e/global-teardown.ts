import { rmSync } from 'node:fs'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIST_ROOT = join(fileURLToPath(new URL('..', import.meta.url)), 'dist-e2e')

// The run's own build (see playwright.config.ts), gone when the run ends. Only a path inside dist-e2e/ is removed.
export default function teardown() {
  const dir = process.env.E2E_DIST
  if (dir?.startsWith(DIST_ROOT + sep)) rmSync(dir, { recursive: true, force: true })
}
