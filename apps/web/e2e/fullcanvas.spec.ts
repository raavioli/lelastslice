import type { Page } from '@playwright/test'
import { expect, map, settled, test } from './fixtures'

// The map is grass from edge to edge: no bare paper anywhere in the map frame,
// at the whole campus view, at any common window size, and while the camera
// pans and zooms within its limits.
const PAPER = [0xf8, 0xf0, 0xdf] // --paper, design/tokens.css

// What lies at a grid of points over the map frame, two ways: the element that
// answers a hit test (it must be part of the picture, not the bare svg), and the
// pixel actually painted (it must not be paper). The frame is inset by 6 pixels:
// the stage sits at a fractional offset under the toolbar, so a capture of its
// very edge blends in the toolbar's paper.
const INSET = 6
async function bare(page: Page): Promise<{ structural: string[]; pixels: string[]; points: number; judged: number }> {
  const b = (await page.locator('.iso .stage').boundingBox())!
  const box = { x: b.x + INSET, y: b.y + INSET, width: b.width - 2 * INSET, height: b.height - 2 * INSET }
  const shot = (await page.screenshot({ clip: box })).toString('base64')
  // The backdrop takes no pointer events (a click goes through to the map), so for the hit test let it answer.
  const probe = await page.addStyleTag({ content: '.iso svg [data-id="backdrop"], .iso svg [data-id^="far-jungle"] { pointer-events: all !important }' })
  const result = await page.evaluate(
    async ({ box, shot, paper }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${shot}`
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const ratio = img.width / box.width
      const svg = document.querySelector('.iso svg')!
      const structural: string[] = []
      const pixels: string[] = []
      let points = 0
      let judged = 0
      const labels = [...svg.querySelectorAll('.labels text')].map((t) => t.getBoundingClientRect())
      const cols = 24
      const rows = 24
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const x = (i / (cols - 1)) * (box.width - 1)
          const y = (j / (rows - 1)) * (box.height - 1)
          points++
          const el = document.elementFromPoint(box.x + x, box.y + y)
          if (!el || el === svg || !svg.contains(el)) structural.push(`${Math.round(x)},${Math.round(y)}: ${el?.tagName ?? 'none'}`)
          // The pixel check is about the ground itself. A point over content (a building, a sign) or under a label's paper coloured halo may
          // legitimately paint a paper tone, and a font renders its edges differently on every platform, so only open ground is judged.
          const id = el?.closest('[data-id]')?.getAttribute('data-id') ?? ''
          const open = el === svg || id === 'backdrop' || id === 'ground' || id.startsWith('far-jungle') || id.startsWith('tree-')
          const px = box.x + x
          const py = box.y + y
          if (!open || labels.some((l) => px > l.left - 6 && px < l.right + 6 && py > l.top - 6 && py < l.bottom + 6)) continue
          judged++
          const [r, g, bl] = ctx.getImageData(Math.round(x * ratio), Math.round(y * ratio), 1, 1).data
          if (Math.abs(r! - paper[0]!) <= 3 && Math.abs(g! - paper[1]!) <= 3 && Math.abs(bl! - paper[2]!) <= 3) pixels.push(`${Math.round(x)},${Math.round(y)}: rgb(${r},${g},${bl})`)
        }
      }
      return { structural, pixels, points, judged }
    },
    { box, shot, paper: PAPER },
  )
  await probe.evaluate((el) => (el as Element).remove())
  return result
}

// A pan or zoom settles 160 ms later, when the breadcrumb follows the camera and
// the toolbar may change height; the stage shifts with it. Look once it has stopped.
async function quiet(page: Page) {
  await page.waitForTimeout(250)
  let last = ''
  await expect
    .poll(async () => {
      const now = JSON.stringify(await page.locator('.iso .stage').boundingBox())
      const same = now === last
      last = now
      return same
    })
    .toBe(true)
}

async function expectFull(page: Page, what: string) {
  await quiet(page)
  const r = await bare(page)
  expect(r.points).toBe(24 * 24)
  expect(r.judged, 'points whose pixel was judged').toBeGreaterThan(24 * 24 * 0.3)
  expect(r.structural, `${what}: points answered by the bare svg, not the picture`).toEqual([])
  expect(r.pixels, `${what}: paper coloured pixels`).toEqual([])
}

const SIZES = [[1280, 800], [390, 844], [1920, 1080], [768, 1024], [1024, 600], [2560, 1080], [360, 640]] as const

for (const [w, h] of SIZES) {
  test(`${w}x${h}: the whole campus view is grass edge to edge`, async ({ page, errors }) => {
    void errors
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
    await page.getByRole('button', { name: 'Whole campus', exact: true }).click()
    await settled(page)
    await expectFull(page, 'whole campus')
  })
}

test('1280x800: the map stays grass after zooming out to the limit and dragging far in every direction', async ({ page, errors }) => {
  void errors
  await page.goto('/demo')
  const m = map(page)
  await expect(m).toBeVisible()
  const b = (await m.boundingBox())!
  const cx = b.x + b.width / 2
  const cy = b.y + b.height / 2
  await page.mouse.move(cx, cy)
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 400) // zoom out until the floor stops it
  await expectFull(page, 'zoomed out')
  for (const [dx, dy] of [[-2000, -1500], [2000, 1500], [-2000, 1500], [2000, -1500]] as const) {
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx + dx, cy + dy, { steps: 12 })
    await page.mouse.up()
    await expectFull(page, `dragged ${dx},${dy}`)
  }
  await page.mouse.wheel(0, -1500) // and in again at the far corner
  await expectFull(page, 'zoomed back in at the edge')
})

// The negative control: with the backdrop gone the same check must fail, or it proves nothing.
test('control: without the backdrop the check finds bare points', async ({ page, errors }) => {
  void errors
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  await page.addStyleTag({ content: '[data-id="backdrop"], [data-id^="far-jungle"] { display: none }' })
  const r = await bare(page)
  expect(r.structural.length, 'points answered by the bare svg').toBeGreaterThan(50)
  // The bare svg lets the stage's own paper show, and the pixel check sees it.
  expect(r.pixels.length, 'paper coloured pixels').toBeGreaterThan(50)
})

// A tree is scenery: its crown can stand over the front of a building or a lawn,
// and a click there must reach what lies beneath.
test('a click on a building or lawn under a tree crown still reaches it', async ({ page, errors }) => {
  void errors
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  // Find points where a tree is painted over something clickable, looking through the trees.
  const style = await page.addStyleTag({ content: '[data-id^="tree-"], [data-id^="tree-"] * { pointer-events: none !important }' })
  const spots = await page.evaluate(() => {
    const out: { x: number; y: number }[] = []
    for (const t of document.querySelectorAll('.iso svg g[data-id^="tree-"]')) {
      const r = t.getBoundingClientRect()
      for (let i = 1; i < 6; i++) {
        for (let j = 1; j < 6; j++) {
          const x = r.x + (r.width * i) / 6
          const y = r.y + (r.height * j) / 6
          if (y < 110 || y > 750) continue
          const under = document.elementFromPoint(x, y)?.closest('.hit')
          if (under && !out.some((o) => Math.abs(o.x - x) < 2 && Math.abs(o.y - y) < 2)) out.push({ x, y })
        }
      }
    }
    return out
  })
  await style.evaluate((el) => (el as Element).remove())
  expect(spots.length, 'places where a tree is painted over something clickable').toBeGreaterThan(0)
  const at = spots[0]!
  await expect(map(page)).toHaveAttribute('data-focus', 'campus')
  await page.mouse.click(at.x, at.y)
  await expect(map(page)).not.toHaveAttribute('data-focus', 'campus')
})

test('trees and the far jungle take no pointer events', async ({ page, errors }) => {
  void errors
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  const bad = await page.evaluate(() => {
    const out: string[] = []
    for (const t of document.querySelectorAll('.iso svg [data-id^="tree-"], .iso svg [data-id^="far-jungle"]')) {
      if (getComputedStyle(t).pointerEvents !== 'none') out.push(t.getAttribute('data-id')!)
    }
    return out
  })
  expect(bad).toEqual([])
})
