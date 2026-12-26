import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { parseManifest } from '../src/art/manifest'
import { frameCam } from '../src/iso/camera'
import { campusCatalogue, campusDone } from '../src/iso/campusFixture'
import { project } from '../src/iso/iso'
import { buildCampusLayout } from '../src/iso/layout'
import { buildWorld } from '../src/iso/world'
import { violationsFor } from './axe'
import { expect, map, settled, test, win } from './fixtures'

// LLS-184 (backlog/docs/specs/doc-19, sections 3, 5 and 7): the Stadium drawn by a picture. The art is served from our own stand in fixture, routed
// at /art/ by the test, so no real art is ever in a browser run or its report. Every other spec runs the drawn path: the preview answers
// /art/manifest.json with index.html, which loadArt refuses (not JSON).
const FIXTURE = (f: string) => fileURLToPath(new URL(`../src/art/fixture/${f}`, import.meta.url))
const manifest = JSON.parse(readFileSync(FIXTURE('manifest.json'), 'utf8'))
// An Icograms entry built in memory over the stand in, so the credit link is on the page.
const icograms = { ...manifest, assets: [{ ...manifest.assets[0], licence: 'icograms-basic', nonCommercial: true, source: 'in memory, over the stand in', credit: { name: 'Icograms', href: 'https://icograms.com' } }] }
const asset = { ...parseManifest(manifest)[0]!, url: '/art/stand-in.svg' }
const layout = buildCampusLayout(campusCatalogue)
const picture = buildWorld(campusCatalogue, layout, {}, campusDone, { art: [asset] }).items.find((i) => i.id === 'stadium/picture')!

async function serve(page: Page, m: unknown) {
  await page.route('**/art/manifest.json', (r) => r.fulfill({ json: m }))
  await page.route('**/art/stand-in.svg', (r) => r.fulfill({ path: FIXTURE('stand-in.svg'), contentType: 'image/svg+xml' }))
}

// An iso point to page pixels, at the first frame (whole campus), as places.spec does.
async function pageAt(page: Page, x: number, y: number) {
  const stage = (await page.locator('.iso .stage').boundingBox())!
  const cam = frameCam(buildWorld(campusCatalogue, layout, {}, campusDone).targets.get('campus')!.frame, stage.width, stage.height, 1)
  return { x: stage.x + (x - cam.cx) * cam.s + stage.width / 2, y: stage.y + (y - cam.cy) * cam.s + stage.height / 2 }
}

for (const [vw, vh] of [[1280, 800], [390, 844]] as const) {
  test.describe(`the Stadium as a picture at ${vw} by ${vh}`, () => {
    test.use({ viewport: { width: vw, height: vh } })
    test.beforeEach(async ({ page, errors }) => {
      void errors
      await page.emulateMedia({ reducedMotion: 'reduce' })
    })

    test('is drawn from the art on the first frame, with the credit link on the page', async ({ page }) => {
      await serve(page, icograms)
      // Every value the map's data-art takes from the first node on: the art is loaded before the first render, so it is never 'drawn' and then 'picture'.
      await page.addInitScript(() => {
        const seen: string[] = ((window as unknown as { artSeen: string[] }).artSeen = [])
        new MutationObserver(() => {
          const v = document.querySelector('[aria-label="Campus map"]')?.getAttribute('data-art')
          if (v && !seen.includes(v)) seen.push(v)
        }).observe(document, { subtree: true, childList: true, attributes: true })
      })
      await page.goto('/demo')
      await expect(map(page)).toBeVisible()
      await expect(map(page)).toHaveAttribute('data-art', 'picture')
      expect(await page.evaluate(() => (window as unknown as { artSeen: string[] }).artSeen)).toEqual(['picture'])
      await expect(map(page).locator('image')).toHaveCount(1)
      const link = page.getByRole('link', { name: 'Icograms' })
      await expect(link).toBeVisible()
      await expect(link).toHaveAttribute('href', 'https://icograms.com')
      expect(await link.evaluate((el) => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === el })).toBe(true)
      const b = (await link.boundingBox())!
      expect(b.width).toBeGreaterThanOrEqual(24)
      expect(b.height).toBeGreaterThanOrEqual(24)
    })

    test('opens the Stadium from a click at the middle of its footprint, and not from the image corner outside it', async ({ page }) => {
      await serve(page, manifest)
      await page.goto('/demo')
      await expect(map(page)).toHaveAttribute('data-art', 'picture')
      await settled(page)
      const mid = project(picture.box.x + picture.box.w / 2, picture.box.y + picture.box.d / 2, picture.box.z)
      const [l, t] = (picture.shapes.find((s) => s.kind === 'image')! as { pts: number[] }).pts
      const corner = await pageAt(page, l! + 0.4, t! + 0.4)
      await page.mouse.click(corner.x, corner.y)
      await expect(win(page, 'Stadium')).toHaveCount(0)
      const at = await pageAt(page, mid.x, mid.y)
      await page.mouse.click(at.x, at.y)
      await expect(win(page, 'Stadium')).toBeVisible()
    })

    test('is reached by Tab, and its focus mark frames the footprint hexagon', async ({ page }) => {
      await serve(page, manifest)
      await page.goto('/demo')
      await expect(map(page)).toHaveAttribute('data-art', 'picture')
      await settled(page)
      const button = page.getByRole('button', { name: 'Stadium', exact: true })
      await page.getByRole('button', { name: 'Whole campus' }).focus()
      for (let i = 0; i < 80 && !(await button.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
      await expect(button).toBeFocused()
      const hex = (await button.boundingBox())!
      const ring = (await page.locator('.focus-mark').boundingBox())!
      for (const [a, b] of [[ring.x, hex.x], [ring.y, hex.y], [ring.x + ring.width, hex.x + hex.width], [ring.y + ring.height, hex.y + hex.height]] as const) expect(Math.abs(a - b)).toBeLessThanOrEqual(4)
    })

    test('passes the accessibility scan with the credit on the page', async ({ page }) => {
      await serve(page, icograms)
      await page.goto('/demo')
      await expect(map(page)).toHaveAttribute('data-art', 'picture')
      expect(await violationsFor(page, { label: `/demo with the art at ${vw} by ${vh}`, campus: 'demo' })).toEqual([])
    })

    test('keeps the drawn stadium, with no image and no credit, when /art/ holds nothing', async ({ page }) => {
      await page.goto('/demo')
      await expect(map(page)).toBeVisible()
      await expect(map(page)).toHaveAttribute('data-art', 'drawn')
      await expect(map(page).locator('image')).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Icograms' })).toHaveCount(0)
    })
  })
}
