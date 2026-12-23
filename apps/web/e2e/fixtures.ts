import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test as base, type Page } from '@playwright/test'
import type { EpisodeContent } from '../src/episode/api'
import { composeCatalogue, composeEpisode, composeRoadmap, type CourseFiles, type EpisodeFiles } from '../src/episode/fixture'
import { campusCatalogue } from '../src/iso/campusFixture'
import { roadmapOf } from '../src/roadmap'
import { WELCOME_KEY } from '../src/product/welcome'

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

// The media the browser tests play (e2e/media/README.md): a three second AV1 clip with no sound, which the bundled
// Chromium can decode (the real episodes are H.264, which it cannot, and their MP4s are not in git), with captions and
// a poster of its own.
export const MEDIA = fileURLToPath(new URL('./media/', import.meta.url))
const IMAGE_TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }

/**
 * What a test changes in the courses it serves. `edit` changes the course files before anything is composed from them.
 * `pictures` gives the SVG of a course's kitchen picture, by course slug, for a course whose folder holds no such file.
 */
export type Served = {
  edit?: (files: CourseFiles) => void
  pictures?: Record<string, string>
  /** False when the media folder holds no MP4: the video route answers 404, as the server does. */
  mp4?: boolean
  /** A folder to read each video's captions and poster from, in place of its episode folder. */
  media?: string
}

