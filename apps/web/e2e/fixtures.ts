import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test as base, type Page } from '@playwright/test'
import type { EpisodeContent } from '../src/episode/api'
import { composeCatalogue, composeEpisode, composeRoadmap, type CourseFiles, type EpisodeFiles } from '../src/episode/fixture'
import { campusCatalogue } from '../src/iso/campusFixture'
import { roadmapOf } from '../src/roadmap'

// The repository's real courses folder, read as the server reads it.
const COURSES = fileURLToPath(new URL('../../../courses/', import.meta.url))
const readJson = (...path: string[]) => JSON.parse(readFileSync(join(COURSES, ...path), 'utf8'))
function courseFiles(): CourseFiles {
  const folders = readdirSync(COURSES).filter((d) => statSync(join(COURSES, d)).isDirectory()).sort()
  return {
    campus: readJson('campus.json'),
    courses: folders.flatMap((d) => {
      try {
        return [readJson(d, 'course.json')]
      } catch {
        return [] // a folder with no course.json is not a course
      }
    }),
    episode: (course, episode): EpisodeFiles => ({
      lecture: readJson(course, 'episodes', episode, 'lecture.json'),
      handout: readJson(course, 'episodes', episode, 'handout.json'),
      deck: readJson(course, 'episodes', episode, 'deck.json'),
    }),
    roadmap: (course) => (existsSync(join(COURSES, course, 'roadmap.json')) ? readJson(course, 'roadmap.json') : undefined),
  }
}
export const realEpisode = (course: string, episode: string) => composeEpisode(courseFiles(), course, episode)
/** The real catalogue, as the server composes it from the courses folder. */
export const realCatalogue = () => composeCatalogue(courseFiles())

// The repository's board, where the open tickets live; a ticket swept to backlog/archive/tasks (Backlog.md 1.54; older sweeps sit in backlog/completed) is not here.
const TASKS = fileURLToPath(new URL('../../../backlog/tasks/', import.meta.url))
/** What the board holds for a ticket such as LLS-45: its file, or null when backlog/tasks has none. */
export function ticketFile(ticket: string): string | null {
  const name = readdirSync(TASKS).find((f) => f.toLowerCase().startsWith(`${ticket.toLowerCase()} - `))
  return name ? readFileSync(join(TASKS, name), 'utf8') : null
}

/** Serve the real catalogue, every real episode and the still figures they name, as the server would. */
export async function serveRealCourses(page: Page) {
  const files = courseFiles()
  await page.route('**/api/catalogue', (route) => route.fulfill({ json: composeCatalogue(files) }))
  await page.route('**/api/courses/*/episodes/*/figures/*', (route) => {
    const [, course, , episode, , file] = new URL(route.request().url()).pathname.split('/').slice(2).map(decodeURIComponent)
    const path = join(COURSES, course!, 'episodes', episode!, 'figures', file!)
    if (!/^[a-z0-9]+(-[a-z0-9]+)*\.svg$/.test(file!) || !existsSync(path)) return route.fulfill({ status: 404, json: { error: 'figure' } })
    return route.fulfill({ body: readFileSync(path), contentType: 'image/svg+xml', headers: { 'x-content-type-options': 'nosniff' } })
  })
  await page.route('**/api/courses/*/episodes/*', (route) => {
    const [, course, , episode] = new URL(route.request().url()).pathname.split('/').slice(2)
    const e = composeEpisode(files, decodeURIComponent(course!), decodeURIComponent(episode!))
    return e ? route.fulfill({ json: e }) : route.fulfill({ status: 404, json: { error: 'episode' } })
  })
  await page.route('**/api/courses/*/roadmap', (route) => {
    const course = decodeURIComponent(new URL(route.request().url()).pathname.split('/')[3]!)
    const map = composeRoadmap(files, course)
    return map ? route.fulfill({ json: map }) : route.fulfill({ status: 404, json: { error: 'roadmap' } })
  })
}

/** Serve the sample course's first episode as the episode of a demo course that has no files. */
export async function serveStandIn(page: Page, school: string, course: string, episode: string) {
  const sample = realEpisode('sample', 'episode-1')!
  const e: EpisodeContent = { ...sample, school: { slug: school, title: school }, course: { slug: course, title: course }, episode: { ...sample.episode, slug: episode } }
  await page.route(`**/api/courses/${course}/episodes/${episode}`, (route) => route.fulfill({ json: e }))
}

