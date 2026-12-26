import { campusCatalogue, campusDone } from '../src/iso/campusFixture'
import { planFor } from '../src/iso/planFixture'
import { buildCampusLayout } from '../src/iso/layout'
import { buildWorld } from '../src/iso/world'
import { expectNoSeriousViolations, scan } from './axe'
import { expect, map, settled, test, win } from './fixtures'

// The life layer (LLS-171 slice 2; backlog/docs/specs, "The campus life layer"): people, scooters, vans, gulls and smoke move on the map, and
// seats, lamps, crates and people standing show near. All of it is scenery: no role, no tab stop, no name. On /demo, at a desktop and a phone.
const SIZES = [[1280, 800], [390, 844]] as const
const LIFE = ['walker/1', 'scooter/out', 'van/supply', 'gull/1', 'smoke/puff-1', 'paths']
const LIFE_ID = '[data-id^="walker/"], [data-id^="stander/"], [data-id^="scooter/"], [data-id^="van/"], [data-id^="gull/"], [data-id^="smoke/"], [data-id^="seat/"], [data-id^="crates/"], [data-id^="lamp-"], [data-id="paths"]'

// The primary items of the far band world, as peninsula.spec.ts builds them.
const FOLDERS = { 'ai-engineering/large-course': [{ episode: 's1-e4', part: 'handout' as const }, { episode: 's1-e4', part: 'deck' as const }] }
const far = buildWorld(campusCatalogue, buildCampusLayout(campusCatalogue, undefined, planFor(campusCatalogue)), {}, campusDone, { band: 'far', folders: FOLDERS })
const PRIMARY = far.items.filter((i) => i.primary && i.hit).length

