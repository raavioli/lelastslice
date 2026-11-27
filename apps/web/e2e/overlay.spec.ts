import type { Page } from '@playwright/test'
import { campusCatalogue, campusDone } from '../src/iso/campusFixture'
import { TA_DESK } from '../src/iso/interior'
import { project } from '../src/iso/iso'
import { buildCampusLayout } from '../src/iso/layout'
import { targetCam } from '../src/iso/overlay'
import { buildWorld } from '../src/iso/world'
import { expect, map, test, visit } from './fixtures'

// The same world the page builds, to find where things land on screen.
const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const LARGE = 'ai-engineering/large-course'

type Box = { x: number; y: number; width: number; height: number }

// The map's box on the page (the stage under the toolbar).
const stageOf = async (page: Page) => (await page.locator('.iso .stage').boundingBox())!

// Every named button in the map whose accessible name matches, with its box on the page.
async function buttons(page: Page, match: RegExp): Promise<{ name: string; box: Box }[]> {
  const all = await page.evaluate(() =>
    [...document.querySelectorAll('[role="group"][aria-label="Campus map"] [aria-label]')]
      .filter((e) => e.getAttribute('role') === 'button' || e.tagName === 'BUTTON')
      .map((e) => {
        const r = e.getBoundingClientRect()
        const pe = getComputedStyle(e).pointerEvents
        return { name: e.getAttribute('aria-label')!, pe, box: { x: r.x, y: r.y, width: r.width, height: r.height } }
      }),
  )
  return all.filter((b) => match.test(b.name) && b.pe !== 'none' && b.box.width > 0)
}

// The course's own buttons: the course, its rooms and its props (not the
// prerequisite roads that lead to it, which belong to the campus).
const COURSE = /^(?!Prerequisite road).*Large Course/

// The classroom's parts and the buttons each one is for (the part and its props).
const ROOM_BUTTONS: [string | RegExp, RegExp][] = [
  [/^Roadmap: \d+ stops, \d+ done, seasons [\d ]+, Large Course$/, /^(Roadmap: \d+ stops, \d+ done, seasons [\d ]+|Whiteboard: .*), Large Course$/],
  ['Your desk: notes, reminders and bookmarks, Large Course', /^(Your desk: notes, reminders and bookmarks, Large Course|Cheat sheet: .*Large Course|Flash cards: .*Large Course)/],
  ["Teacher's desk: tests, Large Course", /^(Teacher's desk: tests, Large Course|Season test: .*Large Course|Final exam: Large Course)/],
]

// Clicks the middle of a test paper stack's top, where the course frame put
// it, and checks it picks that test; the stack's button must be on the map.
async function clickTests(page: Page) {
  const stage = await stageOf(page)
  const cam = targetCam(world.targets.get(LARGE)!, stage.width, stage.height)
  for (const [id, name] of [
    [`${LARGE}/teacher/test/s1`, 'Season test: Season 1, Large Course'],
    [`${LARGE}/teacher/final`, 'Final exam: Large Course'],
  ] as const) {
    const b = (await page.getByRole('button', { name, exact: true }).boundingBox())!
    expect(b.x >= stage.x && b.y >= stage.y && b.x + b.width <= stage.x + stage.width && b.y + b.height <= stage.y + stage.height, name).toBe(true)
    const box = world.items.find((i) => i.id === id)!.box
    const p = project(box.x + box.w / 2, box.y + box.d / 2, box.z + box.h)
    await page.mouse.click(stage.x + (p.x - cam.cx) * cam.s + stage.width / 2, stage.y + (p.y - cam.cy) * cam.s + stage.height / 2)
    await expect(map(page)).toHaveAttribute('data-focus', id)
    await page.getByRole('button', { name: 'Back out' }).click()
    await page.getByRole('button', { name: 'Back out' }).click()
    await expect(map(page)).toHaveAttribute('data-focus', LARGE)
    await expect(map(page)).toHaveAttribute('data-moving', 'false')
  }
}

// Clicks where the cubicle's desk top lands at the course frame; the click must
// pick the TA room, which says it is coming soon.
async function clickTaDesk(page: Page) {
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  await visit(page, 'Course: Large Course')
  const stage = await stageOf(page)
  const cam = targetCam(world.targets.get(LARGE)!, stage.width, stage.height)
  const b = layout.buildings.find((x) => x.id === LARGE)!
  const p = project(b.box.x + 0.4 + TA_DESK.x + TA_DESK.w / 2, b.box.y + 0.4 + TA_DESK.y + TA_DESK.d / 2, 0.32 + TA_DESK.h)
  const x = stage.x + (p.x - cam.cx) * cam.s + stage.width / 2
  const y = stage.y + (p.y - cam.cy) * cam.s + stage.height / 2
  expect(x > stage.x && x < stage.x + stage.width && y > stage.y && y < stage.y + stage.height, 'on the map').toBe(true)
  await page.mouse.click(x, y)
  await expect(map(page)).toHaveAttribute('data-focus', `${LARGE}/room/ta`)
  await expect(page.getByRole('status', { name: 'Announcements' })).toContainText('coming soon')
}

test.describe('a 1280x800 window', () => {
  test('no button of the course or a room is missing from the map once the course is open', async ({ page }) => {
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Large Course')
    const course = await buttons(page, COURSE)
    // One desk, one screen and one whiteboard now: the nine buttons the open course holds (the desk shows only its bookmarks, two in /demo).
    const names = course.map((c) => c.name)
    const want: (string | RegExp)[] = [
      'TA: opening soon, Large Course',
      "Whiteboard: today's lesson, 1.4, Maths of S1 E4, Open lesson, Large Course",
      /^Roadmap: \d+ stops, \d+ done, seasons [\d ]+, Large Course$/,
      'Your desk: notes, reminders and bookmarks, Large Course',
      'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked',
      'Flash cards: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked',
      "Teacher's desk: tests, Large Course",
      'Season test: Season 1, Large Course',
      'Final exam: Large Course',
    ]
    for (const w of want) expect(names.some((n) => (typeof w === 'string' ? n === w : w.test(n))), String(w)).toBe(true)
    expect(names).toHaveLength(want.length)
    for (const [room, match] of ROOM_BUTTONS) {
      // The Roadmap screen's name carries counts, so find its exact name on the map first.
      const name = typeof room === 'string' ? room : (await buttons(page, room))[0]!.name
      await visit(page, name)
      expect((await buttons(page, match)).length, name).toBeGreaterThan(1)
    }
  })

  test("both tests on the teacher's desk are on screen and a click opens each", async ({ page }) => {
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Large Course')
    await clickTests(page)
  })

  test('the TA cubicle desk is in sight and clicking it picks the TA room', async ({ page }) => {
    await clickTaDesk(page)
  })
})

test.describe('a 390x844 phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("both tests on the teacher's desk are on screen and a click opens each", async ({ page }) => {
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Large Course')
    await clickTests(page)
  })

  test('the TA cubicle desk is in sight and clicking it picks the TA room', async ({ page }) => {
    await clickTaDesk(page)
  })
})