export const PROVIDERS = [
  { id: 'email', enabled: true },
  { id: 'passkey', enabled: true },
  { id: 'google', enabled: false },
  { id: 'apple', enabled: false },
]

/**
 * The answers every page gets from the API unless a test says otherwise. A test that opens a second page of
 * its own (another tab) calls this on it, since routes belong to one page.
 */
export async function stubApi(page: Page) {
  // The header asks who is signed in on every page; unless a test says otherwise nobody is,
  // and the real API never gets asked.
  await page.route('**/api/me', (route) => route.fulfill({ status: 401, json: { error: 'signed_out' } }))
  // A signed in learner's progress syncs on every page; the server has nothing to say unless a test says otherwise.
  await page.route('**/api/sync/**', (route) => {
    let body: { expectUser?: string } = {}
    try {
      body = JSON.parse(route.request().postData() ?? '{}')
    } catch {
      // A body that is not JSON just gets the default answer.
    }
    return route.fulfill({ json: { userId: body.expectUser, applied: 0, skipped: 0, lastSeq: 0, changes: [], more: false } })
  })
  // The live campus ('/' and every window address) asks for the catalogue; serve the sample campus unless a test says otherwise.
  await page.route('**/api/catalogue', (route) => route.fulfill({ json: campusCatalogue }))
  // Each sample course's roadmap is its published seasons, as the server answers for a course with no roadmap.json.
  await page.route('**/api/courses/*/roadmap', (route) => {
    const slug = decodeURIComponent(new URL(route.request().url()).pathname.split('/')[3]!)
    const c = campusCatalogue.schools.flatMap((s) => s.courses).find((x) => x.slug === slug)
    return route.fulfill(c ? { json: roadmapOf(c) } : { status: 404, json: { error: 'roadmap' } })
  })
  await page.route('**/api/auth/providers', (route) => route.fulfill({ json: PROVIDERS }))
}

/** Collects a page's console errors and uncaught page errors into `errors`; a test that opens a second page of its own calls this on it too. */
export function watchErrors(page: Page, errors: string[]) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    // A signed out visitor gets 401 from /api/me by design; the browser logs every 4xx.
    if (m.text().includes('status of 401') && m.location().url.endsWith('/api/me')) return
    errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(String(e)))
}

// Every test runs against the server the config started, and fails on any
// console error or uncaught page error.
export const test = base.extend<{ errors: string[] }>({
  page: async ({ page }, use) => {
    await stubApi(page)
    await use(page)
  },
  baseURL: async ({}, use) => {
    const port = process.env.E2E_PORT
    if (!port) throw new Error('E2E_PORT not set: start the suite with pnpm test:e2e')
    await use(`http://127.0.0.1:${port}`)
  },
  errors: async ({ page }, use) => {
    const errors: string[] = []
    watchErrors(page, errors)
    await use(errors)
    expect(errors, 'console and page errors').toEqual([])
  },
})
export { expect }

export const map = (page: Page) => page.getByRole('group', { name: 'Campus map' })
export const crumbs = (page: Page) => page.getByRole('navigation', { name: 'Breadcrumb' })

// Wait until the camera has stopped flying.
export async function settled(page: Page) {
  await expect(map(page)).toHaveAttribute('data-moving', 'false')
}

// Visit a target the way a keyboard user does: focus its button, press Enter.
export async function visit(page: Page, name: string) {
  const b = page.getByRole('button', { name, exact: true })
  await b.focus()
  await page.keyboard.press('Enter')
  await settled(page)
}

// How see-through a part of a building is (0 gone, 1 solid): the SVG group's computed opacity.
export async function fadeOpacity(page: Page, id: string): Promise<number> {
  return page.evaluate((id) => {
    const g = document.querySelector(`g[data-id="${id}"]`)
    return g ? Number(getComputedStyle(g).opacity) : Number.NaN
  }, id)
}

export const LARGE = 'ai-engineering/large-course'

// A window by its accessible name.
export const win = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name })

// The window's box on the page.
export async function boxOf(page: Page, name: string | RegExp) {
  return (await win(page, name).boundingBox())!
}
