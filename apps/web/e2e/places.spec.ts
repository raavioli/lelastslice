import { campusCatalogue, campusDone } from '../src/iso/campusFixture'
import { frameCam } from '../src/iso/camera'
import { project } from '../src/iso/iso'
import { buildCampusLayout } from '../src/iso/layout'
import { PLACES } from '../src/iso/placeSpecs'
import { buildWorld } from '../src/iso/world'
import { expect, map, settled, test, win } from './fixtures'

const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)

test.describe('the campus amenities', () => {
  test.beforeEach(async ({ page, errors }) => {
    void errors
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
  })

  test('are labelled buttons, each reached once by the Tab key, in the same order as the other buildings', async ({ page }) => {
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    const names: string[] = []
    await page.getByRole('button', { name: 'Whole campus' }).focus()
    for (let i = 0; i < 300; i++) {
      await page.keyboard.press('Tab')
      const name = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')
      if (name !== '' && names.includes(name)) break // the walk has come all the way round
      names.push(name)
    }
    for (const p of PLACES) expect(names.filter((n) => n === p.title), p.title).toHaveLength(1)
    expect(names).toContain("Registrar's Office")
    expect(names.some((n) => n.startsWith('Course: '))).toBe(true)
  })

  for (const p of PLACES) {
    test.describe(p.title, () => {
      test('opens from the keyboard at its own address; Escape closes it', async ({ page }) => {
        const b = page.getByRole('button', { name: p.title, exact: true })
        await expect(b).toHaveCount(1)
        await b.focus()
        await page.keyboard.press('Enter')
        await expect(page).toHaveURL(new RegExp(`/place/${p.id}$`))
        const w = win(page, p.title)
        await expect(w).toBeVisible()
        await expect(w.getByText(p.blurb)).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(w).toHaveCount(0)
        await expect(page).toHaveURL(/\/demo$|\/$/)
      })

      test('opens from a click on the building itself', async ({ page }) => {
        await settled(page)
        const stage = (await page.locator('.iso .stage').boundingBox())!
        const cam = frameCam(world.targets.get('campus')!.frame, stage.width, stage.height, 1)
        // A point on the place itself: its name stands above it now, so the click goes to the named part of the drawing.
        const top = world.items.find((i) => i.hit === p.id && i.primary)!.box
        const q = project(top.x + top.w / 2, top.y + (top.d * 3) / 4, top.z + top.h / 2)
        const x = (q.x - cam.cx) * cam.s + stage.width / 2
        const y = (q.y - cam.cy) * cam.s + stage.height / 2
        expect(x > 0 && x < stage.width && y > 0 && y < stage.height, 'on screen').toBe(true)
        await page.mouse.click(stage.x + x, stage.y + y)
        await expect(page).toHaveURL(new RegExp(`/place/${p.id}$`))
        await expect(win(page, p.title)).toBeVisible()
      })

      test('opens from its address (the deep link)', async ({ page }) => {
        await page.goto(`/place/${p.id}`)
        await expect(win(page, p.title)).toBeVisible()
        await expect(win(page, p.title).getByText(p.blurb)).toBeVisible()
        await expect(map(page)).toBeVisible()
      })
    })
  }

  test('is a full width sheet on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/place/library')
    const w = win(page, 'Library')
    await expect(w).toBeVisible()
    const box = (await w.boundingBox())!
    expect(Math.round(box.width)).toBe(390)
    await expect(w.getByText(PLACES[0]!.blurb)).toBeVisible()
  })
})

test.describe('the Meditation Room breath', () => {
  test('runs a guided breath at its address, phase by phase, and Escape closes it', async ({ page, errors }) => {
    void errors
    await page.clock.install()
    await page.goto('/place/meditation')
    const w = win(page, 'Meditation Room')
    await expect(w).toBeVisible()
    await expect(w.getByText('Coming soon')).toHaveCount(0)
    await w.getByRole('button', { name: 'Start' }).click()
    const phase = w.getByRole('status')
    await expect(phase).toHaveText('Breathe in')
    await expect(w.getByTestId('breath-circle')).toHaveAttribute('data-phase', 'in')
    await page.clock.runFor(4000)
    await expect(phase).toHaveText('Hold')
    await page.clock.runFor(4000)
    await expect(phase).toHaveText('Breathe out')
    await page.keyboard.press('Escape')
    await expect(w).toHaveCount(0)
  })

  test('with reduced motion there is no circle, only the word and a countdown', async ({ page, errors }) => {
    void errors
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    await page.goto('/place/meditation')
    const w = win(page, 'Meditation Room')
    await w.getByRole('button', { name: 'Start' }).click()
    await expect(w.getByTestId('breath-circle')).toHaveCount(0)
    await expect(w.getByTestId('breath-count')).toHaveText('4')
    await page.clock.runFor(1000)
    await expect(w.getByTestId('breath-count')).toHaveText('3')
    await w.getByRole('button', { name: 'Stop' }).click()
    await expect(w.getByRole('status')).toHaveText('Stopped. Start again whenever you like.')
  })
})
