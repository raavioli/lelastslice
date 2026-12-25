// The product page in the Pizza Center (docs/specs/product-page.md): the six sections, the real counts and links, the
// Start here pop up, and the founder's shots. Served with the real courses, at a desktop and a phone width.
import { mkdirSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expectNoSeriousViolations } from './axe'
import { NOT_ADVERTISED } from '../src/product/curriculum'
import { FEATURED_COURSE } from '../src/product/live'
import { PLAN } from '../src/product/plan'
import { WELCOME_KEY } from '../src/product/welcome'
import { expect, realCatalogue, serveRealCourses, test, win } from './fixtures'

const HEADINGS = ['Le Last Slice', 'The university', 'Inside every lesson', 'How to start', 'What is coming', 'Tell us what you think']
const course = () => {
  const school = realCatalogue().schools.find((s) => s.courses.some((c) => c.slug === FEATURED_COURSE))!
  const c = school.courses.find((x) => x.slug === FEATURED_COURSE)!
  const seasons = c.seasons.filter((s) => s.episodes.length > 0)
  return { school, course: c, seasons, episodes: seasons.flatMap((s) => s.episodes) }
}
const liveEpisodes = () =>
  realCatalogue()
    .schools.flatMap((s) => s.courses)
    .filter((c) => !NOT_ADVERTISED.has(c.slug))
    .reduce((n, c) => n + c.seasons.reduce((m, s) => m + s.episodes.length, 0), 0)
// The advertised courses with an episode a visitor can open, and how many of them the plan does not list.
const liveCourses = () =>
  realCatalogue()
    .schools.flatMap((s) => s.courses)
    .filter((c) => !NOT_ADVERTISED.has(c.slug) && c.seasons.some((s) => s.episodes.length > 0))
