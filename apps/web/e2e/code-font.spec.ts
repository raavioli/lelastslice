// LLS-143, docs/specs/episode-pages.md, "Lecture page": the text of a code block, the code inside its pre included, is
// set in the font of the block (--font-mono) on screen and on paper, on every page that shows one. Only the computed
// family is asserted: the font drawn and the height of a line differ between macOS and the Linux CI.
// With SHOTS_DIR set, the lecture block is saved there at each size.
import type { Page } from '@playwright/test'
import { expect, serveRealCourses, test } from './fixtures'
import { serveTests } from './serveTests'

const EP = '/course/mathematics/essential-maths/logs-turn-products-into-sums'
const PAGES = [
  { name: 'Lecture', url: `${EP}/lecture` },
  { name: 'Formulas', url: `${EP}/formulas` },
  { name: 'Cheat sheet', url: `${EP}/handout` },
  { name: 'Practice', url: `${EP}/practice` },
  { name: 'Test', url: '/course/sample-school/sample/seasons/season-1/test' },
] as const
const SIZES = [
  { name: '1280x800', width: 1280, height: 800 },
  { name: '390x844', width: 390, height: 844 },
] as const

test.beforeEach(async ({ page }) => {
  await serveRealCourses(page)
  await serveTests(page)
  // Scroll mode puts every beat of the lecture in the page.
  await page.addInitScript(() => localStorage.setItem('lls.lecture.v1', JSON.stringify({ v: 1, mode: 'scroll' })))
})

/** For every code block in the document, the computed font family of its pre and of the code inside it. */
const codeFonts = (page: Page) =>
  page.locator('.code-block pre').evaluateAll((pres) =>
    pres.map((pre) => ({ pre: getComputedStyle(pre).fontFamily, code: getComputedStyle(pre.querySelector('code')!).fontFamily })),
  )

function expectBlockFont(fonts: { pre: string; code: string }[], label: string) {
  expect(fonts.length, `${label}: a code block is on the page`).toBeGreaterThan(0)
  for (const f of fonts) {
    expect(f.code, label).toBe(f.pre) // rule: code-block-code-takes-the-block-font
    expect(f.code, label).toContain('ui-monospace')
  }
}

async function open(page: Page, url: string, size: (typeof SIZES)[number]) {
  await page.setViewportSize({ width: size.width, height: size.height })
  await page.goto(url)
  // The lecture opens on its story; its code blocks are in the notes, which the learner picks.
  if (url.endsWith('/lecture')) await page.getByRole('dialog', { name: 'Lecture' }).getByRole('button', { name: 'Notes', exact: true }).click()
  await expect(page.locator('.code-block pre').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

for (const size of SIZES) {
  for (const p of PAGES) {
    test(`${p.name} at ${size.name}: the code is set in the font of its block, on screen and in print`, async ({ page }) => {
      await open(page, p.url, size)
      expectBlockFont(await codeFonts(page), `${p.name} on screen`)
      if (p.name === 'Lecture' && process.env.SHOTS_DIR) await page.locator('.code-block').first().screenshot({ path: `${process.env.SHOTS_DIR}/lecture-code-${size.name}.png` })
      // Asserts the font family of every block in the document, not that the block is visible on paper.
      await page.emulateMedia({ media: 'print' })
      expectBlockFont(await codeFonts(page), `${p.name} in print`)
    })
  }
}

test('Lecture at 1280x800: the probe tells the two states apart (negative control)', async ({ page }) => {
  await open(page, PAGES[0].url, SIZES[0])
  expectBlockFont(await codeFonts(page), 'Lecture before the control')
  await page.addStyleTag({ content: '.code-block pre code { font-family: revert; }' })
  for (const f of await codeFonts(page)) {
    expect(f.code).toBe('monospace')
    expect(f.code).not.toBe(f.pre)
  }
})
