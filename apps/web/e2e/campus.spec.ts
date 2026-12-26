import { campusCatalogue } from '../src/iso/campusFixture'
import { planFor } from '../src/iso/planFixture'
import { crumbs, expect, fadeOpacity, map, settled, test, visit } from './fixtures'

test.beforeEach(async ({ page, errors }) => {
  void errors
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
})

test('the campus loads with every district and building', async ({ page }) => {
  for (const s of campusCatalogue.schools) {
    await expect(page.getByRole('button', { name: `School: ${s.title}`, exact: true })).toBeVisible()
    for (const c of s.courses) await expect(page.getByRole('button', { name: `Course: ${c.title}`, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('button', { name: 'Prerequisite road: Algebra to Large Course' })).toBeAttached()
  // At the whole campus the trail is one word, so no breadcrumb is drawn (LLS-163).
  await expect(crumbs(page)).toHaveCount(0)
})

test('clicking a building flies to the course and lifts its roof', async ({ page }) => {
  await page.getByRole('button', { name: 'Course: Large Course', exact: true }).click()
  await settled(page)
  await expect(crumbs(page)).toHaveText('Campus / AI Engineering / Large Course')
  await expect.poll(() => fadeOpacity(page, 'ai-engineering/large-course/roof')).toBeLessThan(0.05)
  await expect(page.getByRole('button', { name: /^Roadmap: \d+ stops, \d+ done, seasons [\d ]+, Large Course$/ })).toBeVisible()
  await expect(page.getByRole('button', { name: "Teacher's desk: tests, Large Course" })).toBeVisible()
})

test('the course button stays reachable after its roof lifts', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await expect(page.getByRole('button', { name: 'Course: Large Course', exact: true })).toBeAttached()
})

test('the classroom shows the Season 1 test until a season is picked in the Roadmap window, and the bookmarked folders on the desk', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await expect(page.getByRole('button', { name: /^Roadmap: \d+ stops, \d+ done, seasons [\d ]+, Large Course$/ })).toBeAttached()
  await expect(page.getByRole('button', { name: 'Season test: Season 1, Large Course', exact: true })).toBeAttached()
  await expect(page.getByRole('button', { name: 'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked' })).toBeAttached()
  await expect(page.getByRole('group', { name: 'Seasons remote' })).toHaveCount(0)
})

test('a click on a desk folder flies to it, and the sample campus stays put: it has no episode pages', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked', exact: true }).click()
  await settled(page)
  await expect(map(page)).toHaveAttribute('data-focus', 'ai-engineering/large-course/desks/s1/s1-e4/sheet')
  await expect(crumbs(page)).toHaveText('Campus / AI Engineering / Large Course / Your desk / S1 E4')
  await expect(page).toHaveURL(/\/demo$/)
})

test("the season test and the final exam open from the teacher's desk", async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'Season test: Season 1, Large Course', exact: true }).click()
  await settled(page)
  await expect(crumbs(page)).toHaveText("Campus / AI Engineering / Large Course / Teacher's desk / Season test")
  await page.getByRole('button', { name: 'Final exam: Large Course', exact: true }).click()
  await settled(page)
  await expect(map(page)).toHaveAttribute('data-focus', 'ai-engineering/large-course/teacher/final')
  await expect(crumbs(page)).toHaveText("Campus / AI Engineering / Large Course / Teacher's desk / Final exam")
})

test('the TA cubicle says it is coming soon', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'TA: opening soon, Large Course' }).click()
  await expect(page.getByRole('status', { name: 'Announcements' })).toContainText('coming soon')
})

test('the breadcrumb follows the camera after a drag', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await expect(crumbs(page)).toHaveText('Campus / AI Engineering / Large Course')
  const box = (await map(page).boundingBox())!
  await page.mouse.move(box.x + 640, box.y + 380)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++) await page.mouse.move(box.x + 640 - i * 60, box.y + 380 + i * 30)
  await page.mouse.up()
  // The school frame is now the yard rect, so the old 20 step drag ends behind the yard; 6 steps leave the Large Course hall and stay over the yard.
  await expect(crumbs(page)).toHaveText('Campus / AI Engineering')
  await expect(crumbs(page)).not.toContainText('Large Course')
})

