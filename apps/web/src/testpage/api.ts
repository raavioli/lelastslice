// GET /api/courses/:course/seasons/:season/test and GET /api/courses/:course/test,
// the calls the test page makes, and the page's own addresses
// (docs/specs/practice-tests.md).
import type { Test } from '@lelastslice/course-format/types'
import { withTimeout } from '../auth/client'
import type { Catalogue } from '../catalogue'
import { findCourse } from '../windows/courses'

/** The test an address names: a season of a course, or with a null season the course's final exam. */
export type TestAt = { school: string; course: string; season: string | null }

/** The address of a test page. */
export const testUrl = (school: string, course: string, season: string | null) =>
  `/course/${encodeURIComponent(school)}/${encodeURIComponent(course)}${season === null ? '' : `/seasons/${encodeURIComponent(season)}`}/test`

/** The address the server serves a test bank at. */
export const testApiUrl = (course: string, season: string | null) => `/api/courses/${encodeURIComponent(course)}${season === null ? '' : `/seasons/${encodeURIComponent(season)}`}/test`

const isQuestion = (v: unknown): boolean => {
  const q = v as Record<string, unknown> | null
  return !!q && typeof q === 'object' && typeof q.id === 'string' && typeof q.kind === 'string' && typeof q.prompt === 'string' && typeof q.episode === 'string' && 'answer' in q
}

/**
 * The test bank, or null when the server has no such test; rejects on any other failure, and on an answer
 * that is not a bank. The request gives up when no answer starts within REQUEST_TIMEOUT_MS, and the body of
 * an answer that has started gets BODY_TIMEOUT_MS; the caller's signal stops it too.
 */
export async function fetchTest(course: string, season: string | null, signal?: AbortSignal): Promise<Test | null> {
  const url = testApiUrl(course, season)
  return withTimeout(async (own, answered) => {
    const res = await fetch(url, { signal: own }) // rule: test-request-times-out
    answered() // rule: test-body-gets-the-long-bound
    if (res.status === 404) return null
    if (res.status !== 200) throw new Error(`Test request failed with status ${res.status}`)
    const body = (await res.json()) as { questions?: unknown } | null
    if (!body || !Array.isArray(body.questions) || body.questions.length === 0 || !body.questions.every(isQuestion)) throw new Error('The test the server sent could not be read')
    return body as Test
  }, signal)
}

/** What a test is called, on its window and as its page's title: by its season or its course, and by its kind alone until the catalogue names them. */
export function testTitle(cat: Catalogue | null, at: TestAt): string {
  const course = findCourse(cat, `${at.school}/${at.course}`)?.course
  if (at.season === null) return course ? `Final exam: ${course.title}` : 'Final exam'
  const season = course?.seasons.find((s) => s.slug === at.season)
  return season ? `Season test: ${season.title}` : 'Season test'
}
