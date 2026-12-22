// The product page in the Pizza Center (docs/specs/product-page.md): the five sections, the real counts and links, the
// first visit note, and the founder's shots. Served with the real courses, at a desktop and a phone width.
import { mkdirSync } from 'node:fs'
import { expectNoSeriousViolations } from './axe'
import { FEATURED_COURSE } from '../src/product/live'
import { WELCOME_KEY } from '../src/product/welcome'
import { expect, realCatalogue, serveRealCourses, test, win } from './fixtures'
import { serveTests } from './serveTests'

const HEADINGS = ['Le Last Slice', 'On the counter today', 'Out of the oven', 'Where the shop is going', 'Tell us what you think']
const course = () => {
  const school = realCatalogue().schools.find((s) => s.courses.some((c) => c.slug === FEATURED_COURSE))!
  const c = school.courses.find((x) => x.slug === FEATURED_COURSE)!
  const seasons = c.seasons.filter((s) => s.episodes.length > 0)
  return { school, course: c, seasons, episodes: seasons.flatMap((s) => s.episodes) }
}
const SIZES = [
  { name: '1280', width: 1280, height: 800 },
  { name: '390', width: 390, height: 844 },
]

for (const size of SIZES) {
  test.describe(`the product page at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } })
    test.beforeEach(async ({ page, errors }) => {
      void errors
      await serveRealCourses(page)
      await serveTests(page)
    })

    test('1: opens the Pizza Center window with the five headings, and does not scroll sideways', async ({ page }) => {
      await page.goto('/place/pizza')
      const w = win(page, 'Pizza Center')
      await expect(w).toBeVisible()
      await expect(w.getByRole('heading', { level: 3 })).toHaveText(HEADINGS)
      if (size.width === 390) {
        expect((await w.boundingBox())!.width).toBe(390)
        const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
        expect(scroll).toBeLessThanOrEqual(inner!)
        const [body, client] = await w.locator('.win-body').evaluate((el) => [el.scrollWidth, el.clientWidth])
        expect(body).toBeLessThanOrEqual(client!)
      }
    })

    test('2: the Lecture card opens the Lecture of the first episode, and the test card the season test', async ({ page }) => {
      const c = course()
      await page.goto('/place/pizza')
      await win(page, 'Pizza Center').getByRole('link', { name: 'Open the Lecture' }).click()
      await expect(page).toHaveURL(`/course/${c.school.slug}/${c.course.slug}/${c.episodes[0]!.slug}/lecture`)
      await expect(win(page, `Lecture: ${c.episodes[0]!.title}`)).toBeVisible()
      await page.goto('/place/pizza')
      await win(page, 'Pizza Center').getByRole('link', { name: 'Open the test' }).click()
      await expect(page).toHaveURL(`/course/${c.school.slug}/${c.course.slug}/seasons/${c.seasons[0]!.slug}/test`)
      await expect(win(page, `Season test: ${c.seasons[0]!.title}`)).toBeVisible()
    })

    test('3: the count shown equals the count of the real catalogue', async ({ page }) => {
      const c = course()
      await page.goto('/place/pizza')
      const sentence = `${c.course.title} has ${c.episodes.length} episode${c.episodes.length === 1 ? '' : 's'} out of the oven, in ${c.seasons.length} season${c.seasons.length === 1 ? '' : 's'}`
      await expect(win(page, 'Pizza Center').getByText(sentence)).toBeVisible()
    })

    test('5: no serious accessibility violation on the page', async ({ page }) => {
      await page.goto('/place/pizza')
      // The cards come from the catalogue; scan once they are there.
      await expect(win(page, 'Pizza Center').getByRole('link', { name: /Open the Lecture$/ })).toBeVisible()
      await expectNoSeriousViolations(page, { label: `/place/pizza at ${size.name}`, campus: 'live' })
    })

    test('6: saves the founder shots when SHOTS_DIR is set', async ({ page }) => {
      test.skip(!process.env.SHOTS_DIR, 'set SHOTS_DIR to save the founder shots')
      mkdirSync(process.env.SHOTS_DIR!, { recursive: true })
      await page.goto('/place/pizza')
      const w = win(page, 'Pizza Center')
      await expect(w.getByRole('link', { name: /Open the Lecture$/ })).toBeVisible()
      if (size.width === 1280) await w.getByRole('button', { name: /maximi[sz]e/i }).click()
      // Every picture on the page, so the shot shows each card and not a blank where one has not loaded yet.
      await page.evaluate(async () => {
        for (const img of Array.from(document.images)) img.loading = 'eager'
        await Promise.all(Array.from(document.images).map((i) => i.decode()))
      })
      // As tall as the page is, so the window shows all of it at once: the window fits the viewport.
      const body = w.locator('.win-body')
      const tall = await body.evaluate((el) => el.scrollHeight)
      await page.setViewportSize({ width: size.width, height: tall + 260 })
      await expect.poll(() => body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
      await page.screenshot({ path: `${process.env.SHOTS_DIR}/product-page-${size.name}.png`, fullPage: true })
    })
  })
}

test.describe('the first visit note', () => {
  test.use({ firstVisit: true })
  test.beforeEach(async ({ page, errors }) => {
    void errors
    await serveRealCourses(page)
  })

  test('4: shows on /, "Take me there" lands on the page, and a reload of / has no note', async ({ page }) => {
    await page.goto('/')
    const note = page.getByRole('complementary', { name: 'Welcome' })
    await expect(note).toBeVisible()
    await note.getByRole('link', { name: 'Take me there' }).click()
    await expect(page).toHaveURL(/\/place\/pizza$/)
    await expect(win(page, 'Pizza Center')).toBeVisible()
    await page.goto('/')
    await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
    await expect(page.getByRole('complementary', { name: 'Welcome' })).toHaveCount(0)
  })

  test('1: the note stays away once the page was opened from its building', async ({ page }) => {
    await page.goto('/place/pizza')
    await expect(win(page, 'Pizza Center')).toBeVisible()
    await page.getByRole('button', { name: 'Close Pizza Center' }).click()
    await expect(page.getByRole('complementary', { name: 'Welcome' })).toHaveCount(0)
    await page.goto('/')
    await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
    await expect(page.getByRole('complementary', { name: 'Welcome' })).toHaveCount(0)
    expect(await page.evaluate((key) => window.localStorage.getItem(key), WELCOME_KEY)).toBe('seen')
  })

  test('"Not now" puts focus on the campus map', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('complementary', { name: 'Welcome' }).getByRole('button', { name: 'Not now' }).click()
    await expect(page.getByRole('group', { name: 'Campus map' })).toBeFocused()
    await expect(page.getByRole('complementary', { name: 'Welcome' })).toHaveCount(0)
  })

  test('pressing the map to drag it with a window open does not stop Escape handing focus back to the building', async ({ page }) => {
    await page.goto('/')
    // "Not now" gives the map focus and a tabindex; focus moving on to the building takes the tabindex away again.
    await page.getByRole('complementary', { name: 'Welcome' }).getByRole('button', { name: 'Not now' }).click()
    await expect(page.getByRole('group', { name: 'Campus map' })).toBeFocused()
    const building = page.getByRole('button', { name: 'Pizza Center', exact: true })
    await building.focus()
    await expect(page.getByRole('group', { name: 'Campus map' })).not.toHaveAttribute('tabindex', /.*/)
    await page.keyboard.press('Enter')
    await expect(win(page, 'Pizza Center')).toBeVisible()
    // A drag on the map, away from the window: a press that would focus the map if it could take focus.
    const stage = (await page.locator('.iso .stage').boundingBox())!
    await page.mouse.move(stage.x + stage.width - 60, stage.y + stage.height - 60)
    await page.mouse.down()
    await page.mouse.move(stage.x + stage.width - 120, stage.y + stage.height - 100, { steps: 4 })
    await page.mouse.up()
    await page.keyboard.press('Escape')
    await expect(win(page, 'Pizza Center')).toHaveCount(0)
    await expect(building).toBeFocused()
  })

  test('5: no serious accessibility violation on / with the note showing', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('complementary', { name: 'Welcome' })).toBeVisible()
    await expectNoSeriousViolations(page, { label: '/ with the first visit note', campus: 'live' })
  })
})

for (const size of SIZES) {
  test.describe(`the first visit note at ${size.name}`, () => {
    test.use({ firstVisit: true, viewport: { width: size.width, height: size.height } })

    test('the note overlaps no toolbar button and not the breadcrumb', async ({ page, errors }) => {
      void errors
      await serveRealCourses(page)
      await page.goto('/')
      const note = page.getByRole('complementary', { name: 'Welcome' })
      await expect(note).toBeVisible()
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
      const box = (await note.boundingBox())!
      const bar = [page.getByRole('button', { name: 'Back out' }), page.getByRole('button', { name: 'Whole campus' }), page.getByRole('button', { name: /pause motion|play motion/i }), page.getByRole('navigation', { name: 'Breadcrumb' })]
      for (const item of bar) {
        const b = (await item.boundingBox())!
        const apart = box.y + box.height <= b.y || b.y + b.height <= box.y || box.x + box.width <= b.x || b.x + b.width <= box.x
        expect(apart, `the note ${JSON.stringify(box)} against ${JSON.stringify(b)}`).toBe(true)
      }
    })

    test('6: saves the founder shot of / with the note showing when SHOTS_DIR is set', async ({ page, errors }) => {
      void errors
      test.skip(!process.env.SHOTS_DIR, 'set SHOTS_DIR to save the founder shots')
      await serveRealCourses(page)
      mkdirSync(process.env.SHOTS_DIR!, { recursive: true })
      await page.goto('/')
      await expect(page.getByRole('complementary', { name: 'Welcome' })).toBeVisible()
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `${process.env.SHOTS_DIR}/note-${size.name}.png` })
    })
  })
}

// The tray of minimised windows stands at the foot of the map too (WindowHost): the note must clear its chips. 640 is the
// narrowest width that still has the tray; below it windows are sheets with tabs.
for (const width of [1280, 640]) {
  test.describe(`the first visit note with a minimised window at ${width}`, () => {
    test.use({ firstVisit: true, viewport: { width, height: 800 } })

    test('stands above the tray of several minimised windows', async ({ page, errors }) => {
      void errors
      await serveRealCourses(page)
      const c = course()
      await page.goto(`/course/${c.school.slug}/${c.course.slug}`)
      const minimise = async (name: string | RegExp) => {
        const w = win(page, name)
        await expect(w).toBeVisible()
        await w.getByRole('button', { name: /^Minimise / }).click()
      }
      await minimise(`Roadmap: ${c.course.title}`)
      await page.getByRole('button', { name: "Registrar's Office", exact: true }).click()
      await minimise('Registration')
      // Not the Pizza Center: opening that page is itself the end of the note.
      await page.getByRole('button', { name: 'Coffee Shop', exact: true }).focus() // off screen from here: the keyboard opens it
      await page.keyboard.press('Enter')
      await minimise('Coffee Shop')
      const chips = page.getByRole('toolbar', { name: 'Minimised windows' }).getByRole('button')
      await expect(chips).toHaveCount(3)
      const note = page.getByRole('complementary', { name: 'Welcome' })
      await expect(note).toBeVisible()
      const box = (await note.boundingBox())!
      // Vertical clearance alone, at every width: the tray runs along the foot, so the note must sit wholly above its chips.
      for (const chip of await chips.all()) {
        const b = (await chip.boundingBox())!
        expect(box.y + box.height, `the note ${JSON.stringify(box)} against the tray chip ${JSON.stringify(b)}`).toBeLessThanOrEqual(b.y)
      }
    })
  })
}
