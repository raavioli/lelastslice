import { campusCatalogue, campusDone } from '../src/iso/campusFixture'
import { planFor } from '../src/iso/planFixture'
import { buildCampusLayout } from '../src/iso/layout'
import { buildWorld } from '../src/iso/world'
import { expectNoSeriousViolations, scan } from './axe'
import { expect, map, settled, test, win } from './fixtures'

// The ground slice (LLS-171 slice 3; backlog/docs/specs, "The campus ground: flags, pond and shadows"): the plaza and the footpath are laid in
// stone flags, a pond lies beside the Meditation Room with reeds and a duck, and one shadow sheet lies under everything that stands. All of it is
// scenery: no role, no tab stop, no name. On /demo, at a desktop and a phone.
const SIZES = [[1280, 800], [390, 844]] as const
const SCENERY = '[data-id="pond"], [data-id="shadows"], [data-id^="reeds/"], [data-id^="duck/"]'

// The primary items of the far band world, as life.spec.ts builds them.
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

      test('far band: the pond, one shadow polygon at 0.2 and flags on the plaza and the footpath; the reeds and the duck come with the near band', async ({ page }) => {
        const m = map(page)
        await expect(m).toHaveAttribute('data-band', 'far')
        await expect(m.locator('[data-id="pond"]')).toHaveCount(1)
        await expect(m.locator('[data-id="shadows"]')).toHaveCount(1)
        await expect(m.locator('[data-id="shadows"] polygon')).toHaveCount(1)
        await expect(m.locator('[data-id="shadows"] polygon')).toHaveAttribute('fill-opacity', '0.2')
        for (const id of ['plaza', 'paths']) {
          const fill = await m.locator(`[data-id="${id}"] polygon`).first().getAttribute('fill')
          expect(fill, id).toMatch(/^url\(#pat-grid-/)
          const patternId = fill!.slice('url(#'.length, -1)
          expect(await page.locator(`pattern[id="${patternId}"]`).count(), `${id} pattern is in the map`).toBe(1)
        }
        await expect(m.locator('[data-id^="reeds/"]')).toHaveCount(0)
        await expect(m.locator('[data-id="duck/1"]')).toHaveCount(0)
        const box = (await m.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        for (let i = 0; i < 8 && (await m.getAttribute('data-band')) !== 'near'; i++) {
          await page.mouse.wheel(0, -300)
          await settled(page)
        }
        await expect(m).toHaveAttribute('data-band', 'near')
        await expect(m.locator('[data-id^="reeds/"]')).toHaveCount(3)
        await expect(m.locator('[data-id="duck/1"]')).toHaveClass(/mover/)
        expect(await m.locator('[data-id="duck/1"]').evaluate((e) => getComputedStyle(e).animationName)).toBe('mover-run')
      })

      test('has no serious or critical accessibility violation', async ({ page }) => {
        await scan(page)
        await expectNoSeriousViolations(page, { label: `/demo, the ground slice, motion on, ${w} by ${h}`, campus: 'demo' })
      })
    })

    test.describe('with reduced motion', () => {
      test.beforeEach(async ({ page, errors }) => {
        void errors
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.goto('/demo')
        await expect(map(page)).toBeVisible()
      })

      test('near band: no mover, the duck is still in the map, and the picture holds still', async ({ page }) => {
        const m = map(page)
        const box = (await m.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        for (let i = 0; i < 8 && (await m.getAttribute('data-band')) !== 'near'; i++) {
          await page.mouse.wheel(0, -300)
          await settled(page)
        }
        await expect(m).toHaveAttribute('data-band', 'near')
        await expect(m.locator('.mover')).toHaveCount(0)
        await expect(m.locator('[data-id="duck/1"]')).toHaveCount(1)
        await settled(page)
        // The wheel's own settle (160 ms) picks the planned site under the middle of a phone's view as the focus, which draws it selected:
        // wait until data-focus reads the same twice, 200 ms apart, so the settle has run whatever it picked.
        let last: string | null = null
        await expect.poll(async () => {
          const now = await m.getAttribute('data-focus')
          const same = now === last
          last = now
          return same
        }, { message: 'data-focus settles', intervals: [200] }).toBe(true)
        const a = await m.screenshot()
        await page.waitForTimeout(600)
        const b = await m.screenshot()
        expect(a.equals(b)).toBe(true)
      })

      test('is scenery only: no role, no tab stop, no name, no pointer; the buttons are the primary items; a click still lands in the shadow sheet', async ({ page }) => {
        const m = map(page)
        const check = async () => {
          const odd = await m.locator(SCENERY).evaluateAll((els) => els.filter((e) => e.hasAttribute('role') || e.hasAttribute('tabindex') || e.hasAttribute('aria-label') || getComputedStyle(e).pointerEvents !== 'none').map((e) => e.getAttribute('data-id')))
          expect(odd).toEqual([])
        }
        await check()
        expect(await m.locator(SCENERY).count()).toBeGreaterThanOrEqual(2)
        expect(await m.locator('[role="button"]').count()).toBe(PRIMARY)
        const box = (await m.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        for (let i = 0; i < 8 && (await m.getAttribute('data-band')) !== 'near'; i++) {
          await page.mouse.wheel(0, -300)
          await settled(page)
        }
        await expect(m).toHaveAttribute('data-band', 'near')
        expect(await m.locator(SCENERY).count()).toBeGreaterThanOrEqual(6)
        await check()
        // The click lands when the place opens (the map remounts at the whole campus, as life.spec.ts notes), so the page is the result to read.
        await page.getByRole('button', { name: 'Pizza Center', exact: true }).click()
        await expect(page).toHaveURL(/\/place\/pizza$/)
        await expect(win(page, 'Pizza Center')).toBeVisible()
      })

      test('has no serious or critical accessibility violation', async ({ page }) => {
        await scan(page)
        await expectNoSeriousViolations(page, { label: `/demo, the ground slice, reduced motion, ${w} by ${h}`, campus: 'demo' })
      })
    })
  })
}
