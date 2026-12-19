// The practice tests as the server serves them (docs/specs/practice-tests.md): each course's final and each
// season's test, read from the repository's courses folder through composeTest, which fixture.test.ts pins to
// the server's golden files. A file of its own, beside fixtures.ts, for the specs that take a test.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Test } from '@lelastslice/course-format/types'
import type { Page } from '@playwright/test'
import { composeTest } from '../src/episode/fixture'
import { realCatalogue } from './fixtures'

const COURSES = fileURLToPath(new URL('../../../courses/', import.meta.url))
const read = (course: string, season: string | null): Test | undefined => {
  const path = season === null ? join(COURSES, course, 'test.json') : join(COURSES, course, 'seasons', season, 'test.json')
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Test) : undefined
}

/** What the server answers for a season test, or with a null season for the course's final; null where it answers 404. */
export const realTest = (course: string, season: string | null): Test | null =>
  composeTest(realCatalogue().schools.flatMap((s) => s.courses), read, course, season)

export type TestPageAt = { school: string; course: string; courseTitle: string; season: string | null; title: string; url: string }

/** Every test a learner can open on the live campus: each published season's test and each course's final, where the server holds one. */
export function realTestPages(): TestPageAt[] {
  return realCatalogue().schools.flatMap((school) =>
    school.courses.flatMap((course) => {
      const home = `/course/${school.slug}/${course.slug}`
      const at = { school: school.slug, course: course.slug, courseTitle: course.title }
      return [
        ...course.seasons.map((s) => ({ ...at, season: s.slug as string | null, title: `Season test: ${s.title}`, url: `${home}/seasons/${s.slug}/test` })),
        { ...at, season: null, title: `Final exam: ${course.title}`, url: `${home}/test` },
      ].filter((t) => realTest(t.course, t.season) !== null)
    }),
  )
}

/** What a test changes in the tests it serves: another answer for some of them, by course and season (null for the final). */
export type ServedTests = { answer?: (course: string, season: string | null) => { status: number; json: unknown } | undefined }

/** Serve every real test at the server's two addresses, and 404 with the server's body for one it does not hold. */
export async function serveTests(page: Page, served: ServedTests = {}) {
  const handle = (season: (parts: string[]) => string | null) => (route: import('@playwright/test').Route) => {
    const parts = new URL(route.request().url()).pathname.split('/').map(decodeURIComponent)
    const [course, s] = [parts[3]!, season(parts)]
    const custom = served.answer?.(course, s)
    if (custom) return route.fulfill(custom)
    const test = realTest(course, s)
    return test ? route.fulfill({ json: test }) : route.fulfill({ status: 404, json: { error: 'test' } })
  }
  await page.route('**/api/courses/*/seasons/*/test', handle((parts) => parts[5]!))
  await page.route('**/api/courses/*/test', handle(() => null))
}
