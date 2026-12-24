import type { Page } from '@playwright/test'
import { expect, map, settled, test } from './fixtures'

// The map is sea from edge to edge wherever there is no land: no bare paper
// anywhere in the map frame, at the whole campus view, at any common window
// size, and while the camera pans and zooms within its limits.
const PAPER = [0xf8, 0xf0, 0xdf] // --paper, design/tokens.css

// What lies at a grid of points over the map frame, two ways: the element that
// answers a hit test (it must be part of the picture, not the bare svg), and the
// pixel actually painted (it must not be paper). The frame is inset by 6 pixels:
// the stage sits at a fractional offset under the toolbar, so a capture of its
// very edge blends in the toolbar's paper.
//
// Boats and buses move, and a ferry's cabin is paper coloured by design. A mover
// is part of the picture, as land is, so for the look every mover is held
// where it is (the capture and the hit test then see the same frame) and answers
// the hit test; a point on one is not open sea. `running` counts the movers that
// were not held at the hit test, and must be 0.
const INSET = 6
const HOLD = '.iso svg .mover { animation-play-state: paused !important }' // rule: movers-held-for-the-look
const MOVERS_ANSWER = '.iso svg .mover, .iso svg .mover * { pointer-events: all !important }' // rule: a-mover-is-not-open-sea
async function bare(page: Page): Promise<{ structural: string[]; pixels: string[]; points: number; judged: number; running: number }> {
  const b = (await page.locator('.iso .stage').boundingBox())!
  const box = { x: b.x + INSET, y: b.y + INSET, width: b.width - 2 * INSET, height: b.height - 2 * INSET }
  const hold = await page.addStyleTag({ content: HOLD })
  // A pause lands on the frame after it is asked for (e2e/campus.spec.ts, "Pause motion"); give it two seconds, and let `running` say if it did not.
  await page
    .waitForFunction(() => [...document.querySelectorAll('.iso svg .mover')].flatMap((m) => m.getAnimations()).every((r) => r.playState === 'paused' && !r.pending), undefined, { timeout: 2000 })
    .catch(() => undefined)
  const shot = (await page.screenshot({ clip: box })).toString('base64')
  // The backdrop takes no pointer events (a click goes through to the map), so for the hit test let it answer.
  const probe = await page.addStyleTag({ content: `.iso svg [data-id="backdrop"], .iso svg [data-id="sea-deep"] { pointer-events: all !important } ${MOVERS_ANSWER}` })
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
      const running = [...svg.querySelectorAll('.mover')].flatMap((m) => m.getAnimations()).filter((r) => r.playState !== 'paused' || r.pending).length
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
          // The pixel check is about the sea itself. A point over content (land, a building, a boat) or under a label's paper coloured halo may
          // legitimately paint a paper tone, and a font renders its edges differently on every platform, so only open sea is judged.
          const id = el?.closest('[data-id]')?.getAttribute('data-id') ?? ''
          const open = el === svg || id === 'backdrop' || id === 'sea-deep'
          const px = box.x + x
          const py = box.y + y
          if (!open || labels.some((l) => px > l.left - 6 && px < l.right + 6 && py > l.top - 6 && py < l.bottom + 6)) continue
          judged++
          const [r, g, bl] = ctx.getImageData(Math.round(x * ratio), Math.round(y * ratio), 1, 1).data
          if (Math.abs(r! - paper[0]!) <= 3 && Math.abs(g! - paper[1]!) <= 3 && Math.abs(bl! - paper[2]!) <= 3) pixels.push(`${Math.round(x)},${Math.round(y)}: rgb(${r},${g},${bl})`)
        }
      }
      return { structural, pixels, points, judged, running }
    },
    { box, shot, paper: PAPER },
  )
  await probe.evaluate((el) => (el as Element).remove())
  await hold.evaluate((el) => (el as Element).remove())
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
  expect(r.running, `${what}: movers still running at the look`).toBe(0)
  expect(r.judged, 'points whose pixel was judged').toBeGreaterThan(24 * 24 * 0.2)
  expect(r.structural, `${what}: points answered by the bare svg, not the picture`).toEqual([])
  expect(r.pixels, `${what}: paper coloured pixels`).toEqual([])
}

const SIZES = [[1280, 800], [390, 844], [1920, 1080], [768, 1024], [1024, 600], [2560, 1080], [360, 640]] as const

