// Every real episode's cheat sheet prints on one page, A4 and US Letter
// (docs/specs/episode-pages.md, "Handout page"; LLS-138). The episodes
// come from the courses folder on disk, so a new episode is covered with no
// change here. The sample course is a test fixture, not a real course.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, serveRealCourses, test } from './fixtures'

const COURSES = fileURLToPath(new URL('../../../courses/', import.meta.url))
const EPISODE_CSS = fileURLToPath(new URL('../src/episode/episode.css', import.meta.url))
const FIXTURE_COURSES = new Set(['sample'])

/** Every real episode with a cheat sheet: [school, course, episode], from the courses folder. */
function realSheets(): (readonly [string, string, string])[] {
  return readdirSync(COURSES)
    .filter((c) => !FIXTURE_COURSES.has(c) && existsSync(join(COURSES, c, 'course.json')))
    .sort()
    .flatMap((course) => {
      const school: string = JSON.parse(readFileSync(join(COURSES, course, 'course.json'), 'utf8')).school
      const dir = join(COURSES, course, 'episodes')
      if (!existsSync(dir)) return []
      return readdirSync(dir)
        .filter((ep) => statSync(join(dir, ep)).isDirectory() && existsSync(join(dir, ep, 'handout.json')))
        .sort()
        .map((ep) => [school, course, ep] as const)
    })
}

const SHEETS = realSheets()
// Sheets known to run past one page, each with the ticket that trims it (founder 2026-12-18) and the paper sizes it
// still overflows on. The test asserts such a sheet still overflows there, so the day it fits this test fails until the
// size is removed here. LLS-163 cut the summary and lesson lines from a cheat sheet's header, which took softmax off
// A4; it still runs past one Letter page.
const OVERFLOW_TICKETS: Readonly<Record<string, { ticket: string; on: readonly string[] }>> = { 'math-101/softmax': { ticket: 'LLS-139', on: ['Letter'] } }
// The paper's width less the 10 mm print margins of episode.css, in CSS px (96 to the inch): A4 190 mm, Letter 195.9 mm.
// The test below holds the margin to 10 mm, so the two cannot drift apart.
const MARGIN_MM = 10
const PRINTABLE_PX = { A4: 718, Letter: 740 } as const

test('the print test finds the real courses and their cheat sheets', () => {
  const courses = new Set(SHEETS.map(([, course]) => course))
  expect(courses).toContain('essential-maths')
  expect(courses).toContain('math-101')
  expect(courses).not.toContain('sample')
  for (const [school] of SHEETS) expect(school).toBeTruthy()
  // An exemption names a real sheet, so a renamed or removed episode cannot leave a stale one behind.
  const names = SHEETS.map(([, course, episode]) => `${course}/${episode}`)
  for (const name of Object.keys(OVERFLOW_TICKETS)) expect(names).toContain(name)
})

test('the printable widths match the print margin of episode.css', () => {
  expect(readFileSync(EPISODE_CSS, 'utf8')).toMatch(new RegExp(`@page \\{ margin: ${MARGIN_MM}mm; \\}`))
  const px = (mm: number) => Math.floor(((mm - 2 * MARGIN_MM) / 25.4) * 96)
  expect(PRINTABLE_PX).toEqual({ A4: px(210), Letter: px(215.9) })
})

test.describe('every real cheat sheet prints on one page', () => {
  test.beforeEach(async ({ page }) => {
    await serveRealCourses(page)
  })

  for (const [school, course, episode] of SHEETS) {
    for (const format of ['A4', 'Letter'] as const) {
      test(`${course}/${episode} on ${format}`, async ({ page, errors }) => {
        void errors
        await page.goto(`/course/${school}/${course}/${episode}/handout`)
        await expect(page.getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        // Every figure drawn first, as a learner's print would have it (figures.spec.ts waits the same way).
        await expect
          .poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('.sheet img')].every((i) => i.complete && i.naturalWidth > 0)))
          .toBe(true)
        await page.emulateMedia({ media: 'print' })
        // Chromium shrinks a page that is wider than the paper until it fits, so a page count alone passes a
        // sheet printed too small to read. Laid out at the paper's printable width, nothing may stick out.
        await page.setViewportSize({ width: PRINTABLE_PX[format], height: 1000 })
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(over, `${course}/${episode} is ${over}px wider than ${format} paper`).toBeLessThanOrEqual(1)
        const pdf = await page.pdf({ format })
        const pages = pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []
        const known = OVERFLOW_TICKETS[`${course}/${episode}`]
        const ticket = known?.on.includes(format) ? known.ticket : undefined
        if (ticket) {
          expect(pages.length, `${course}/${episode} now fits one ${format} page: remove its ${ticket} entry`).toBeGreaterThan(1)
        } else {
          expect(pages, `${course}/${episode} prints on ${pages.length} ${format} pages`).toHaveLength(1)
        }
      })
    }
  }
})
