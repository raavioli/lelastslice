import type { Page } from '@playwright/test'
import { expect, map, settled, test } from './fixtures'

// LLS-51, the campus focus ring (backlog/docs/specs doc-5, "Keyboard reach and accessible names"): on /demo, at a desktop and at a phone,
// with reduced motion, walk every Tab stop of the map with real Tab presses, whole campus and then inside a hall. At each stop the ring is
// one HTML box over the stage, at least 28 by 28, inside the stage, round the part of the button that is in view, and it passes the pixel bar:
// WCAG 2.4.13 Focus Appearance (AAA), the indicator is at least as large as a 2 CSS pixel perimeter of the button and each of its pixels has
// a contrast of 3 to 1 between focused and unfocused (2.4.7 Focus Visible is the floor). Pixels are counted, never styles: a ring drawn under
// a roof has the right styles and cannot be seen.
const SIZES = [[1280, 800], [390, 844]] as const
const STOPS = 64 // the map's Tab stops at both sizes and in both bands: 58 measured on 240941f (LLS-51 spec), and 6 more with the campus catalogue (LLS-181): 7 planned sites and the slabs of Mathematics stand where the 2 empty plots did
const EDGE = 7 // the ring's halo, its outer ink line included, stays this far inside the stage (focusRing.ts)
const TOL = 0.1 // layout rounds to 1/64 of a pixel

type Box = { x: number; y: number; w: number; h: number }
type Stop = { id: string; visible: boolean; matches: boolean; button: Box; part: Box | null; stage: Box; mark: Box | null; markShown: boolean }

// Where the focused map button, its visible part, the stage and the mark are, in page pixels; null when focus is outside the map.
const readStop = (page: Page): Promise<Stop | null> =>
  page.evaluate(() => {
    const svg = document.querySelector('[aria-label="Campus map"]')!
    const at = document.activeElement
    if (!at || !svg.contains(at) || at === svg) return null
    const box = (r: DOMRect) => ({ x: r.left, y: r.top, w: r.width, h: r.height })
    const stage = document.querySelector('.iso .stage')!.getBoundingClientRect()
    const r = at.getBoundingClientRect()
    const x1 = Math.max(r.left, stage.left)
    const y1 = Math.max(r.top, stage.top)
    const x2 = Math.min(r.right, stage.right)
    const y2 = Math.min(r.bottom, stage.bottom)
    const visible = x2 > x1 && y2 > y1
    const m = document.querySelector<HTMLElement>('.focus-mark')!
    return {
      id: at.getAttribute('data-id') ?? '',
      visible,
      matches: at.matches(':focus-visible'),
      button: box(r),
      part: visible ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : null,
      stage: box(stage),
      mark: box(m.getBoundingClientRect()),
      markShown: !m.hidden && getComputedStyle(m).display !== 'none',
    }
  })

// How many pixels of a clip change by at least 3 to 1 (WCAG relative luminance) between the focused and the blurred page. The two shots
// are decoded in a blank second page with a canvas, as fullcanvas.spec.ts reads pixels; the e2e package has no PNG library.
const contrastPixels = ([a, b]: [string, string]) => {
  const load = (s: string) => new Promise<HTMLImageElement>((done) => { const im = new Image(); im.onload = () => done(im); im.src = `data:image/png;base64,${s}` })
  const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
  return Promise.all([load(a), load(b)]).then(([ia, ib]) => {
    const px = (im: HTMLImageElement) => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d')!; g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data }
    const A = px(ia)
    const B = px(ib)
    const L = (d: Uint8ClampedArray, i: number) => 0.2126 * lin(d[i]!) + 0.7152 * lin(d[i + 1]!) + 0.0722 * lin(d[i + 2]!)
    let n = 0
    for (let i = 0; i < A.length; i += 4) {
      const l1 = L(A, i)
      const l2 = L(B, i)
      if ((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) >= 3) n++
    }
    return n
  })
}

// Shoot the clip with the button focused, blur it, shoot again, focus the same button again, and count the pixels that changed by 3 to 1.
async function changed(page: Page, counter: Page, id: string, around: Box, pad: number, viewport: { width: number; height: number }) {
  const x = Math.max(0, Math.floor(around.x - pad))
  const y = Math.max(0, Math.floor(around.y - pad))
  const clip = { x, y, width: Math.min(Math.ceil(around.w + 2 * pad), viewport.width - x), height: Math.min(Math.ceil(around.h + 2 * pad), viewport.height - y) }
  const on = (await page.screenshot({ clip })).toString('base64')
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  const off = (await page.screenshot({ clip })).toString('base64')
  await page.evaluate((id) => document.querySelector<HTMLElement>(`[aria-label="Campus map"] [data-id="${CSS.escape(id)}"]`)!.focus({ focusVisible: true, preventScroll: true }), id)
  return counter.evaluate(contrastPixels, [on, off] as [string, string])
}

// Walk the map with Tab from "Whole campus" until focus leaves it; each(stop, index) runs at every stop. Returns the stop count.
async function walk(page: Page, each: (s: Stop, i: number) => Promise<void>) {
  await page.getByRole('button', { name: 'Whole campus', exact: true }).focus()
  let n = 0
  for (let guard = 0; guard < 200; guard++) {
    await page.keyboard.press('Tab')
    const s = await readStop(page)
    if (!s) break
    await each(s, n++)
  }
  return n
}