for (const [w, h] of SIZES) {
  test(`${w}x${h}: the whole campus view is sea and land edge to edge`, async ({ page, errors }) => {
    void errors
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
    await page.getByRole('button', { name: 'Whole campus', exact: true }).click()
    await settled(page)
    await expectFull(page, 'whole campus')
  })
}

test('1280x800: the map stays sea and land after zooming out to the limit and dragging far in every direction', async ({ page, errors }) => {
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
  await page.addStyleTag({ content: '[data-id="backdrop"], [data-id="sea-deep"] { display: none }' })
  const r = await bare(page)
  expect(r.structural.length, 'points answered by the bare svg').toBeGreaterThan(50)
  // The bare svg lets the stage's own paper show, and the pixel check sees it.
  expect(r.pixels.length, 'paper coloured pixels').toBeGreaterThan(50)
})

// The paper coloured pixels of one part of the map frame, as the capture bare() judges holds them: [column, row] in the capture.
async function paperIn(page: Page, box: { x: number; y: number; width: number; height: number }, part: { x: number; y: number; width: number; height: number }): Promise<{ ratio: number; found: [number, number][] }> {
  const shot = (await page.screenshot({ clip: box })).toString('base64')
  return page.evaluate(
    async ({ box, part, shot, paper }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${shot}`
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const ratio = img.width / box.width
      const found: [number, number][] = []
      for (let px = Math.floor((part.x - box.x) * ratio); px <= Math.ceil((part.x + part.width - box.x) * ratio); px++) {
        for (let py = Math.floor((part.y - box.y) * ratio); py <= Math.ceil((part.y + part.height - box.y) * ratio); py++) {
          const [r, g, bl] = ctx.getImageData(px, py, 1, 1).data
          if (Math.abs(r! - paper[0]!) <= 3 && Math.abs(g! - paper[1]!) <= 3 && Math.abs(bl! - paper[2]!) <= 3) found.push([px, py])
        }
      }
      return { ratio, found }
    },
    { box, part, shot, paper: PAPER },
  )
}

// A boat is part of the picture, as land is: the ferry's cabin is paper coloured by design, and when its run
// carries it over a point of the grid, that point is not open sea. The run did carry it there once in a full run
// (LLS-45: "415,440: rgb(245,238,221)" at 1920x1080). Here a ferry is stood with a paper coloured pixel of its cabin
// on a point of the grid, a whole number of pixels from where it was painted, so the pixel is painted the same.
test('1920x1080: a ferry whose paper coloured cabin lies on a point of the grid is not bare paper', async ({ page, errors }) => {
  void errors
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  await page.getByRole('button', { name: 'Whole campus', exact: true }).click()
  await settled(page)
  await quiet(page)
  // Founder ruling of 2026-12-24: at the peninsula's first frame (3.33 px per iso unit at 1920 by 1080) the cabin wall is 29 by 17 px and holds no
  // paper coloured pixel within the tolerance of 3, so the ferry is looked at closer, where it does (22 pixels at 5.17, 167 at 8.03).
  const ferryBox = (await page.locator('.iso svg [data-id="ferry-1"]').boundingBox())!
  await page.mouse.move(ferryBox.x + ferryBox.width / 2, ferryBox.y + ferryBox.height / 2)
  await page.mouse.wheel(0, -200)
  await page.mouse.wheel(0, -200)
  await settled(page)
  await quiet(page)
  const b = (await page.locator('.iso .stage').boundingBox())!
  const box = { x: b.x + INSET, y: b.y + INSET, width: b.width - 2 * INSET, height: b.height - 2 * INSET }
  const FERRY = '.iso svg [data-id="ferry-1"]'
  await page.addStyleTag({ content: `${FERRY} { animation: none !important; opacity: 1 !important; transform: translate(var(--test-x, 0px), var(--test-y, 0px)) !important }` })
  const cabin = await page.evaluate(
    ({ sel, paper }) => {
      const wall = [...document.querySelectorAll<SVGGeometryElement>(`${sel} polygon, ${sel} path`)].find((el) => el.getAttribute('fill')?.toLowerCase() === paper)
      const r = wall?.getBoundingClientRect()
      return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null
    },
    { sel: FERRY, paper: '#f8f0df' },
  )
  expect(cabin, 'the paper coloured wall of the ferry cabin').not.toBeNull()
  const before = await paperIn(page, box, cabin!)
  expect(before.found.length, 'paper coloured pixels of the cabin wall where the ferry stands').toBeGreaterThan(0)
  const [fromX, fromY] = before.found[Math.floor(before.found.length / 2)]!
  // The nearest point of the grid with open sea all round it and no label near, as bare() lays the grid.
  const to = await page.evaluate(
    ({ box, ratio, fromX, fromY }) => {
      const svg = document.querySelector('.iso svg')!
      const labels = [...svg.querySelectorAll('.labels text')].map((t) => t.getBoundingClientRect())
      const open = (x: number, y: number) =>
        [-60, 0, 60].every((dx) => [-60, 0, 60].every((dy) => document.elementFromPoint(x + dx, y + dy) === svg)) &&
        !labels.some((l) => x > l.left - 66 && x < l.right + 66 && y > l.top - 66 && y < l.bottom + 66)
      let best: { x: number; y: number; px: number; py: number; far: number } | null = null
      for (let i = 0; i < 24; i++) {
        for (let j = 0; j < 24; j++) {
          const x = (i / 23) * (box.width - 1)
          const y = (j / 23) * (box.height - 1)
          const px = Math.round(x * ratio)
          const py = Math.round(y * ratio)
          const far = Math.hypot(px - fromX, py - fromY)
          if (far > 80 * ratio && open(box.x + x, box.y + y) && (!best || far < best.far)) best = { x, y, px, py, far }
        }
      }
      return best
    },
    { box, ratio: before.ratio, fromX, fromY },
  )
  expect(to, 'a point of the grid in open sea').not.toBeNull()
  await page.evaluate(
    ({ sel, dx, dy }) => {
      const ferry = document.querySelector<SVGGElement>(sel)!
      const scale = ferry.getScreenCTM()!.a
      ferry.style.setProperty('--test-x', `${dx / scale}px`)
      ferry.style.setProperty('--test-y', `${dy / scale}px`)
    },
    { sel: FERRY, dx: (to!.px - fromX) / before.ratio, dy: (to!.py - fromY) / before.ratio },
  )
  // Proof that the cabin is there now: the very pixel bare() reads for that point is paper coloured.
  const after = await paperIn(page, box, { x: box.x + to!.px / before.ratio, y: box.y + to!.py / before.ratio, width: 0, height: 0 })
  expect(after.found, 'the pixel of the chosen point, with the cabin on it').toContainEqual([to!.px, to!.py])
  const r = await bare(page)
  expect(r.structural).toEqual([])
  expect(r.pixels, `paper coloured pixels, with the ferry cabin on ${Math.round(to!.x)},${Math.round(to!.y)}`).toEqual([])
})

// A tree is scenery: its crown can stand over the front of a hall or over its yard's land,
// and a click there must reach what lies beneath.
test('a click on a hall or a school yard under a tree crown still reaches it', async ({ page, errors }) => {
  void errors
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  // Find points where a tree is painted over something clickable, looking through the trees.
  const style = await page.addStyleTag({ content: '[data-id^="tree/"], [data-id^="tree/"] * { pointer-events: none !important }' })
  const spots = await page.evaluate(() => {
    const out: { x: number; y: number }[] = []
    for (const t of document.querySelectorAll('.iso svg g[data-id^="tree/"]')) {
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

test('scenery takes no pointer events: trees, boats, buses, waves, the coast, the quay, the breakwater, buoys, piers, the road ground and the sea', async ({ page, errors }) => {
  void errors
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  const r = await page.evaluate(() => {
    const bad: string[] = []
    const kinds = new Set<string>()
    const sel = ['tree/', 'bus-', 'sail-boat-', 'row-boat-', 'fishing-boat-', 'ferry-', 'waves', 'coast/', 'crust', 'quay', 'land', 'breakwater/', 'mainland/', 'buoy/', 'pier/', 'roads/ground', 'backdrop', 'sea-deep'].map((p) => `.iso svg [data-id^="${p}"]`).join(', ')
    for (const t of document.querySelectorAll(sel)) {
      kinds.add(t.getAttribute('data-id')!.replace(/[-/].*$/, ''))
      if (getComputedStyle(t).pointerEvents !== 'none') bad.push(t.getAttribute('data-id')!)
    }
    return { bad, kinds: [...kinds].sort() }
  })
  expect(r.kinds).toEqual(['backdrop', 'breakwater', 'buoy', 'bus', 'coast', 'crust', 'ferry', 'fishing', 'land', 'mainland', 'pier', 'quay', 'roads', 'row', 'sail', 'sea', 'tree', 'waves'])
  expect(r.bad).toEqual([])
})
