// A visual audit for LLS-163: screenshots of the main pages at a phone and a desktop width, signed out, on the real courses.
// Skipped unless AUDIT_SHOTS names an output folder; a normal e2e run counts it as skipped. Pages and ready locators come from routes-list.ts.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { PAGES } from '../src/episode/pageList'
import { PLACES } from '../src/iso/placeSpecs'
import { NOT_FOUND_PATH } from '../src/routePaths'
import { expect, realCatalogue, serveRealCourses, test } from './fixtures'
import { SCANNED, type Scanned } from './routes-list'
import { serveTests } from './serveTests'

const OUT = process.env.AUDIT_SHOTS
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]

const bySchoolOf = (course: string) => realCatalogue().schools.find((s) => s.courses.some((c) => c.slug === course))!.slug
const home = `/course/${bySchoolOf('math-101')}/math-101`
const find = (url: string): Scanned => {
  const s = SCANNED.find((x) => x.url === url)
  if (!s) throw new Error(`routes-list.ts has no page at ${url}`)
  return s
}
const firstSeasonTest = SCANNED.find((s) => s.route === 'course/:school/:course/seasons/:season/test' && s.url.startsWith(`${home}/`))
if (!firstSeasonTest) throw new Error('no season test for math-101 in routes-list.ts')

const notFound = SCANNED.find((s) => s.route === NOT_FOUND_PATH)
if (!notFound) throw new Error(`no route ${NOT_FOUND_PATH} in routes-list.ts`)

const AUDIT: { slug: string; page: Scanned }[] = [
  { slug: 'campus', page: find('/') },
  ...PLACES.map((p) => ({ slug: `place-${p.id}`, page: find(`/place/${p.id}`) })),
  { slug: 'registrar', page: find('/registrar') },
  { slug: 'notes', page: find('/notes') },
  { slug: 'course-card', page: find(home) },
  ...PAGES.map((p) => ({ slug: `ep-${p.page}`, page: find(`${home}/vectors/${p.page}`) })),
  { slug: 'season-test', page: firstSeasonTest },
  { slug: 'not-found', page: notFound },
]

/** The front window's body, which is the one that scrolls: at 1280 a window behind it also holds a dialog. */
const FRONT_BODY = '.win.win-front:not([hidden]) .win-body'

/**
 * Scroll the front window's body (or the document when no window is open) to its foot. Resolves false when there is
 * nothing more to see. A body with more content that did not move is a failed shot, so this throws: the bottom shot
 * would be a second copy of the top.
 */
async function scrollToFoot(page: Page): Promise<boolean> {
  const more = await page.evaluate((sel) => {
    const el = (document.querySelector(sel) as HTMLElement | null) ?? (document.scrollingElement as HTMLElement)
    const more = el.scrollHeight > el.clientHeight + 1
    if (more) el.scrollTop = el.scrollHeight
    return more
  }, FRONT_BODY)
  if (!more) return false
  await page
    .waitForFunction((sel) => ((document.querySelector(sel) as HTMLElement | null) ?? (document.scrollingElement as HTMLElement)).scrollTop > 0, FRONT_BODY, { timeout: 5000 })
    .catch(() => {
      throw new Error('the front window has more content but did not scroll')
    })
  return true
}

test.describe('visual audit', () => {
  test.skip(!OUT, 'set AUDIT_SHOTS to an output folder to take the audit screenshots')

  for (const { width, height } of WIDTHS) {
    test(`screenshots at ${width}`, async ({ page }) => {
      test.setTimeout(300_000)
      mkdirSync(OUT!, { recursive: true })
      await serveRealCourses(page)
      await serveTests(page)
      // Each page starts with no saved windows, so those an earlier step opened do not stack behind this screenshot.
      await page.addInitScript(() => {
        try {
          localStorage.clear()
        } catch {
          // a document with no storage has nothing to clear
        }
      })
      await page.setViewportSize({ width, height })
      const failed: string[] = []
      for (const [i, { slug, page: s }] of AUDIT.entries()) {
        const name = `${String(i + 1).padStart(2, '0')}-${slug}-${width}`
        try {
          await page.goto(s.url)
          await s.ready(page).waitFor({ state: 'visible', timeout: 15_000 })
          await page.evaluate(() => document.fonts.ready)
          await page.waitForTimeout(300)
          await page.screenshot({ path: join(OUT!, `${name}.png`) })
          if (await scrollToFoot(page)) {
            await page.waitForTimeout(300)
            await page.screenshot({ path: join(OUT!, `${name}-bottom.png`) })
          }
        } catch (e) {
          failed.push(`${name} (${s.url}): ${String(e).split('\n')[0]}`)
        }
      }
      expect(failed, 'pages that did not reach ready').toEqual([])
    })
  }
})
