import { TAGLINES } from '../src/tagline'
import { expect, map, test, win } from './fixtures'

// The page clock is fake: the specs move it, never wait on it.
const ROADMAP = 'Roadmap'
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
  const stageTop = (await page.locator('.iso .stage').boundingBox())!.y
  const cx = b.x + b.width / 2
  const cy = b.y + b.height / 2
  // Park the plane right over the building.
  await page.addStyleTag({ content: `.iso .sky-plane { animation: none !important; transform: none !important; left: ${cx - 150}px !important; top: ${cy - 60 - stageTop}px !important; }` })
  const plane = (await page.locator('.sky-plane').boundingBox())!
  expect(plane.x).toBeLessThan(cx)
  expect(plane.x + plane.width).toBeGreaterThan(cx)
  expect(plane.y).toBeLessThan(cy)
  expect(plane.y + plane.height).toBeGreaterThan(cy)
  await page.mouse.click(cx, cy)
  await expect(win(page, ROADMAP)).toBeVisible()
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

test('a floating window stays above the plane: the plane flies under it', async ({ page }) => {
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await page.getByRole('button', { name: 'Course: Large Course', exact: true }).click()
  const w = win(page, ROADMAP)
  await expect(w).toBeVisible()
  await page.clock.runFor(7000)
  await expect(banner(page)).toBeAttached()
  const wb = (await w.boundingBox())!
  const stageTop = (await page.locator('.iso .stage').boundingBox())!.y
  const cx = wb.x + wb.width / 2
  const cy = wb.y + wb.height / 2
  // Park the plane right over the middle of the window.
  await page.addStyleTag({ content: `.iso .sky-plane { animation: none !important; transform: none !important; left: ${cx - 150}px !important; top: ${cy - 60 - stageTop}px !important; }` })
  const plane = (await page.locator('.sky-plane').boundingBox())!
  expect(plane.x).toBeLessThan(cx)
  expect(plane.x + plane.width).toBeGreaterThan(cx)
  expect(plane.y).toBeLessThan(cy)
  expect(plane.y + plane.height).toBeGreaterThan(cy)
  // The plane ignores the pointer, so the hit test alone cannot see stacking: ask the browser which element
  // paints on top among everything under that point, via a probe that is not pointer transparent.
  const onTop = await page.evaluate(
    ([x, y]) => {
      const sky = document.querySelector('.sky-layer') as HTMLElement
      const winEl = document.querySelector('.win') as HTMLElement
      const planeEl = document.querySelector('.sky-plane') as HTMLElement
      sky.style.pointerEvents = 'auto'
      planeEl.style.pointerEvents = 'auto'
      const top = document.elementFromPoint(x!, y!)
      sky.style.pointerEvents = 'none'
      planeEl.style.pointerEvents = 'none'
      return { top: !!top?.closest('.win'), hit: top?.tagName, winZ: getComputedStyle(winEl).zIndex, skyZ: getComputedStyle(sky).zIndex }
    },
    [cx, cy],
  )
  expect(onTop, 'the window is painted above the plane').toMatchObject({ top: true })
})

test('every banner line fits inside the banner and sits centred on it', async ({ page }) => {
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await page.clock.runFor(7000)
  for (const line of TAGLINES) {
    await expect(banner(page)).toHaveText(line)
    const m = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-testid="sky-banner"] text')] as SVGTextContentElement[]
      const paper = document.querySelector('.sky-art path[fill="var(--paper-light)"]') as SVGGraphicsElement
      const pb = paper.getBBox()
      return {
        paper: { x: pb.x, w: pb.width },
        rows: rows.map((r) => {
          const b = r.getBBox()
          return { len: r.getComputedTextLength(), cx: b.x + b.width / 2 }
        }),
      }
    })
    // The paper has a notch on the left, so keep 20 units clear on each side.
    for (const r of m.rows) {
      expect(r.len, `"${line}" row width`).toBeLessThanOrEqual(m.paper.w - 40)
      expect(Math.abs(r.cx - (m.paper.x + m.paper.w / 2)), `"${line}" row centre`).toBeLessThan(10)
    }
    await page.clock.runFor(12000)
    await page.clock.runFor(33000)
  }
})

// Spec: docs/specs/campus-banner.md and decision-52. The plane is clamp(272px, 40cqw, 480px) wide, where
// cqw is the width of the sky layer (the map). The phone and laptop cases sit on the floor and the cap; the
// middle case is the share itself, worked out from the layer the browser drew.
for (const c of [
  { name: 'on a phone (390 by 844) the plane is 272 px wide', viewport: { width: 390, height: 844 }, plane: () => 272 },
  {
    name: 'on a 1000 by 800 screen the plane is 40 in every 100 pixels of the map width',
    viewport: { width: 1000, height: 800 },
    plane: (layer: number) => {
      expect(layer, 'the map must be wide enough that the share, not the floor or the cap, sets the width').toBeGreaterThan(680)
      expect(layer).toBeLessThan(1200)
      return 0.4 * layer
    },
  },
  { name: 'on a laptop (1280 by 800) the plane is 480 px wide', viewport: { width: 1280, height: 800 }, plane: () => 480 },
]) {
  test.describe(c.name, () => {
    test.use({ viewport: c.viewport })

    test('the plane width', async ({ page }) => {
      await page.goto('/')
      await expect(map(page)).toBeVisible()
      await page.clock.runFor(7000)
      await expect(banner(page)).toBeAttached()
      const layer = (await page.getByTestId('sky-layer').boundingBox())!
      const want = c.plane(layer.width)
      const plane = (await page.locator('.sky-plane').boundingBox())!
      expect(Math.abs(plane.width - want), `plane width ${plane.width} against ${want}`).toBeLessThanOrEqual(0.5)
    })
  })
}