/** Serve the real catalogue, every real episode, the still figures they name and each course's kitchen picture, as the server would. */
export async function serveRealCourses(page: Page, served: Served = {}) {
  const files = courseFiles()
  served.edit?.(files)
  await page.route('**/api/catalogue', (route) => route.fulfill({ json: composeCatalogue(files) }))
  await page.route('**/api/courses/*/episodes/*/figures/*', (route) => {
    const [, course, , episode, , file] = new URL(route.request().url()).pathname.split('/').slice(2).map(decodeURIComponent)
    const path = join(COURSES, course!, 'episodes', episode!, 'figures', file!)
    if (!/^[a-z0-9]+(-[a-z0-9]+)*\.svg$/.test(file!) || !existsSync(path)) return route.fulfill({ status: 404, json: { error: 'figure' } })
    return route.fulfill({ body: readFileSync(path), contentType: 'image/svg+xml', headers: { 'x-content-type-options': 'nosniff' } })
  })
  // An episode's video, as the server serves it to an episode whose lecture has a video entry (docs/specs/episode-pages.md,
  // "Episode video, served with seeking"): the MP4 (here always the fixture clip), the captions and the
  // poster the entry names, and 404 for anything else under the address.
  await page.route(/\/api\/courses\/[^/]+\/episodes\/[^/]+\/video(\/.*)?$/, (route) => {
    const [, course, , episode, , what, ...more] = new URL(route.request().url()).pathname.split('/').slice(2).map(decodeURIComponent)
    const none = () => route.fulfill({ status: 404, json: { error: 'video' }, headers: { 'x-content-type-options': 'nosniff' } })
    const listed = files.courses.find((c) => c.slug === course)?.seasons.some((s) => s.episodes.some((e) => e.slug === episode))
    const video = listed ? files.episode(course!, episode!).lecture.video : undefined
    if (!video || more.length > 0) return none()
    const folder = served.media ?? join(COURSES, course!, 'episodes', episode!)
    const send = (path: string, contentType: string | undefined) =>
      contentType && existsSync(path) ? route.fulfill({ body: readFileSync(path), contentType, headers: { 'x-content-type-options': 'nosniff' } }) : none()
    if (what === undefined) {
      if (served.mp4 === false) return none()
      // As the server does for a Range of one span (a-b, a- or the suffix -n): 206 with those bytes, and 416 for a
      // span that starts at or past the end or a suffix longer than the file. Without ranges the browser cannot seek.
      const clip = readFileSync(join(MEDIA, 'clip.mp4'))
      const headers = { 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff' }
      const asked = route.request().headers()['range']
      if (asked === undefined) return route.fulfill({ body: clip, contentType: 'video/mp4', headers })
      const span = /^bytes=(\d*)-(\d*)$/.exec(asked)
      const last = clip.length - 1
      let from = Number.NaN
      let to = last
      if (span && span[1]) {
        from = Number(span[1])
        if (span[2]) to = Math.min(Number(span[2]), last)
      } else if (span && span[2] && Number(span[2]) > 0) {
        from = clip.length - Number(span[2])
      }
      if (!(from >= 0 && from <= to)) return route.fulfill({ status: 416, headers: { ...headers, 'content-range': `bytes */${clip.length}` } })
      return route.fulfill({ status: 206, body: clip.subarray(from, to + 1), contentType: 'video/mp4', headers: { ...headers, 'content-range': `bytes ${from}-${to}/${clip.length}` } })
    }
    if (what === 'captions') return send(join(folder, video.captions), 'text/vtt; charset=utf-8')
    if (what === 'poster') return send(join(folder, video.poster), IMAGE_TYPES[video.poster.split('.').pop()!])
    return none()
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
  // A course's kitchen picture, at the address the catalogue gives it (kitchenPictureAddress): the file course.json names
  // in the course's own figures folder, with the headers of a still figure; 404 for a course with no picture.
  await page.route('**/api/courses/*/kitchen-picture', (route) => {
    const course = decodeURIComponent(new URL(route.request().url()).pathname.split('/')[3]!)
    const file = files.courses.find((x) => x.slug === course)?.kitchenPicture?.file
    const path = file && /^[a-z0-9]+(-[a-z0-9]+)*\.svg$/.test(file) ? join(COURSES, course, 'figures', file) : null
    const body = path === null ? null : (served.pictures?.[course] ?? (existsSync(path) ? readFileSync(path) : null))
    if (body === null) return route.fulfill({ status: 404, json: { error: 'figure' } })
    return route.fulfill({ body, contentType: 'image/svg+xml', headers: { 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } })
  })
}

/**
 * The sample course with a course card (docs/specs/course-card.md): no course in the repository has card fields or a
 * prerequisite yet, so the tests of the card give them to the sample course as served, and change no course file.
 * The prerequisites are named out of order, as a course.json may; the server sends them in code unit order (COLLATE "C",
 * LLS-105), and the fixture sorts them the same way.
 */
export const CARD = {
  school: 'sample-school',
  course: 'sample',
  code: 'SAMP 101',
  summary: 'A short course that shows how every lesson here is built.',
  alt: 'A pizza on a wooden board, cut into eight slices, with one slice pulled away.',
  prerequisites: ['math-101', 'essential-maths'],
}
// Drawn far larger than any window, with a width and a height of its own: the card must hold it to its own width.
const CARD_PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="1800" viewBox="0 0 2400 1800">
  <rect width="2400" height="1800" fill="#faf6ef"/>
  <rect x="300" y="250" width="1800" height="1300" rx="80" fill="#e8c07d" stroke="#2b2b2b" stroke-width="24"/>
  <circle cx="1150" cy="900" r="520" fill="#f2cf5b" stroke="#2b2b2b" stroke-width="24"/>
  <path d="M1150 380V1420M630 900H1670M782 532L1518 1268M782 1268L1518 532" stroke="#2b2b2b" stroke-width="16" fill="none"/>
  <path d="M1750 700L2150 520L2060 950Z" fill="#f2cf5b" stroke="#2b2b2b" stroke-width="24"/>
  <circle cx="950" cy="700" r="60" fill="#c4472f"/><circle cx="1350" cy="1100" r="60" fill="#c4472f"/><circle cx="1990" cy="720" r="45" fill="#c4472f"/>
</svg>`

/** A kitchen picture three times as tall as it is wide, for the card's height limit. */
export const TALL_PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1800" viewBox="0 0 600 1800">
  <rect width="600" height="1800" fill="#faf6ef"/>
  <rect x="100" y="100" width="400" height="1600" rx="60" fill="#e8c07d" stroke="#2b2b2b" stroke-width="24"/>
  <circle cx="300" cy="500" r="150" fill="#f2cf5b" stroke="#2b2b2b" stroke-width="24"/><circle cx="300" cy="1300" r="150" fill="#c4472f" stroke="#2b2b2b" stroke-width="24"/>
</svg>`

/** Serve the real courses, the sample course with its card: a code, a summary, a kitchen picture (the wide one unless another is given) and two prerequisites. */
export async function serveCardCourse(page: Page, picture: string = CARD_PICTURE) {
  await serveRealCourses(page, {
    edit: (files) => {
      const c = files.courses.find((x) => x.slug === CARD.course)
      if (!c) throw new Error(`the courses folder should hold ${CARD.course}`)
      Object.assign(c, { code: CARD.code, summary: CARD.summary, kitchenPicture: { file: 'kitchen.svg', alt: CARD.alt }, prerequisites: [...CARD.prerequisites] })
    },
    pictures: { [CARD.course]: picture },
  })
}

/** The episode the video tests play: the sample course's second episode, which has a needs link and no video of its own. */
export const VIDEO_EPISODE = { school: 'sample-school', course: 'sample', episode: 'episode-2', title: 'Episode 2', seconds: 3 }

/** Serve the real courses, the sample course's second episode with a video: the fixture clip, or no MP4 at all. */
export async function serveVideoEpisode(page: Page, o: { mp4?: boolean } = {}) {
  await serveRealCourses(page, {
    edit: (files) => {
      const read = files.episode
      files.episode = (course, episode) => {
        const e = read(course, episode)
        if (course === VIDEO_EPISODE.course && episode === VIDEO_EPISODE.episode) e.lecture.video = { file: 'sample/episode-2.mp4', captions: 'captions.vtt', poster: 'poster.png', durationSeconds: VIDEO_EPISODE.seconds }
        return e
      }
    },
    media: MEDIA,
    mp4: o.mp4 ?? true,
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

/**
 * Collects a page's console errors and uncaught page errors into `errors`; a test that opens a second page of its own
 * calls this on it too. A test that makes the browser log an error on purpose says which with `expected`, given the
 * message and the address it is about; those go into `expected.seen` in place of `errors`, so the test can count them.
 */
export function watchErrors(page: Page, errors: string[], expected?: { is: (text: string, url: string) => boolean; seen: string[] }) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    // A signed out visitor gets 401 from /api/me by design; the browser logs every 4xx.
    if (m.text().includes('status of 401') && m.location().url.endsWith('/api/me')) return
    if (expected?.is(m.text(), m.location().url)) return void expected.seen.push(m.text())
    errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(String(e)))
}

// Every test runs against the server the config started, and fails on any
// console error or uncaught page error.
//
// The Start here pop up (docs/specs/product-page.md, "3. The \"Start here\" pop up") shows until the learner has seen it, so each
// page starts with it already seen, and the campus looks as it did before the pop up. A test of the pop up sets `firstVisit`.
export const test = base.extend<{ errors: string[]; firstVisit: boolean }>({
  firstVisit: [false, { option: true }],
  page: async ({ page, firstVisit }, use) => {
    if (!firstVisit) await page.addInitScript((key) => window.localStorage.setItem(key, 'seen'), WELCOME_KEY)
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
export async function settled(page: Page, timeout?: number) {
  await expect(map(page)).toHaveAttribute('data-moving', 'false', { timeout })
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