const outsidePlan = () => liveCourses().filter((c) => !/^[A-Z]+ \d{3}: /.test(c.title)).length
const planCourses = () => PLAN.flatMap((s) => s.courses).length
const openEverySchool = (page: Page) => win(page, 'Pizza Center').locator('.pp-school details').evaluateAll((all) => all.forEach((d) => ((d as HTMLDetailsElement).open = true)))
const popup = (page: Page) => page.getByRole('dialog', { name: 'Start here' })
const lecture = () => {
  const c = course()
  return `/course/${c.school.slug}/${c.course.slug}/${c.episodes[0]!.slug}/lecture`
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
    })

    test('1: opens the Pizza Center window with the six headings, and does not scroll sideways, also with every school opened', async ({ page }) => {
      await page.goto('/place/pizza')
      const w = win(page, 'Pizza Center')
      await expect(w).toBeVisible()
      await expect(w.getByRole('heading', { level: 3 })).toHaveText(HEADINGS)
      const sideways = async () => {
        const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
        expect(scroll).toBeLessThanOrEqual(inner!)
        const [body, client] = await w.locator('.win-body').evaluate((el) => [el.scrollWidth, el.clientWidth])
        expect(body).toBeLessThanOrEqual(client!)
      }
      if (size.width === 390) expect((await w.boundingBox())!.width).toBe(390)
      await sideways()
      await openEverySchool(page)
      await sideways()
    })

    test('1b: the first screen holds the lead, the how line, both counts and the whole Start button, before any scroll', async ({ page }) => {
      await page.goto('/place/pizza')
      const w = win(page, 'Pizza Center')
      await expect(w.getByRole('link', { name: 'Start the first lesson' }).first()).toBeVisible()
      const body = (await w.locator('.win-body').boundingBox())!
      expect(await w.locator('.win-body').evaluate((el) => el.scrollTop)).toBe(0)
      for (const selector of ['.pp-lead', '.pp-how', '.pp-counts li:nth-child(1)', '.pp-counts li:nth-child(2)', '.pp-hero .pp-go']) {
        const box = (await w.locator(selector).first().boundingBox())!
        expect(box.y, selector).toBeGreaterThanOrEqual(body.y)
        expect(box.y + box.height, selector).toBeLessThanOrEqual(body.y + body.height) // rule: first-screen-holds-the-hero
      }
    })

    test('1d: every school summary keeps its triangle on the first line, with the strip beside it', async ({ page }) => {
      await page.goto('/place/pizza')
      const w = win(page, 'Pizza Center')
      await expect(w.getByRole('link', { name: 'Start the first lesson' }).first()).toBeVisible()
      const rows = await w.locator('.pp-school summary').evaluateAll((all) =>
        all.map((el) => {
          const strip = el.querySelector('.pp-strip')!.getBoundingClientRect()
          const text = el.querySelector('.pp-summary > span:last-child')!.getClientRects()[0]!
          const style = getComputedStyle(el)
          return { name: el.textContent, offset: strip.top - el.getBoundingClientRect().top, textBeside: text.left >= strip.right - 1 && text.top < strip.bottom, marker: style.listStyleType, display: style.display }
        }),
      )
      // One row for each rendered school block: the plan's eight, and a block of its own for a live course the plan does not list.
      expect(rows).toHaveLength(await w.locator('.pp-school').count())
      expect(rows.length).toBeGreaterThanOrEqual(PLAN.length)
      for (const r of rows) {
        expect(r.offset, `${r.name}: strip top below the first line`).toBeLessThan(16) // rule: summary-triangle-on-first-line
        expect(r.textBeside, `${r.name}: text starts beside the strip, on its line`).toBe(true) // rule: summary-text-on-first-line
        expect(r.marker, `${r.name}: marker`).not.toBe('none') // rule: summary-keeps-marker
        expect(r.display, `${r.name}: display`).toBe('list-item')
      }
    })

    test('1c: the page is at most 4000 px tall with the default folds', async ({ page }) => {
      await page.goto('/place/pizza')
      const w = win(page, 'Pizza Center')
      await expect(w.getByRole('link', { name: 'Start the first lesson' }).first()).toBeVisible()
      const height = (await w.locator('.product-page').boundingBox())!.height
      console.log(`product page height at ${size.name}: ${Math.round(height)} px`)
      expect(height).toBeLessThanOrEqual(4000) // rule: page-height-at-most-4000
    })

    test('2: the Start link opens the Lecture of the first episode', async ({ page }) => {
      const c = course()
      await page.goto('/place/pizza')
      await win(page, 'Pizza Center').getByRole('link', { name: 'Start the first lesson' }).first().click()
      await expect(page).toHaveURL(lecture())
      await expect(win(page, 'Lecture')).toBeVisible()
    })

    test('3: the open counts equal the real catalogue, the plan has every tile, the MATH 101 tile opens its Roadmap, and Tab never lands in a planned tile across the whole open university', async ({ page }) => {
      await page.goto('/place/pizza')
      const w = win(page, 'Pizza Center')
      await expect(w.locator('.pp-counts li').first()).toHaveText(new RegExp(`^Open now: ${liveCourses().length} courses?, ${liveEpisodes()} episodes?\\.$`))
      await expect(w.locator('.pp-counts li').nth(1)).toHaveText(`The plan: ${planCourses()} courses in ${PLAN.length} schools.`)
      await expect(w.locator('li.pp-tile')).toHaveCount(planCourses() + outsidePlan())
      await expect(w.locator('li.pp-tile-planned a')).toHaveCount(0)
      await expect(w.getByText('Sample')).toHaveCount(0)
      // Every school opened, so all 66 planned tiles are crossed: Tab from the first summary through the whole university until
      // focus leaves it, and it never lands inside a planned tile.
      await openEverySchool(page)
      await expect(w.locator('.pp-school details[open]')).toHaveCount(PLAN.length)
      await w.locator('.pp-school summary').first().focus()
      let left = false
      let stops = 0
      for (let i = 0; i < 40 && !left; i += 1) {
        await page.keyboard.press('Tab')
        stops = i + 1
        const where = await page.evaluate(() => ({ inPlanned: !!document.activeElement?.closest('li.pp-tile-planned'), inPlan: !!document.activeElement?.closest('section[aria-labelledby="pp-plan"]') }))
        expect(where.inPlanned, `Tab stop ${i + 1} is inside a planned tile`).toBe(false) // rule: tab-never-in-planned-tile
        left = !where.inPlan
      }
      expect(left, 'focus left the university within 40 Tab presses').toBe(true)
      console.log(`Tab stops to leave the university at ${size.name}: ${stops}`)
      await w.getByRole('link', { name: 'Maths for AI, the essentials' }).click()
      await expect(page).toHaveURL(`/course/${course().school.slug}/${FEATURED_COURSE}`)
    })

    test('8: no serious accessibility violation on the page', async ({ page }) => {
      await page.goto('/place/pizza')
      // The cards come from the catalogue; scan once they are there.
      await expect(win(page, 'Pizza Center').getByRole('link', { name: 'Start the first lesson' }).first()).toBeVisible()
      await expectNoSeriousViolations(page, { label: `/place/pizza at ${size.name}`, campus: 'live' })
      await openEverySchool(page)
      await expectNoSeriousViolations(page, { label: `/place/pizza at ${size.name}, every school open`, campus: 'live' })
    })

    test('9: saves the founder shots when SHOTS_DIR is set', async ({ page }) => {
      test.skip(!process.env.SHOTS_DIR, 'set SHOTS_DIR to save the founder shots')
      mkdirSync(process.env.SHOTS_DIR!, { recursive: true })
      await page.goto('/place/pizza')
      const w = win(page, 'Pizza Center')
      await expect(w.getByRole('link', { name: 'Start the first lesson' }).first()).toBeVisible()
      // Every picture and font on the page, so each shot shows each card and not a blank where one has not loaded yet.
      await page.evaluate(async () => {
        for (const img of Array.from(document.images)) img.loading = 'eager'
        await Promise.all(Array.from(document.images).map((i) => i.decode()))
        await document.fonts.ready
      })
      // The founder's view: Mathematics (open by default) and one planned school, Machine Learning.
      await w.locator('.pp-school', { has: page.getByRole('heading', { name: 'Machine Learning', level: 4 }) }).locator('summary').click()
      if (size.width === 1280) await w.screenshot({ path: `${process.env.SHOTS_DIR}/product-page-window-1280.png` })
      if (size.width === 1280) await w.getByRole('button', { name: /maximi[sz]e/i }).click()
      // As tall as the page is, so the window shows all of it at once: the window fits the viewport.
      const body = w.locator('.win-body')
      const tall = await body.evaluate((el) => el.scrollHeight)
      await page.setViewportSize({ width: size.width, height: tall + 260 })
      await expect.poll(() => body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0)
      await page.screenshot({ path: `${process.env.SHOTS_DIR}/product-page-${size.name}.png`, fullPage: true })
    })
  })
}

