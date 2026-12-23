import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// jsdom 30 has no showModal or close on <dialog>; the browser suite proves the real ones.
// A file that opts into the node environment has no DOM classes, so the patch is skipped there.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
}

// Every render runs in React.StrictMode, so the double mount and the double effects of the dev build run here.
// The e2e suite serves the production build, which has neither (LLS-19).
configure({ reactStrictMode: true })

// React reports its dev warnings (a list without keys, a bad prop, an update outside act) with console.error,
// and some with console.warn. Any of them fails the test, unless the test says it expects one.
//
// The wrappers are plain functions installed once, over originals captured once, not vi.spyOn: a test file
// that calls vi.restoreAllMocks() in its own afterEach (which runs before the afterEach below) must not
// remove them, or a warning raised while the component unmounts would go unseen.
let allowed = false
export function allowConsoleErrors() {
  allowed = true
}
// Dexie's own notice, when a test deletes the progress database while the previous test's page still holds a
// connection (an unmounted app does not close it): Dexie closes that connection and goes on. Nothing is wrong.
const BENIGN = [/^Another connection wants to delete database 'lls-progress'/]
let seen: string[] = []

/** The real console methods, read at each call, so a test can stand in for them and see what gets through. */
export const original = { error: console.error, warn: console.warn }
for (const method of ['error', 'warn'] as const) {
  console[method] = (...args: unknown[]) => {
    const text = args.map(String).join(' ')
    if (allowed || BENIGN.some((b) => b.test(text))) return
    seen.push(`console.${method}: ${text}`)
    original[method](...args)
  }
}

/** What the test logged that it did not allow, cleared. The afterEach below fails the test on any that is left. */
export function takeUnexpected(): string[] {
  const out = seen
  seen = []
  return out
}

beforeEach(() => {
  allowed = false
  seen = []
})

/**
 * What runs after each test: `clean` (the unmount), then the console log is read, so output raised while
 * unmounting counts. A `clean` that throws is the first failure; the console output is reported with it, not
 * instead of it. Exported so the setup's own tests can drive it.
 */
export function settle(clean: () => void) {
  let cleanupError: unknown
  let cleaned = true
  try {
    clean()
  } catch (e) {
    cleanupError = e
    cleaned = false
  }
  const unexpected = takeUnexpected()
  const output = unexpected.length ? new Error(`unexpected console output:\n${unexpected.join('\n')}`) : null
  if (!cleaned && output) throw new AggregateError([cleanupError, output], 'cleanup threw, and the test logged unexpected console output')
  if (!cleaned) throw cleanupError
  if (output) throw output
}

afterEach(() => settle(cleanup))
