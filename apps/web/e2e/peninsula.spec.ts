import { campusCatalogue, campusDone } from '../src/iso/campusFixture'
import { planFor } from '../src/iso/planFixture'
import { buildCampusLayout } from '../src/iso/layout'
import { buildWorld } from '../src/iso/world'
import { expectNoSeriousViolations, scan } from './axe'
import { expect, map, settled, test } from './fixtures'

// The one land (LLS-171 slice 1; backlog/docs/specs the peninsula ground): the map draws the peninsula, not islands, and every school and
// plot keeps its click, its keyboard path and its name. On /demo, with reduced motion, at a desktop and at a phone.
const SIZES = [[1280, 800], [390, 844]] as const

// The primary items of the far band world, built from the fixture with the two folders the demo bookmarks (CampusPage.tsx, DEMO_FOLDERS):
// each is one named button in the map.
const FOLDERS = { 'ai-engineering/large-course': [{ episode: 's1-e4', part: 'handout' as const }, { episode: 's1-e4', part: 'deck' as const }] }
const far = buildWorld(campusCatalogue, buildCampusLayout(campusCatalogue, undefined, planFor(campusCatalogue)), {}, campusDone, { band: 'far', folders: FOLDERS })
const PRIMARY = far.items.filter((i) => i.primary && i.hit).length

for (const [w, h] of SIZES) {
  test.describe(`${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } })
    test.beforeEach(async ({ page, errors }) => {
      void errors
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/demo')
      await expect(map(page)).toBeVisible()
    })

    test('draws the peninsula: one land, one coast, one quay, one ferry pier, one breakwater, and no island, shore or bridge', async ({ page }) => {
      const m = map(page)
      await expect(m.locator('[data-id^="island/"]')).toHaveCount(0)
      await expect(m.locator('[data-id^="shore/"]')).toHaveCount(0)
      await expect(m.locator('[data-id*="/span/"]')).toHaveCount(0)
      for (const id of ['land', 'coast/sand', 'quay', 'pier/ferry', 'breakwater/arm-x']) await expect(m.locator(`[data-id="${id}"]`), id).toHaveCount(1)
    })

    test('a click on a school picks it', async ({ page }) => {
      // The middle of a yard is under a hall, which takes the click: click the first point of the school's button that reaches the yard itself.
      const box = (await page.getByRole('button', { name: 'School: Mathematics', exact: true }).boundingBox())!
      const at = await page.evaluate(({ x, y, width, height }) => {
        for (let dy = 0; dy <= height; dy += 4) {
          for (let dx = 0; dx <= width; dx += 4) {
            if (document.elementFromPoint(x + dx, y + dy)?.closest('[data-id]')?.getAttribute('data-id') === 'yard/maths') return { x: x + dx, y: y + dy }
          }
        }
        return null
      }, box)
      expect(at, 'a point of the yard that is bare').not.toBeNull()
      await page.mouse.click(at!.x, at!.y)
      await settled(page)
      await expect(map(page)).toHaveAttribute('data-focus', 'maths')
    })

    test('the keyboard reaches a school and a planned site: Enter on the button picks it', async ({ page }) => {
      const school = page.getByRole('button', { name: 'School: Mathematics', exact: true })
      await school.focus()
      await page.keyboard.press('Enter')
      await settled(page)
      await expect(map(page)).toHaveAttribute('data-focus', 'maths')
      await page.getByRole('button', { name: 'Whole campus', exact: true }).click()
      await settled(page)
      await page.getByRole('button', { name: 'Planned school: Machine Learning (ML), 5 courses planned', exact: true }).focus()
      await page.keyboard.press('Enter')
      await settled(page)
      await expect(map(page)).toHaveAttribute('data-focus', 'plot:1')
    })

    test('every button in the map has a name, and there is one for each primary item of the far band', async ({ page }) => {
      const names = await map(page).locator('[role="button"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
      expect(names.filter((n) => n.trim() === ''), 'buttons with no name').toEqual([])
      expect(names).toHaveLength(PRIMARY)
    })

    test('has no serious or critical accessibility violation', async ({ page }) => {
      const found = await scan(page)
      test.info().annotations.push({ type: 'axe findings', description: String(found.length) })
      await expectNoSeriousViolations(page, { label: `/demo, the peninsula, ${w} by ${h}`, campus: 'demo' })
    })
  })
}
