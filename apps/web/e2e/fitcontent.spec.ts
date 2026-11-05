import { campusCatalogue } from '../src/iso/campusFixture'
import { frameCam } from '../src/iso/camera'
import { screenBounds } from '../src/iso/iso'
import { buildCampusLayout } from '../src/iso/layout'
import { expect, map, settled, test } from './fixtures'

// The Whole campus view frames the campus content (districts, plaza, roads,
// the Registrar and the places), not the wide wild ground round it.
const layout = buildCampusLayout(campusCatalogue)
// Worked out here from the layout, not read from the campus target, so a frame that drifts to the ground fails.
const rects = [layout.plaza, ...layout.districts.map((d) => d.rect), ...layout.parks.map((p) => p.rect), ...layout.civics.map((c) => ({ x0: c.box.x, y0: c.box.y, x1: c.box.x + c.box.w, y1: c.box.y + c.box.d }))]
const x0 = Math.min(...rects.map((r) => r.x0))
const y0 = Math.min(...rects.map((r) => r.y0))
const content = { x: x0, y: y0, z: 0, w: Math.max(...rects.map((r) => r.x1)) - x0, d: Math.max(...rects.map((r) => r.y1)) - y0, h: 6 }

test("the content is much smaller than the ground", () => {
  const c = screenBounds(content)
  const g = screenBounds({ x: layout.ground.x0, y: layout.ground.y0, z: 0, w: layout.ground.x1 - layout.ground.x0, d: layout.ground.y1 - layout.ground.y0, h: 0 })
  expect(c.w).toBeLessThan(0.8 * g.w)
  expect(c.h).toBeLessThan(0.8 * g.h)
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
    const rb = screenBounds(content)
    const px = dim === 'w' ? rb.w * s : rb.h * s
    const of = dim === 'w' ? stage.width : stage.height
    expect(px / of, `${dim} fill`).toBeGreaterThanOrEqual(0.85)
    expect(frameCam(content, stage.width, stage.height, 1).s).toBeCloseTo(s, 1)
  })
}
