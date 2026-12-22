import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { feedbackAddress, feedbackHref } from './feedback'

// Every source file the app ships, read from disk (not through Vite, which stubs CSS outside css.include): no test file and
// no test helper, plus index.html. None may hold a mail address (LLS-162).
const SRC = join(import.meta.dirname, '..')
const TEXT = /\.(ts|tsx|css|html|json|svg)$/
const TESTING = /(\.test\.|\.d\.ts$|^test-)/
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : TEXT.test(e.name) && !TESTING.test(e.name) ? [join(dir, e.name)] : []))
}
const shipped = (): string[] => [...walk(SRC), join(SRC, '..', 'index.html')]
const holdsAddress = (text: string) => /[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(text)

afterEach(() => vi.unstubAllEnvs())

describe('the feedback address', () => {
  it('a set value gives a mailto link with the subject', () => {
    vi.stubEnv('VITE_FEEDBACK_ADDRESS', '  card@example.org ')
    expect(feedbackAddress()).toBe('card@example.org')
    expect(feedbackHref('card@example.org')).toBe('mailto:card@example.org?subject=Le%20Last%20Slice%20pilot%20feedback')
  })

  it('an empty value gives null', () => {
    vi.stubEnv('VITE_FEEDBACK_ADDRESS', '')
    expect(feedbackAddress()).toBeNull()
  })

  it('a blank value (spaces only) gives null, the same as empty', () => {
    vi.stubEnv('VITE_FEEDBACK_ADDRESS', '   ')
    expect(feedbackAddress()).toBeNull()
  })

  it('no source file holds a mail address', () => {
    const names = shipped()
    expect(names.length).toBeGreaterThan(50)
    expect(names.some((n) => n.endsWith('index.html'))).toBe(true)
    expect(names.some((n) => n.endsWith('styles.css'))).toBe(true) // CSS the unit tests stub is read too
    expect(names.filter((n) => holdsAddress(readFileSync(n, 'utf8')))).toEqual([])
  })
})
