// Captures the real pages the product page shows (docs/specs/product-page.md, "Screenshots of the real pages"): the six
// pages of the first published episode of math-101 that has a video, and the first season's test, each as the window
// looks at 1280 by 800, into src/product/shots/. Skipped unless PRODUCT_SHOTS=1. Run:
//   PRODUCT_SHOTS=1 pnpm --filter @lelastslice/web test:e2e product-shots
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PAGES } from '../src/episode/pageList'
import { FEATURED_COURSE } from '../src/product/live'
import { expect, realCatalogue, realEpisode, serveRealCourses, test, win } from './fixtures'
import { realTestPages, serveTests } from './serveTests'

const OUT = fileURLToPath(new URL('../src/product/shots/', import.meta.url))

test.skip(process.env.PRODUCT_SHOTS !== '1', 'set PRODUCT_SHOTS=1 to capture the product page shots')
test.use({ viewport: { width: 1280, height: 800 } })

test('captures the six episode pages and the season test', async ({ page, errors }) => {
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
})
