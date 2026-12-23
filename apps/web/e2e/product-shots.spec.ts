// Captures the real pages the product page shows (docs/specs/product-page.md, "4.4 Shots for the founder" and the capture row of its build table): the six
// pages of the first published episode of math-101 that has a video, and the first season's test, each as the window
// looks at 1280 by 800, then the Roadmap window and the bare campus, each alone, into src/product/shots/. Skipped unless PRODUCT_SHOTS=1. Run:
//   PRODUCT_SHOTS=1 pnpm --filter @lelastslice/web test:e2e product-shots
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PAGES } from '../src/episode/pageList'
import { NOT_ADVERTISED } from '../src/product/curriculum'
import { FEATURED_COURSE } from '../src/product/live'
import { expect, realCatalogue, realEpisode, serveRealCourses, test, win } from './fixtures'
import { STORAGE_KEY } from '../src/windows/store'
import { realTestPages, serveTests } from './serveTests'

const OUT = fileURLToPath(new URL('../src/product/shots/', import.meta.url))

test.skip(process.env.PRODUCT_SHOTS !== '1', 'set PRODUCT_SHOTS=1 to capture the product page shots')
test.use({ viewport: { width: 1280, height: 800 } })

test('captures the six episode pages, the season test, the roadmap and the campus', async ({ page, errors }) => {
  void errors
  const school = realCatalogue().schools.find((s) => s.courses.some((c) => c.slug === FEATURED_COURSE))!
  const course = school.courses.find((c) => c.slug === FEATURED_COURSE)!
  const season = course.seasons.find((s) => s.episodes.length > 0)!
  const episode = season.episodes.find((e) => realEpisode(course.slug, e.slug)?.lecture.video)
  expect(episode, 'a published episode of the featured course with a video block').toBeTruthy()
  // The cards say "These six are from {episode}", the first episode of the first published season: so must the shots.
  expect(episode!.slug, 'the first episode of the first published season has the video').toBe(season.episodes[0]!.slug)
  mkdirSync(OUT, { recursive: true })
  await serveRealCourses(page)
  await serveTests(page)
  for (const p of PAGES) {
    await page.goto(`/course/${school.slug}/${course.slug}/${episode!.slug}/${p.page}`)
    const w = win(page, `${p.name}: ${episode!.title}`)
    await expect(w.getByRole('heading', { level: 1, name: episode!.title })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await w.screenshot({ path: join(OUT, `${p.page}.png`) })
  }
  const t = realTestPages().find((x) => x.course === course.slug && x.season === season.slug)!
  await page.goto(t.url)
  const w = win(page, t.title)
  await expect(w.getByRole('group', { name: /^Question 1 of \d+$/ })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await w.screenshot({ path: join(OUT, 'test.png') })
  // The page never advertises a sample (docs/specs/product-page.md, section 2.4), so neither does a picture on it: the
  // Roadmap and the campus are drawn from the catalogue with every course in NOT_ADVERTISED, and any school left empty,
  // taken out. The most recently registered route wins, so this one overrides the catalogue serveRealCourses set.
  const advertised = { schools: realCatalogue().schools.map((s) => ({ ...s, courses: s.courses.filter((c) => !NOT_ADVERTISED.has(c.slug)) })).filter((s) => s.courses.length > 0) }
  await page.route('**/api/catalogue', (route) => route.fulfill({ json: advertised }))
  const clip = (x: number, y: number) => ({ x: Math.max(0, Math.min(1280 - 794, Math.round(x))), y: Math.max(0, Math.min(800 - 669, Math.round(y))), width: 794, height: 669 })
  // A load reopens every window saved open, so clear them: the Roadmap and the campus are shot alone.
  await page.evaluate((k) => window.localStorage.removeItem(k), STORAGE_KEY)
  await page.goto(`/course/${school.slug}/${course.slug}`)
  const r = win(page, `Roadmap: ${course.title}`)
  await expect(r).toBeVisible()
  await expect(r.getByRole('heading', { name: /^Season 1:/ })).toBeVisible()
  await expect(page.locator('.win:not([hidden])'), 'the Roadmap is the only window open').toHaveCount(1)
  await page.evaluate(() => document.fonts.ready)
  const box = (await r.boundingBox())!
  expect(await page.locator('#root').evaluate((el) => el.textContent), 'no sample label in the shot').not.toMatch(/sample/i)
  await page.screenshot({ path: join(OUT, 'roadmap.png'), clip: clip(box.x + box.width + 12 - 794, box.y - 12) })
  await page.evaluate((k) => window.localStorage.removeItem(k), STORAGE_KEY)
  await page.goto('/')
  await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
  await expect(page.locator('.win:not([hidden])'), 'no window open over the campus').toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  expect(await page.locator('#root').evaluate((el) => el.textContent), 'no sample label in the shot').not.toMatch(/sample/i)
  await page.screenshot({ path: join(OUT, 'campus.png'), clip: clip(243, 65) })
})