for (const [w, h] of SIZES) {
  test.describe(`${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } })

    test.describe('with motion', () => {
      test.use({ reducedMotion: 'no-preference' })
      test.beforeEach(async ({ page, errors }) => {
        void errors
        await page.goto('/demo')
        await expect(map(page)).toBeVisible()
      })

      test('draws one of each kind of life in the far band, every mover runs, and the seats come with the near band', async ({ page }) => {
        const m = map(page)
        await expect(m).toHaveAttribute('data-band', 'far')
        for (const id of LIFE) await expect(m.locator(`[data-id="${id}"]`), id).toHaveCount(1)
        const runs = await page.evaluate(() => [...document.querySelectorAll('.iso svg .mover')].map((e) => getComputedStyle(e).animationName))
        expect(runs.length).toBeGreaterThan(0)
        expect(new Set(runs)).toEqual(new Set(['mover-run']))
        await expect(m.locator('[data-id^="seat/"]')).toHaveCount(0)
        const box = (await m.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        for (let i = 0; i < 8 && (await m.getAttribute('data-band')) !== 'near'; i++) {
          await page.mouse.wheel(0, -300)
          await settled(page)
        }
        await expect(m).toHaveAttribute('data-band', 'near')
        await expect(m.locator('[data-id^="seat/"]')).toHaveCount(7)
      })

      test('crossing a zoom band keeps a mover running where its place in the painter order is unchanged, and restarts one that is re-inserted', async ({ page }) => {
        // The movers whose place among the shared items changes between the bands are re-inserted by React and start their walk again;
        // walker/1 is the control that is not. The set is pinned in world.test.ts.
        const m = map(page)
        const start = (id: string) => m.locator(`[data-id="${id}"]`).evaluate((e) => e.getAnimations()[0]!.startTime as number)
        const ids = ['walker/1', 'walker/2', 'gull/3']
        // A pending animation has no start time yet: wait until none is pending, so the control cannot read a null.
        await page.waitForFunction(() => [...document.querySelectorAll('.iso svg .mover')].flatMap((e) => e.getAnimations()).every((a) => !a.pending))
        const before: Record<string, number> = {}
        for (const id of ids) before[id] = await start(id)
        expect(before['walker/1'], 'the control has started').not.toBeNull()
        const box = (await m.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        for (let i = 0; i < 8 && (await m.getAttribute('data-band')) !== 'near'; i++) {
          await page.mouse.wheel(0, -300)
          await settled(page)
        }
        await expect(m).toHaveAttribute('data-band', 'near')
        expect(await start('walker/1'), 'the control keeps its start').toBe(before['walker/1'])
        expect(await start('walker/2'), 'walker/2 is re-inserted').not.toBe(before['walker/2'])
        await page.waitForFunction(() => [...document.querySelectorAll('.iso svg .mover')].flatMap((e) => e.getAnimations()).every((a) => !a.pending))
        const near3 = await start('gull/3')
        for (let i = 0; i < 8 && (await m.getAttribute('data-band')) !== 'far'; i++) {
          await page.mouse.wheel(0, 300)
          await settled(page)
        }
        await expect(m).toHaveAttribute('data-band', 'far')
        await page.waitForFunction(() => [...document.querySelectorAll('.iso svg .mover')].flatMap((e) => e.getAnimations()).every((a) => !a.pending))
        expect(await start('walker/1'), 'the control keeps its start').toBe(before['walker/1'])
        expect(await start('gull/3'), 'gull/3 is re-inserted on the way back').not.toBe(near3)
      })

      test('starts the smoke puffs out of step: the first at 0s, the second with a negative delay', async ({ page }) => {
        const delay = (id: string) => map(page).locator(`[data-id="${id}"]`).evaluate((e) => getComputedStyle(e).animationDelay)
        expect(await delay('smoke/puff-1')).toBe('0s')
        expect(parseFloat(await delay('smoke/puff-2'))).toBeLessThan(0)
      })

      test('Pause motion pauses every mover', async ({ page }) => {
        await page.getByRole('button', { name: 'Pause motion', exact: true }).click()
        await expect(map(page)).toHaveAttribute('data-motion', 'paused')
        const states = await page.evaluate(() => [...new Set([...document.querySelectorAll('.iso svg .mover')].map((e) => getComputedStyle(e).animationPlayState))])
        expect(states).toEqual(['paused'])
      })

      test('has no serious or critical accessibility violation', async ({ page }) => {
        await scan(page)
        await expectNoSeriousViolations(page, { label: `/demo, the life layer, motion on, ${w} by ${h}`, campus: 'demo' })
      })
    })

    test.describe('with reduced motion', () => {
      test.beforeEach(async ({ page, errors }) => {
        void errors
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.goto('/demo')
        await expect(map(page)).toBeVisible()
      })

      test('has no mover, keeps the people and the smoke in the map, and the picture holds still', async ({ page }) => {
        const m = map(page)
        await expect(m.locator('.mover')).toHaveCount(0)
        await expect(m.locator('[data-id="walker/1"]')).toHaveCount(1)
        await expect(m.locator('[data-id="smoke/puff-3"]')).toHaveCount(1)
        await settled(page)
        const a = await m.screenshot()
        await page.waitForTimeout(600)
        const b = await m.screenshot()
        expect(a.equals(b)).toBe(true)
      })

      test('is scenery only: no role, no tab stop, no name; the buttons are the primary items; a click still lands', async ({ page }) => {
        const m = map(page)
        const odd = await m.locator(LIFE_ID).evaluateAll((els) => els.filter((e) => e.hasAttribute('role') || e.hasAttribute('tabindex') || e.hasAttribute('aria-label')).map((e) => e.getAttribute('data-id')))
        expect(odd).toEqual([])
        expect(await m.locator(LIFE_ID).count()).toBeGreaterThan(0)
        expect(await m.locator('[role="button"]').count()).toBe(PRIMARY)
        // The near detail too: the seats, the people standing, the crates and the lamps are in the DOM only in the near band.
        const box = (await m.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        for (let i = 0; i < 8 && (await m.getAttribute('data-band')) !== 'near'; i++) {
          await page.mouse.wheel(0, -300)
          await settled(page)
        }
        await expect(m).toHaveAttribute('data-band', 'near')
        await expect(m.locator('[data-id^="seat/"]')).toHaveCount(7)
        const nearOdd = await m.locator(LIFE_ID).evaluateAll((els) => els.filter((e) => e.hasAttribute('role') || e.hasAttribute('tabindex') || e.hasAttribute('aria-label')).map((e) => e.getAttribute('data-id')))
        expect(nearOdd).toEqual([])
        // The click lands when the place opens: the Pizza Center button flies the camera there and opens its page (/place/pizza), which
        // remounts the map at the whole campus. So the map's own data-focus is a passing state, not a result to read; the page is.
        await page.getByRole('button', { name: 'Pizza Center', exact: true }).click()
        await expect(page).toHaveURL(/\/place\/pizza$/)
        await expect(win(page, 'Pizza Center')).toBeVisible()
      })

      test('has no serious or critical accessibility violation', async ({ page }) => {
        await scan(page)
        await expectNoSeriousViolations(page, { label: `/demo, the life layer, reduced motion, ${w} by ${h}`, campus: 'demo' })
      })
    })
  })
}