// AC5: every place a pointer can pick, the keyboard can reach, and it has one name.
test('Tab reaches every school, every planned school\'s site and the slabs of Mathematics, each once, with its name, and no boat, bus or other scenery', async ({ page }) => {
  const want = [...campusCatalogue.schools.map((s) => `School: ${s.title}`), ...planFor(campusCatalogue).sites.map((s) => `Planned school: ${s.title} (${s.code}), ${s.n} courses planned`), 'Mathematics: 9 more courses planned']
  await page.getByRole('button', { name: 'Whole campus', exact: true }).focus()
  const seen: string[] = []
  for (let i = 0; i < 400; i++) {
    await page.keyboard.press('Tab')
    const at = await page.evaluate(() => {
      const el = document.activeElement
      const inMap = !!el?.closest('[aria-label="Campus map"]')
      return { inMap, name: el?.getAttribute('aria-label') ?? '', role: el?.getAttribute('role') ?? '', id: el?.getAttribute('data-id') ?? '' }
    })
    if (!at.inMap) {
      if (seen.length > 0) break
      continue
    }
    // Everything the keyboard stops on in the map is a named button.
    expect([at.role, at.name !== ''], at.id).toEqual(['button', true])
    expect(at.id).not.toMatch(/^(bus-|sail-boat-|row-boat-|fishing-boat-|ferry-|tree\/|buoy\/|pier\/|coast\/|crust|quay|land|breakwater\/|mainland\/|waves|lighthouse|roads\/|trunk\/|ring\/)/)
    seen.push(at.name)
  }
  for (const name of want) expect(seen.filter((n) => n === name), name).toHaveLength(1)
  expect(new Set(seen).size, 'no name is met twice').toBe(seen.length)
})

test('Enter on a planned school\'s site flies to it and says it is not open yet; its name holds the title drawn beside it', async ({ page }) => {
  const site = page.getByRole('button', { name: 'Planned school: Machine Learning (ML), 5 courses planned', exact: true })
  await site.focus()
  await page.keyboard.press('Enter')
  await settled(page)
  await expect(page.getByRole('status', { name: 'Announcements' })).toHaveText('Planned school: Machine Learning (ML), 5 courses planned: not open yet')
  await expect(map(page)).toHaveAttribute('data-focus', 'plot:1')
  await expect(map(page).locator('.labels .lbl-plot').first()).toHaveText('Machine Learning')
})

test('no button on the map holds painted words: they are drawn beside it, hidden from assistive technology', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  const r = await page.evaluate(() => {
    const texts = [...document.querySelectorAll('.iso svg text[class^="t-"]')]
    return { painted: texts.length, inside: texts.filter((t) => t.closest('[role="button"]')).length, exposed: texts.filter((t) => !t.closest('[aria-hidden="true"]')).length }
  })
  expect(r.painted).toBeGreaterThan(20)
  expect([r.inside, r.exposed]).toEqual([0, 0])
})

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('Pause motion stops every boat and bus where it is, and pressing it again lets them run', async ({ page }) => {
    const state = () =>
      page.evaluate(() => {
        const movers = [...document.querySelectorAll('.iso svg .mover')]
        return { n: movers.length, states: [...new Set(movers.map((m) => getComputedStyle(m).animationPlayState))], names: [...new Set(movers.map((m) => getComputedStyle(m).animationName))] }
      })
    expect(await state()).toEqual({ n: 32, states: ['running'], names: ['mover-run'] })
    const toggle = page.getByRole('button', { name: 'Pause motion', exact: true })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.focus()
    await page.keyboard.press('Space')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(map(page)).toHaveAttribute('data-motion', 'paused')
    expect(await state()).toEqual({ n: 32, states: ['paused'], names: ['mover-run'] })
    // Stopped where it is: no boat or bus moves between two looks. A pause lands on the frame after it is
    // asked for and the mover drifts until then, so the first look waits for that frame. A machine under
    // load can take the first look before it: 2 of 25 runs moved 0.06 px (LLS-45).
    await page.waitForFunction(() => {
      const runs = [...document.querySelectorAll('.iso svg .mover')].flatMap((m) => m.getAnimations())
      return runs.length === 32 && runs.every((r) => r.playState === 'paused' && !r.pending)
    }) // rule: pause-settled-before-look
    const where = () => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.iso svg .mover')].map((m) => m.getBoundingClientRect())))
    const a = await where()
    await page.waitForTimeout(400)
    expect(await where()).toBe(a)
    await toggle.click()
    await expect(map(page)).toHaveAttribute('data-motion', 'running')
    expect((await state()).states).toEqual(['running'])
  })
})

test('with reduced motion nothing moves and there is no Pause motion toggle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pause motion' })).toHaveCount(0)
  expect(await page.locator('.iso svg .mover').count()).toBe(0)
  expect(await page.locator('.iso svg [data-id^="bus-"]').count()).toBe(4)
})
