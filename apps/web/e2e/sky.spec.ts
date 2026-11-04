import { TAGLINES } from '../src/tagline'
import { expect, map, test, win } from './fixtures'

// The page clock is fake: the specs move it, never wait on it.
const banner = (page: import('@playwright/test').Page) => page.getByTestId('sky-banner')

test.beforeEach(async ({ page, errors }) => {
  void errors
  await page.clock.install()
})

test('a pass shows the first line, then the next one a cycle later', async ({ page }) => {
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await expect(banner(page)).toHaveCount(0)
  await page.clock.runFor(7000)
  await expect(banner(page)).toHaveText(TAGLINES[0])
  await page.clock.runFor(12000)
  await expect(banner(page)).toHaveCount(0)
  await page.clock.runFor(40000)
  await expect(banner(page)).toHaveText(TAGLINES[1])
})

test('the plane layer ignores the pointer, is hidden from assistive tech and shifts nothing', async ({ page }) => {
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  const stage = page.locator('.iso .stage')
  const before = await stage.boundingBox()
  const toolbar = await page.locator('.iso .toolbar').boundingBox()
  await page.clock.runFor(7000)
  await expect(banner(page)).toBeAttached()
  const layer = page.getByTestId('sky-layer')
  await expect(layer).toHaveAttribute('aria-hidden', 'true')
  expect(await layer.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none')
  expect(await page.locator('.sky-plane').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none')
  expect(await stage.boundingBox()).toEqual(before)
  const plane = (await page.locator('.sky-plane').boundingBox())!
  expect(plane.y).toBeGreaterThanOrEqual(toolbar!.y + toolbar!.height)
})

test('a click on a building under the plane still opens its window', async ({ page }) => {
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await page.clock.runFor(7000)
  await expect(banner(page)).toBeAttached()
  const b = (await page.getByRole('button', { name: 'Course: Large Course', exact: true }).boundingBox())!
  const cx = b.x + b.width / 2
  const cy = b.y + b.height / 2
  // Park the plane right over the building.
  await page.addStyleTag({ content: `.iso .sky-plane { animation: none !important; transform: none !important; left: ${cx - 150}px !important; top: ${cy - 60 - 60}px !important; }` })
  const plane = (await page.locator('.sky-plane').boundingBox())!
  expect(plane.x).toBeLessThan(cx)
  expect(plane.x + plane.width).toBeGreaterThan(cx)
  expect(plane.y).toBeLessThan(cy)
  expect(plane.y + plane.height).toBeGreaterThan(cy)
  await page.mouse.click(cx, cy)
  await expect(win(page, 'Course: Large Course')).toBeVisible()
})

test('a building can still take keyboard focus while the plane is up', async ({ page }) => {
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await page.clock.runFor(7000)
  await expect(banner(page)).toBeAttached()
  const b = page.getByRole('button', { name: 'Course: Large Course', exact: true })
  await b.focus()
  await expect(b).toBeFocused()
})

test('reduced motion: no plane at all', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await page.clock.runFor(120000)
  await expect(page.getByTestId('sky-layer')).toHaveCount(0)
  await expect(banner(page)).toHaveCount(0)
})