for (const [w, h] of SIZES) {
  test.describe(`${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } })
    let counter: Page
    test.beforeEach(async ({ page, context, errors }) => {
      void errors
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/demo')
      await expect(map(page)).toBeVisible()
      // A desk folder's tooltip would count as changed pixels.
      await page.addStyleTag({ content: '.iso .tip { display: none }' })
      counter = await context.newPage()
      await page.bringToFront()
    })

    for (const band of ['whole campus', 'inside a hall'] as const) {
      test(`${band}: every Tab stop shows a ring of at least 28 by 28 that passes the pixel bar`, async ({ page }) => {
        test.setTimeout(240_000)
        if (band === 'inside a hall') {
          await page.getByRole('button', { name: 'Course: Algebra', exact: true }).focus()
          await page.keyboard.press('Enter')
          await settled(page, 15_000)
          await page.keyboard.press('Escape') // closes the Course window
        }
        // The walk must start in the band it names, or the hall case would pass without the flight into the hall.
        await expect(map(page)).toHaveAttribute('data-band', band === 'inside a hall' ? 'near' : 'far')
        const failures: string[] = []
        let outOfView = 0
        const n = await walk(page, async (s) => {
          if (!s.part) outOfView++
          expect(s.matches, `${s.id} matches :focus-visible after a Tab`).toBe(true)
          expect(s.markShown, `${s.id}: the ring is shown`).toBe(true)
          const m = s.mark!
          expect(m.w, `${s.id}: ring width`).toBeGreaterThanOrEqual(28 - TOL)
          expect(m.h, `${s.id}: ring height`).toBeGreaterThanOrEqual(28 - TOL)
          // The whole ring, its halo included, lies inside the stage.
          expect(m.x, s.id).toBeGreaterThanOrEqual(s.stage.x + EDGE - TOL)
          expect(m.y, s.id).toBeGreaterThanOrEqual(s.stage.y + EDGE - TOL)
          expect(m.x + m.w, s.id).toBeLessThanOrEqual(s.stage.x + s.stage.w - EDGE + TOL)
          expect(m.y + m.h, s.id).toBeLessThanOrEqual(s.stage.y + s.stage.h - EDGE + TOL)
          // The ring holds the part of the button that is in view, less the strip the halo keeps clear at the stage edge.
          if (s.part) {
            const p = s.part
            expect(m.x, `${s.id}: ring left of the button`).toBeLessThanOrEqual(Math.max(p.x, s.stage.x + EDGE) + TOL)
            expect(m.y, `${s.id}: ring above the button`).toBeLessThanOrEqual(Math.max(p.y, s.stage.y + EDGE) + TOL)
            expect(m.x + m.w, `${s.id}: ring right of the button`).toBeGreaterThanOrEqual(Math.min(p.x + p.w, s.stage.x + s.stage.w - EDGE) - TOL)
            expect(m.y + m.h, `${s.id}: ring below the button`).toBeGreaterThanOrEqual(Math.min(p.y + p.h, s.stage.y + s.stage.h - EDGE) - TOL)
          }
          const need = s.part ? Math.ceil(4 * (Math.max(s.part.w, 24) + Math.max(s.part.h, 24))) : 192
          const got = await changed(page, counter, s.id, m, 8, { width: w, height: h })
          if (got < need) failures.push(`${s.id} (${got} of ${need})`)
        })
        expect(n, 'Tab stops in the map').toBe(STOPS)
        // At whole campus every button is in view; inside a hall some are off the stage (measured 42 and 43 at the two sizes).
        if (band === 'inside a hall') expect(outOfView, 'stops out of view inside a hall').toBeGreaterThan(0)
        else expect(outOfView, 'stops out of view at whole campus').toBe(0)
        expect(failures, 'stops whose ring misses the pixel bar').toEqual([])
      })
    }

    // A click focuses a map button without a ring; a key press then makes :focus-visible match on that same focused button, and the ring must follow.
    test('whole campus: a ring appears when a key is pressed on a button that was clicked', async ({ page }) => {
      const b = page.getByRole('button', { name: 'Course: Algebra', exact: true })
      const mark = page.locator('.focus-mark')
      await b.click() // a real mouse click: the button holds focus and the browser draws no ring
      await settled(page, 15_000)
      // The click may start a camera move after data-moving reads false; a move would place the mark by itself and hide what the key does.
      await b.evaluate((el) => new Promise<void>((done) => {
        let last = '', still = 0
        const tick = () => {
          const r = el.getBoundingClientRect()
          const now = `${r.left},${r.top},${r.width},${r.height}`
          still = now === last ? still + 1 : 0
          last = now
          if (still >= 60) done()
          else requestAnimationFrame(tick)
        }
        tick()
      }))
      await expect(b).toBeFocused()
      await expect(mark).toBeHidden()
      await page.keyboard.press('Shift') // a key now makes :focus-visible match on the same focused button
      await expect(mark).toBeVisible()
    })

    // Standing negative control: with the ring removed the same count, over the button's own box, falls below the bar at every stop,
    // so the old recolour of the ink strokes cannot pass for the ring and the test above fails when the ring goes.
    test('whole campus: with the ring removed no Tab stop reaches the pixel bar', async ({ page }) => {
      test.setTimeout(240_000)
      await page.addStyleTag({ content: '.iso .focus-mark { display: none !important }' })
      const reached: string[] = []
      const n = await walk(page, async (s) => {
        expect(s.part, `${s.id} is in view at whole campus zoom`).not.toBeNull()
        const need = Math.ceil(4 * (Math.max(s.part!.w, 24) + Math.max(s.part!.h, 24)))
        const got = await changed(page, counter, s.id, s.part!, 12, { width: w, height: h })
        if (got >= need) reached.push(`${s.id} (${got} of ${need})`)
      })
      expect(n, 'Tab stops in the map').toBe(STOPS)
      expect(reached, 'stops that reach the bar without the ring').toEqual([])
    })
  })
}
