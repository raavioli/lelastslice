import type { Page } from '@playwright/test'
import { MIXED, PLANNED, PLANNED_STOPS, plannedCatalogue, plannedRoadmaps } from '../src/iso/plannedFixture'
import { expect, map, test, win } from './fixtures'

// A planned course in the real browser (docs/specs/classroom.md, "A planned course"; LLS-62): the catalogue lists
// its seasons with no episode and its roadmap has every stop still to come. The `errors` fixture fails a test on
// any console error or uncaught page error, so each test also says nothing crashed.

/** Serve the planned campus. `hold`, when given, keeps every roadmap answer back until it resolves. */
async function servePlanned(page: Page, hold?: Promise<void>) {
  await page.route('**/api/catalogue', (route) => route.fulfill({ json: plannedCatalogue }))
  await page.route('**/api/courses/*/roadmap', async (route) => {
    await hold
    const slug = decodeURIComponent(new URL(route.request().url()).pathname.split('/')[3]!)
    const found = plannedRoadmaps[slug]
    return found ? route.fulfill({ json: found }) : route.fallback()
  })
}
const roadmap = (page: Page, course: string) => win(page, `Roadmap: ${course}`).getByRole('list', { name: 'Roadmap', exact: true })
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })

test('a planned course shows every stop Coming soon, and its classroom is drawn with no lesson offered as today', async ({ page, errors }) => {
  await servePlanned(page)
  await page.goto(`/course/${PLANNED}`)
  const list = roadmap(page, 'Planned Course')
  await expect(list.getByText('1.1: First Stop 1')).toBeVisible()
  // Every stop, and each one Coming soon: nothing to open, mark or bookmark.
  await expect(list.locator('ol.episodes > li')).toHaveCount(PLANNED_STOPS)
  await expect(list.locator('ol.episodes > li').filter({ hasText: 'Coming soon' })).toHaveCount(PLANNED_STOPS)
  await expect(list.getByRole('link')).toHaveCount(0)
  await expect(list.getByRole('button')).toHaveCount(0)
  // The classroom on the campus: the lecture screen counts the stops, and the whiteboard offers no lesson.
  await expect(map(page)).toBeVisible()
  await expect(button(page, 'Course: Planned Course')).toBeAttached()
  await expect(button(page, `Roadmap: ${PLANNED_STOPS} stops, 0 done, seasons 1 2, Planned Course`)).toBeAttached()
  await expect(button(page, "Whiteboard: today's lesson, coming soon, Planned Course")).toBeAttached()
  await expect(button(page, /Open lesson, Planned Course$/)).toHaveCount(0)
  // Hide what does not exist: no season test to pick in the window, and no test on the teacher's desk.
  const w = win(page, 'Roadmap: Planned Course')
  await expect(w.getByRole('heading', { name: 'Roadmap', exact: true })).toBeVisible()
  await expect(w.getByRole('heading', { name: "Season test on the teacher's desk", exact: true })).toHaveCount(0)
  await expect(w.getByRole('list', { name: 'Seasons', exact: true })).toHaveCount(0)
  await expect(w.getByText(/\d+ episodes?/)).toHaveCount(0)
  // Its desk has no test, so it does not say "tests".
  await expect(button(page, "Teacher's desk, Planned Course")).toBeAttached()
  await expect(button(page, /^Teacher's desk: tests, Planned Course/)).toHaveCount(0)
  await expect(button(page, /^(Season test|Final exam): .*Planned Course$/)).toHaveCount(0)
  expect(errors).toEqual([])
})

test('a planned course says Coming soon in each season while its roadmap has not arrived', async ({ page, errors }) => {
  let release!: () => void
  await servePlanned(page, new Promise<void>((r) => (release = r)))
  await page.goto(`/course/${PLANNED}`)
  const list = roadmap(page, 'Planned Course')
  await expect(list.getByText('Season 1: First Room')).toBeVisible()
  await expect(list.getByText('Coming soon')).toHaveCount(2)
  await expect(button(page, "Whiteboard: today's lesson, coming soon, Planned Course")).toBeAttached()
  release()
  await expect(list.locator('ol.episodes > li').filter({ hasText: 'Coming soon' })).toHaveCount(PLANNED_STOPS)
  expect(errors).toEqual([])
})

test('a mixed course opens its published stops, marks the rest Coming soon and offers its first published stop as today', async ({ page, errors }) => {
  await servePlanned(page)
  await page.goto(`/course/${MIXED}`)
  const list = roadmap(page, 'Mixed Course')
  await expect(list.getByRole('link', { name: 'Lecture, 1.1', exact: true })).toHaveAttribute('href', `/course/${MIXED}/m-e1/lecture`)
  await expect(list.locator('ol.episodes > li').filter({ hasText: 'Coming soon' })).toHaveCount(3)
  await expect(list.locator('li[data-episode]')).toHaveCount(2)
  await expect(button(page, "Whiteboard: today's lesson, 1.1, Maths of Mixed 1, Open lesson, Mixed Course")).toBeAttached()
  // The season test of its published season only, in the window and on the teacher's desk; the final exam stays.
  const w = win(page, 'Roadmap: Mixed Course')
  await expect(w.getByRole('heading', { name: "Season test on the teacher's desk", exact: true })).toBeVisible()
  await expect(w.getByRole('list', { name: 'Seasons', exact: true }).getByRole('button')).toHaveText(['Open Room, 2 episodes'])
  await expect(button(page, /^Season test: .*Mixed Course$/)).toHaveCount(1)
  await expect(button(page, 'Season test: Open Room, Mixed Course')).toBeAttached()
  await expect(button(page, 'Final exam: Mixed Course')).toBeAttached()
  await expect(button(page, "Teacher's desk: tests, Mixed Course")).toBeAttached()
  expect(errors).toEqual([])
})
