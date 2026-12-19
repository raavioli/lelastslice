// A test in progress, kept in sessionStorage until a new test is taken
// (docs/specs/practice-tests.md, "What is kept"): the seed of its draw, the
// replies, and whether it was submitted.
import type { Reply } from '../episode/check'
import type { Replies } from './score'

export type Attempt = { seed: string; replies: Replies; submitted: boolean }

/**
 * One entry per test: a season of a course, or with null its final. A season's key has a segment more than the
 * final's, so a season slugged "final" cannot share the final exam's entry (a slug holds no slash).
 */
export const attemptKey = (course: string, season: string | null) => (season === null ? `lls.test.v1:${course}/final` : `lls.test.v1:${course}/season/${season}`) // rule: season-key-is-apart-from-final

/** A seed for a fresh draw. */
export const newSeed = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

const isReply = (v: unknown): v is Reply => v === null || typeof v === 'number' || typeof v === 'string' || (Array.isArray(v) && v.every((x) => typeof x === 'string'))

/** The attempt kept for this test, or null when there is none or it is not well formed. */
export function loadAttempt(storage: Storage, course: string, season: string | null): Attempt | null {
  try {
    const j = JSON.parse(storage.getItem(attemptKey(course, season)) ?? 'null') as Record<string, unknown> | null
    if (!j || typeof j !== 'object' || j.v !== 1 || typeof j.seed !== 'string' || j.seed === '' || typeof j.submitted !== 'boolean') return null
    if (!j.replies || typeof j.replies !== 'object' || Array.isArray(j.replies)) return null
    const replies: Replies = {}
    for (const [id, r] of Object.entries(j.replies)) if (isReply(r)) replies[id] = r
    return { seed: j.seed, replies, submitted: j.submitted }
  } catch {
    return null
  }
}

export function saveAttempt(storage: Storage, course: string, season: string | null, a: Attempt): void {
  try {
    storage.setItem(attemptKey(course, season), JSON.stringify({ v: 1, ...a }))
  } catch {
    // Private mode or a full disk: the test simply is not kept across a reload.
  }
}

export function clearAttempt(storage: Storage, course: string, season: string | null): void {
  try {
    storage.removeItem(attemptKey(course, season))
  } catch {
    // Nothing was kept.
  }
}

/** The tab's sessionStorage, or null when the browser will not give it out. */
export function sessionStore(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}
