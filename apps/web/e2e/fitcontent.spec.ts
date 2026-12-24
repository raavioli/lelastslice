import { campusCatalogue } from '../src/iso/campusFixture'
import { frameCam } from '../src/iso/camera'
import { screenBounds, type Box3 } from '../src/iso/iso'
import { buildCampusLayout } from '../src/iso/layout'
import { ISLAND_TOP } from '../src/iso/pieces/ground/island'
import { LAND_RING, MAINLAND_Y } from '../src/iso/pieces/ground/land'
import { expect, map, settled, test } from './fixtures'

// The Whole campus view frames the campus as built: the land without the neck and the mainland, and everything that stands (LLS-163, LLS-171;
// backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Zoom bands and labels"), fitted to their bounds on screen. The zoom floor keeps
// the full frame, the mainland included.
const layout = buildCampusLayout(campusCatalogue)
// Worked out here from the land ring and the buildings, not read from the campus target, so a frame that drifts fails.
const point = (p: { x: number; y: number }): Box3 => ({ x: p.x, y: p.y, z: 0, w: 0, d: 0, h: ISLAND_TOP })
const rects = [...LAND_RING.filter((p) => p.y >= MAINLAND_Y).map(point), ...[...layout.buildings, ...layout.civics].map((b) => b.box)].map(screenBounds)
const x0 = Math.min(...rects.map((r) => r.x))
const y0 = Math.min(...rects.map((r) => r.y))
const content = { x: x0, y: y0, w: Math.max(...rects.map((r) => r.x + r.w)) - x0, h: Math.max(...rects.map((r) => r.y + r.h)) - y0 }

test('the content is smaller than the full frame: the neck and the mainland are left out', () => {
  const full = screenBounds(layout.frame)
  expect(layout.plots).toHaveLength(2)
  expect(content.h).toBeLessThan(full.h)
  expect(content.w).toBeLessThan(0.8 * full.w)
})

for (const [w, h, dim] of [[390, 844, 'w'], [1280, 800, 'h']] as const) {
  test(`${w}x${h}: the content fills at least 85% of the map's limiting dimension`, async ({ page, errors }) => {
    void errors
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
    await page.getByRole('button', { name: 'Whole campus', exact: true }).click()
    await settled(page)
    const stage = (await page.locator('.iso .stage').boundingBox())!
    // The scene group's scale gives pixels per iso unit.
    const tf = (await map(page).locator('g[transform]').first().getAttribute('transform'))!
    const s = Number(/scale\(([-\d.]+)\)/.exec(tf)![1])
    const px = dim === 'w' ? content.w * s : content.h * s
    const of = dim === 'w' ? stage.width : stage.height
    expect(px / of, `${dim} fill`).toBeGreaterThanOrEqual(0.85)
    expect(px / of, `${dim} fill`).toBeLessThanOrEqual(1.001)
    expect(frameCam(layout.built, stage.width, stage.height, 1).s).toBeCloseTo(s, 1)
  })
}
