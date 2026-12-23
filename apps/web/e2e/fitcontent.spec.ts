import { campusCatalogue } from '../src/iso/campusFixture'
import { frameCam } from '../src/iso/camera'
import { screenBounds } from '../src/iso/iso'
import { buildCampusLayout, WALL_H } from '../src/iso/layout'
import { ISLAND_TOP, tileBounds } from '../src/iso/pieces/ground/island'
import { expect, map, settled, test } from './fixtures'

// The Whole campus view frames the campus as built: every island that stands, and no empty plot (LLS-163;
// backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Zoom bands and labels"), fitted to their bounds on
// screen, and not the long run of the trunk roads past the last slot. The zoom floor keeps the full frame, plots included.
const layout = buildCampusLayout(campusCatalogue)
// Worked out here from the islands, not read from the campus target, so a frame that drifts fails.
const rects = layout.islands.filter((i) => i.kind !== 'plot').map((i) => {
  const b = tileBounds(i.tiles)
  // With the height of what stands on the island top, as the frame is boxed.
  return screenBounds({ x: b.x0, y: b.y0, z: 0, w: b.x1 - b.x0, d: b.y1 - b.y0, h: ISLAND_TOP + WALL_H })
})
const x0 = Math.min(...rects.map((r) => r.x))
const y0 = Math.min(...rects.map((r) => r.y))
const content = { x: x0, y: y0, w: Math.max(...rects.map((r) => r.x + r.w)) - x0, h: Math.max(...rects.map((r) => r.y + r.h)) - y0 }

test('the content is much smaller than the reach of the trunk roads', () => {
  const half = layout.network.half
  const trunks = screenBounds({ x: -half, y: -half, z: 0, w: 2 * half, d: 2 * half, h: 0 })
  expect(layout.islands.filter((i) => i.kind === 'plot')).toHaveLength(8)
  expect(content.w).toBeLessThan(0.8 * trunks.w)
  expect(content.h).toBeLessThan(0.8 * trunks.h)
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