for (const size of SIZES) {
  test.describe(`the Start here pop up at ${size.name}`, () => {
    test.use({ firstVisit: true, viewport: { width: size.width, height: size.height } })
    test.beforeEach(async ({ page, errors }) => {
      void errors
      await serveRealCourses(page)
    })

    test('4: shows on / with focus on the main button and the campus inert; the main button lands on the first lecture; a reload of / has no pop up', async ({ page }) => {
      await page.goto('/')
      await expect(popup(page)).toBeVisible()
      await expect(popup(page).getByRole('link', { name: 'Start the first lesson' })).toBeFocused()
      expect(await page.evaluate(() => document.querySelector('dialog.start-here')!.matches(':modal'))).toBe(true)
      await popup(page).getByRole('link', { name: 'Start the first lesson' }).click()
      await expect(page).toHaveURL(lecture())
      await expect(win(page, 'Lecture')).toBeVisible()
      await page.goto('/')
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
      await expect(popup(page)).toHaveCount(0)
    })

    test('4b: See what is inside opens the Pizza Center and keeps the key', async ({ page }) => {
      await page.goto('/')
      await popup(page).getByRole('link', { name: 'See what is inside' }).click()
      await expect(page).toHaveURL(/\/place\/pizza$/)
      await expect(win(page, 'Pizza Center')).toBeVisible()
      // The page sets the same key on render, so the unit test in StartHere.test.tsx is the real proof the pop up keeps it.
      expect(await page.evaluate((k) => localStorage.getItem(k), WELCOME_KEY)).toBe('seen')
    })

    test('5: Escape closes it, focus is on the campus map, and a reload shows no pop up', async ({ page }) => {
      await page.goto('/')
      await expect(popup(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(popup(page)).toHaveCount(0)
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeFocused()
      // A second Escape closes nothing by mistake.
      await page.keyboard.press('Escape')
      await expect(page).toHaveURL(/\/$/)
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
      await page.reload()
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
      await expect(popup(page)).toHaveCount(0)
    })

    test('5b: Close closes it and puts focus on the campus map', async ({ page }) => {
      await page.goto('/')
      await popup(page).getByRole('button', { name: 'Close' }).click()
      await expect(popup(page)).toHaveCount(0)
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeFocused()
    })

    test('5c: a press on the backdrop does not close it', async ({ page }) => {
      await page.goto('/')
      await expect(popup(page)).toBeVisible()
      await page.mouse.click(5, 5)
      await expect(popup(page)).toBeVisible()
    })

    test('6: a lecture address and /demo show no pop up', async ({ page }) => {
      await page.goto(lecture())
      await expect(win(page, 'Lecture')).toBeVisible()
      await expect(popup(page)).toHaveCount(0)
      await page.goto('/demo')
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
      await expect(popup(page)).toHaveCount(0)
    })

    test('7: the pop up fits the viewport with all three controls in view', async ({ page }) => {
      await page.goto('/')
      await expect(popup(page)).toBeVisible()
      const box = (await popup(page).boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(size.width)
      expect(box.y + box.height).toBeLessThanOrEqual(size.height)
      await expect(popup(page).getByRole('link', { name: 'Start the first lesson' })).toBeInViewport({ ratio: 1 })
      await expect(popup(page).getByRole('link', { name: 'See what is inside' })).toBeInViewport({ ratio: 1 })
      await expect(popup(page).getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
    })

    test('5d: after Close with the mouse the parked map draws no outline, and the next Tab still shows a ring', async ({ page }) => {
      await page.goto('/')
      await expect(popup(page)).toBeVisible()
      await popup(page).getByRole('button', { name: 'Close' }).click()
      const map = page.getByRole('group', { name: 'Campus map' })
      await expect(map).toBeFocused()
      const outline = await map.evaluate((el) => getComputedStyle(el).outlineStyle)
      expect(outline).toBe('none') // rule: parked-map-focus-draws-no-outline
      await page.keyboard.press('Tab')
      await expect(page.locator('.iso .focus-mark')).toBeVisible()
    })

    test('8: no serious accessibility violation on / with the pop up open', async ({ page }) => {
      await page.goto('/')
      await expect(popup(page)).toBeVisible()
      await expectNoSeriousViolations(page, { label: `/ with the Start here pop up at ${size.name}`, campus: 'live' })
    })

    test('9: saves the founder shot of / with the pop up when SHOTS_DIR is set', async ({ page }) => {
      test.skip(!process.env.SHOTS_DIR, 'set SHOTS_DIR to save the founder shots')
      mkdirSync(process.env.SHOTS_DIR!, { recursive: true })
      await page.goto('/')
      await expect(popup(page)).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `${process.env.SHOTS_DIR}/start-here-${size.name}.png` })
    })
  })
}

test.describe('the Start here pop up at 1280, its actions', () => {
  test.use({ firstVisit: true, viewport: { width: 1280, height: 800 } })
  test.beforeEach(async ({ page, errors }) => {
    void errors
    await serveRealCourses(page)
  })

  test('the three actions sit on one row', async ({ page }) => {
    await page.goto('/')
    await expect(popup(page)).toBeVisible()
    const start = (await popup(page).getByRole('link', { name: 'Start the first lesson' }).boundingBox())!
    const close = (await popup(page).getByRole('button', { name: 'Close' }).boundingBox())!
    expect(close.y).toBeLessThan(start.y + start.height) // rule: start-here-actions-on-one-row-at-desktop
  })
})

test.describe('the Start here pop up, once', () => {
  test.use({ firstVisit: true })
  test.beforeEach(async ({ page, errors }) => {
    void errors
    await serveRealCourses(page)
  })

  test('the pop up stays away once the page was opened from its building', async ({ page }) => {
    await page.goto('/place/pizza')
    await expect(win(page, 'Pizza Center')).toBeVisible()
    await page.getByRole('button', { name: 'Close Pizza Center' }).click()
    await expect(popup(page)).toHaveCount(0)
    await page.goto('/')
    await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
    await expect(popup(page)).toHaveCount(0)
    expect(await page.evaluate((key) => window.localStorage.getItem(key), WELCOME_KEY)).toBe('seen')
  })

  test('pressing the map to drag it with a window open does not stop Escape handing focus back to the building', async ({ page }) => {
    await page.goto('/')
    // "Close" gives the map focus and a tabindex; focus moving on to the building takes the tabindex away again.
    await popup(page).getByRole('button', { name: 'Close' }).click()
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
})
