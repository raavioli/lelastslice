// The pages the accessibility scan visits (backlog/docs/specs/doc-6 - LLS-27-Accessibility-checks.md, "Scope"): for every address in
// src/routePaths.ts, at least one real page. accessibility.spec.ts fails when an address has no page here.
import type { Locator, Page } from '@playwright/test'
import { PAGES } from '../src/episode/pageList'
import { PLACES } from '../src/iso/placeSpecs'
import { DEMO_PATH, NOT_FOUND_PATH } from '../src/routePaths'
import type { Campus } from './axe'
import { map, realCatalogue, win } from './fixtures'
import { realTestPages } from './serveTests'

export type Scanned = {
  /** The address in src/routePaths.ts this page covers. */
  route: string
  /** A real page at that address. */
  url: string
  /** The campus the page draws, which decides the exclusions that apply to it; null for a page that draws none. */
  campus: Campus | null
  /** What the learner sees once the page has loaded; the scan waits for it. */
  ready: (page: Page) => Locator
}

/**
 * Every course on the live campus, and every episode of it, each with its four pages: a new episode is scanned the day it lands.
 * No course is left out. The sample course is served to learners like any other, and its second episode holds the only figures.
 */
const coursePages: Scanned[] = realCatalogue().schools.flatMap((school) =>
  school.courses
    .flatMap((course) => [
      { route: 'course/:school/:course', campus: 'live' as const, url: `/course/${school.slug}/${course.slug}`, ready: (page: Page) => win(page, `Roadmap: ${course.title}`).getByRole('heading', { level: 3 }).first() },
      ...course.seasons.flatMap((season) =>
        season.episodes.flatMap((episode) =>
          PAGES.map((p) => ({
            route: `course/:school/:course/:episode/${p.page}`,
            campus: 'live' as const,
            url: `/course/${school.slug}/${course.slug}/${episode.slug}/${p.page}`,
            ready: (page: Page) => win(page, `${p.name}: ${episode.title}`).getByRole('heading', { level: 1, name: episode.title }),
          })),
        ),
      ),
    ]),
)

/** Every practice test of every course on the live campus: each published season's test and each final (docs/specs/practice-tests.md). */
const testPages: Scanned[] = realTestPages().map((t) => ({
  route: t.season === null ? 'course/:school/:course/test' : 'course/:school/:course/seasons/:season/test',
  campus: 'live' as const,
  url: t.url,
  ready: (page: Page) => win(page, t.title).getByRole('group', { name: /^Question 1 of \d+$/ }),
}))

export const SCANNED: Scanned[] = [
  { route: '', campus: 'live', url: '/', ready: map },
  { route: 'registrar', campus: 'live', url: '/registrar', ready: (page) => win(page, 'Registration').getByRole('heading', { name: 'Sign in or create an account' }) },
  { route: 'registrar/confirm', campus: 'live', url: '/registrar/confirm#token=tok-123', ready: (page) => page.getByRole('button', { name: 'Confirm sign in' }) },
  { route: 'notes', campus: 'live', url: '/notes', ready: (page) => win(page, 'Notes with the TA') },
  ...coursePages,
  ...testPages,
  ...PLACES.map((p) => ({ route: `place/${p.id}`, campus: 'live' as const, url: `/place/${p.id}`, ready: (page: Page) => win(page, p.title).getByText(p.blurb) })),
  { route: DEMO_PATH, campus: 'demo', url: '/demo', ready: map },
  { route: NOT_FOUND_PATH, campus: null, url: '/not-on-the-menu', ready: (page) => page.getByRole('heading', { name: 'This is not on the menu' }) },
]
