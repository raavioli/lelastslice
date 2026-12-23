// The episode pages in a real browser, in the Episode window over the
// campus, with the real episodes 1.1 and 1.2 served as the server serves
// them (docs/specs/episode-pages.md). With SHOTS_DIR set, each page is also
// saved as a screenshot there.
import { writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { takeawaysOf } from '@lelastslice/course-format/notes'
import { campusCatalogue } from '../src/iso/campusFixture'
import { roadmapOf } from '../src/roadmap'
import { boxOf, expect, map, realEpisode, serveRealCourses, test, visit, win } from './fixtures'

const SCHOOL = 'mathematics'
const COURSE = 'essential-maths'
const EP = { '1.1': 'logs-turn-products-into-sums', '1.2': 'floating-point-and-quantization' } as const
const TITLE = { '1.1': 'The Order Book That Ran Out of Zeros', '1.2': 'The Scale That Rounded the Salt to Nothing' } as const
const LESSON = { '1.1': 'Logarithms turn products into sums', '1.2': 'Floating point and quantization' } as const
type Ep = keyof typeof EP
// Counts come from the course files, so a new card changes no test.
const CARDS_1_2 = realEpisode(COURSE, EP['1.2'])!.deck.cards.length
const ORDER_AT_1_1 = realEpisode(COURSE, EP['1.1'])!.deck.cards.findIndex((c) => c.kind === 'order')
const url = (ep: Ep, part: string) => `/course/${SCHOOL}/${COURSE}/${EP[ep]}/${part}`
const PART = { lecture: 'Lecture', practice: 'Practice', handout: 'Cheat sheet', deck: 'Flash cards', formulas: 'Formulas', takeaways: 'Takeaways' } as const
type PartId = keyof typeof PART
/** The Episode window, by its title: the part alone (the window title is the tab name). */
const epWin = (page: Page, part: PartId) => win(page, PART[part])
const NOTES = 'Notes'
const ROADMAP = 'Roadmap'
const DESK = 'Your desk: notes, reminders and bookmarks, Essential Maths and Stats'
/** Bookmark folders on a course's desk, before the page loads: the notes store holds them under the course. */
async function bookmark(page: Page, course: string, marks: { episode: string; part: 'handout' | 'deck' }[]) {
  const store = { v: 1, courses: { [course]: { notes: [], reminders: [], bookmarks: marks.map((m, i) => ({ id: `b${i + 1}`, ...m })) } } }
  await page.addInitScript((json) => localStorage.setItem('lls.notes.v1', json), JSON.stringify(store))
}
const REAL = `${SCHOOL}/${COURSE}`
const sheet11 = 'Cheat sheet: 1.1, lesson Logarithms turn products into sums, The Pantry Scales, Essential Maths and Stats, bookmarked'
const cards12 = 'Flash cards: 1.2, lesson Floating point and quantization, The Pantry Scales, Essential Maths and Stats, bookmarked'
const SIZES = [
  { name: '1280x800', width: 1280, height: 800 },
  { name: '390x844', width: 390, height: 844 },
] as const

test.beforeEach(async ({ page }) => {
  await serveRealCourses(page)
})

/** Open a part at its address: the Episode window comes up over the campus. */
async function open(page: Page, ep: Ep, part: PartId) {
  await page.goto(url(ep, part))
  await expect(epWin(page, part).getByRole('heading', { level: 1, name: TITLE[ep] })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Nothing is wider than the screen or the window: neither the page nor the window's body scrolls sideways. */
async function noSidewaysScroll(page: Page) {
  const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(scroll).toBeLessThanOrEqual(inner)
  const [body, client] = await page.locator('.win-episode .win-body').evaluate((el) => [el.scrollWidth, el.clientWidth])
  expect(body).toBeLessThanOrEqual(client)
}

async function shot(page: Page, name: string) {
  const dir = process.env.SHOTS_DIR
  if (!dir) return
  await settledAnimations(page)
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true })
}

// Every animation that ends has ended. The campus boats and buses behind the windows run for ever (iso.css mover-run), so one that never ends is not waited for.
const settledAnimations = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity))

/** Every formula on the page drew as KaTeX, with real size, and none fell back to its source. */
async function formulasDrawn(page: Page) {
  const formulas = page.locator('.formula')
  expect(await formulas.count()).toBeGreaterThan(0)
  for (const f of await formulas.all()) {
    await expect(f.locator('.katex-html')).toBeVisible()
    const box = (await f.locator('.katex-html').boundingBox())!
    expect(box.height).toBeGreaterThan(20)
    // The whole formula shows: its box need not scroll. On a phone the text is never below 14 px (LLS-163), so a wide
    // formula may scroll inside its own box, which is a keyboard stop; it is never cut off with no way to reach the rest.
    const [scroll, client, size, tab] = await f.evaluate((el) => [el.scrollWidth, el.clientWidth, Number.parseFloat(getComputedStyle(el).fontSize), el.getAttribute('tabindex')] as const)
    const phone = (page.viewportSize()?.width ?? 1280) < 640
    if (phone) {
      expect(size, 'formula text size on a phone').toBeGreaterThanOrEqual(14)
      const inner = await f.locator('.katex-html').evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize))
      expect(inner, 'drawn formula text size on a phone, on .katex-html').toBeGreaterThanOrEqual(14)
      if (scroll > client + 1) {
        expect(tab, 'a scrolling formula box takes the keyboard').toBe('0')
        expect(await f.evaluate((el) => getComputedStyle(el).overflowX), 'a scrolling formula box scrolls').toMatch(/^(auto|scroll)$/)
      }
    } else expect(scroll).toBeLessThanOrEqual(client + 1)
  }
  await expect(page.locator('.katex-error')).toHaveCount(0)
}

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } })

    for (const ep of ['1.1', '1.2'] as const) {
      test(`the lecture of episode ${ep} draws its formula and fits the window`, async ({ page, errors }) => {
        void errors
        await open(page, ep, 'lecture')
        const w = epWin(page, 'lecture')
        const tracks = w.getByRole('region', { name: 'Cold open' })
        const boxes = async () => [(await tracks.locator('.track-story').boundingBox())!, (await tracks.locator('.track-notes').boundingBox())!] as const
        if (size.width >= 1024) {
          // In the window as it opens the lecture is too narrow for a formula in each half: one track at a time, the story first.
          await expect(w.getByRole('button', { name: 'Side by side' })).toHaveCount(0)
          await expect(w.getByRole('button', { name: 'Story' })).toHaveAttribute('aria-pressed', 'true')
          await expect(tracks.locator('.track-notes')).toHaveCount(0)
          await noSidewaysScroll(page)
          await shot(page, `lecture-${ep}-story-window-${size.name}`)
          // Maximised it is wide enough: Side by side is offered and, with nothing picked, shows; the notes sit level with the story.
          await w.getByRole('button', { name: `Maximise ${PART.lecture}` }).click()
          await expect(w.getByRole('button', { name: 'Side by side' })).toHaveAttribute('aria-pressed', 'true')
          const [s2, n2] = await boxes()
          expect(n2.x).toBeGreaterThan(s2.x + s2.width - 1)
          expect(Math.abs(n2.y - s2.y)).toBeLessThan(2)
        } else {
          // One track at a time, the story first; the formula is in the notes.
          await expect(w.getByRole('button', { name: 'Side by side' })).toHaveCount(0)
          await expect(tracks.locator('.track-notes')).toHaveCount(0)
          await noSidewaysScroll(page)
          await shot(page, `lecture-${ep}-story-${size.name}`)
          await w.getByRole('button', { name: 'Notes', exact: true }).click()
        }
        await formulasDrawn(page)
        await noSidewaysScroll(page)
        await shot(page, `lecture-${ep}-${size.width >= 1024 ? 'both-maximised' : 'notes'}-${size.name}`)
        if (size.width >= 1024) {
          await w.getByRole('button', { name: 'Notes', exact: true }).click()
          await formulasDrawn(page)
          await noSidewaysScroll(page)
          // Restored to its default size, Side by side goes again.
          await w.getByRole('button', { name: 'Side by side' }).click()
          await w.getByRole('button', { name: `Restore ${PART.lecture}` }).click()
          await expect(w.getByRole('button', { name: 'Side by side' })).toHaveCount(0)
          await expect(w.getByRole('button', { name: 'Story' })).toHaveAttribute('aria-pressed', 'true')
          await noSidewaysScroll(page)
        }
      })

      test(`the cheat sheet of episode ${ep} draws and fits the window`, async ({ page, errors }) => {
        void errors
        await open(page, ep, 'handout')
        await formulasDrawn(page)
        await noSidewaysScroll(page)
        await shot(page, `handout-${ep}-${size.name}`)
      })

      test(`the Practice page of episode ${ep} has one h1, its check and the season test, and fits the window`, async ({ page, errors }) => {
        void errors
        await open(page, ep, 'practice')
        const w = epWin(page, 'practice')
        await expect(w.getByRole('heading', { level: 1 })).toHaveCount(1)
        await expect(w.getByRole('region', { name: 'Practice check' })).toBeVisible()
        const test = w.getByRole('link', { name: 'Take the season test: The Pantry Scales' })
        await expect(test).toBeVisible()
        await expect(w.getByRole('button', { name: /^Mark / })).toHaveCount(0)
        await noSidewaysScroll(page)
        await shot(page, `practice-${ep}-${size.name}`)
        await test.scrollIntoViewIfNeeded()
        await expect(test).toBeInViewport()
        await shot(page, `practice-${ep}-end-${size.name}`)
      })

      test(`the flash cards of episode ${ep} fit the window`, async ({ page, errors }) => {
        void errors
        await open(page, ep, 'deck')
        await expect(page.getByRole('group', { name: /^Card 1 of \d+, front$/ })).toBeVisible()
        await noSidewaysScroll(page)
        await shot(page, `deck-${ep}-${size.name}`)
        await page.getByRole('button', { name: 'Flip card' }).click()
        await noSidewaysScroll(page)
        await shot(page, `deck-${ep}-back-${size.name}`)
      })

      test(`the Formulas page of episode ${ep} has one h1, its formula and code, no mark, and fits the window`, async ({ page, errors }) => {
        void errors
        await open(page, ep, 'formulas')
        const w = epWin(page, 'formulas')
        await expect(w.getByRole('heading', { level: 1 })).toHaveCount(1)
        await formulasDrawn(page)
        await expect(w.getByRole('button', { name: 'Copy code' })).toBeVisible()
        await expect(w.getByRole('button', { name: /^Mark / })).toHaveCount(0)
        await noSidewaysScroll(page)
        await shot(page, `formulas-${ep}-${size.name}`)
      })

      test(`the Takeaways page of episode ${ep} has one h1, its takeaways, no mark, and fits the window`, async ({ page, errors }) => {
        void errors
        await open(page, ep, 'takeaways')
        const w = epWin(page, 'takeaways')
        const listed = takeawaysOf(realEpisode(COURSE, EP[ep])!.lecture.notes)
        await expect(w.getByRole('heading', { level: 1 })).toHaveCount(1)
        await expect(w.locator('.takeaway-list').getByRole('listitem')).toHaveCount(listed.length)
        if (listed.length > 0) {
          await expect(w.locator('.takeaway-line').first()).toHaveCSS('margin-bottom', '0px')
        }
        await expect(w.getByRole('button', { name: /^Mark / })).toHaveCount(0)
        await noSidewaysScroll(page)
        await shot(page, `takeaways-${ep}-${size.name}`)
      })
    }

    test('the Takeaways page of sample episode 1 with no takeaways shows the empty message', async ({ page, errors }) => {
      void errors
      await page.goto('/course/sample-school/sample/episode-1/takeaways')
      const w = win(page, 'Takeaways')
      await expect(w.getByRole('heading', { level: 1, name: 'Episode 1' })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await expect(w.getByText('No takeaways for this episode yet.')).toBeVisible()
      await noSidewaysScroll(page)
      await shot(page, `takeaways-sample-episode-1-empty-${size.name}`)
    })

    for (const slug of ['vectors', 'matrices'] as const) {
      test(`the lecture tabs of ${slug} open its Formulas and Takeaways pages`, async ({ page, errors }) => {
        void errors
        const lecture = realEpisode('math-101', slug)!
        const title = lecture.episode.title
        const listed = takeawaysOf(lecture.lecture.notes)
        const home = `/course/mathematics/math-101/${slug}`
        await page.goto(`${home}/lecture`)
        const lectureWin = win(page, 'Lecture')
        await expect(lectureWin.getByRole('heading', { level: 1, name: title })).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        await lectureWin.getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Formulas', exact: true }).click()
        await expect(page).toHaveURL(new RegExp(`${home}/formulas$`))
        const formulas = win(page, 'Formulas')
        await expect(formulas.getByRole('heading', { level: 1, name: title })).toBeVisible()
        await formulasDrawn(page)
        const formulasTab = formulas.getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Formulas', exact: true })
        await expect(formulasTab).toHaveAttribute('aria-current', 'page')
        await expect(formulasTab).toBeFocused()
        await noSidewaysScroll(page)
        await shot(page, `formulas-${slug}-${size.name}`)
        await formulas.getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Takeaways', exact: true }).click()
        await expect(page).toHaveURL(new RegExp(`${home}/takeaways$`))
        const takeaways = win(page, 'Takeaways')
        await expect(takeaways.getByRole('heading', { level: 1, name: title })).toBeVisible()
        await expect(takeaways.locator('.takeaway-list').getByRole('listitem')).toHaveCount(listed.length)
        await noSidewaysScroll(page)
        await shot(page, `takeaways-${slug}-${size.name}`)
      })
    }

    // The window body is what scrolls, and it keeps its offset when its content changes: a new page must start at
    // its top, or the learner who followed the link at the end of a long lecture lands at the end of the check.
    test('the "Practice check" link at the end of the lecture opens the Practice page at its top, with focus on its tab', async ({ page, errors }) => {
      void errors
      await open(page, '1.1', 'lecture')
      const body = page.locator('.win-episode .win-body')
      const n = realEpisode(COURSE, EP['1.1'])!.lecture.practiceCheck.length
      const link = epWin(page, 'lecture').getByRole('link', { name: `Practice check: ${n} questions` })
      // The learner reads to the end of the lecture, then follows the link with the keyboard.
      await body.evaluate((el) => {
        el.scrollTop = el.scrollHeight
      })
      await link.focus()
      expect(await body.evaluate((el) => el.scrollTop), 'the lecture is scrolled down before the link').toBeGreaterThan(0)
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(new RegExp(`${url('1.1', 'practice')}$`))
      const practice = epWin(page, 'practice')
      const heading = practice.getByRole('heading', { level: 2, name: 'Practice check' })
      await expect(heading).toBeVisible()
      // The reset runs in an effect after the new page paints, so the read retries.
      await expect(body, 'the Practice page starts at the top of the window').toHaveJSProperty('scrollTop', 0)
      const [h, b] = [(await heading.boundingBox())!, (await body.boundingBox())!]
      expect(h.y, 'the heading is not above the fold').toBeGreaterThanOrEqual(b.y)
      expect(h.y + h.height, 'the heading is not below the fold').toBeLessThanOrEqual(b.y + b.height)
      expect(await page.evaluate(() => [window.scrollX, window.scrollY]), 'the page itself has not moved').toEqual([0, 0])
      // The link is gone with the lecture, so focus goes to the tab of the page it opened.
      const tab = practice.getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Practice', exact: true })
      await expect(tab).toHaveAttribute('aria-current', 'page')
      await expect(tab).toBeFocused()
      // The next Tab is the Cheat sheet tab. The learner scrolls down the check, then presses it: the tab keeps focus
      // and its page starts at the top too.
      await page.keyboard.press('Tab')
      const sheet = epWin(page, 'practice').getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Cheat sheet' })
      await expect(sheet).toBeFocused()
      await body.evaluate((el) => {
        el.scrollTop = el.scrollHeight
      })
      expect(await body.evaluate((el) => el.scrollTop), 'the Practice page is scrolled down before the tab').toBeGreaterThan(0)
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(new RegExp(`${url('1.1', 'handout')}$`))
      await expect(epWin(page, 'handout').getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Cheat sheet' })).toBeFocused()
      await expect(body, 'the cheat sheet starts at the top of the window').toHaveJSProperty('scrollTop', 0)
    })
  })
}

for (const ep of ['1.1', '1.2'] as const) {
  for (const format of ['A4', 'Letter'] as const) {
    test(`the cheat sheet of episode ${ep} prints on one ${format} page`, async ({ page, errors }) => {
      void errors
      await open(page, ep, 'handout')
      // Notes open beside it, then the cheat sheet comes back to the front: print still holds the sheet alone.
      await page.goto('/notes')
      await expect(win(page, NOTES)).toBeVisible()
      await page.keyboard.press('F6')
      await expect(page).toHaveURL(new RegExp(`${url(ep, 'handout')}$`))
      await expect(map(page)).toBeVisible()
      await page.emulateMedia({ media: 'print' })
      await expect(page.getByRole('navigation', { name: 'Episode pages' })).toBeHidden()
      await expect(page.getByRole('button', { name: 'Print this sheet' })).toBeHidden()
      await expect(page.getByRole('banner')).toBeHidden()
      await expect(map(page)).toBeHidden()
      await expect(win(page, NOTES)).toBeHidden()
      await expect(epWin(page, 'handout').getByTestId('titlebar')).toBeHidden()
      await expect(page.getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
      const pdf = await page.pdf({ format })
      const pages = pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []
      expect(pages).toHaveLength(1)
      if (process.env.SHOTS_DIR) {
        writeFileSync(`${process.env.SHOTS_DIR}/handout-${ep}-${format}.pdf`, pdf)
        await page.setViewportSize({ width: 794, height: 1123 })
        await shot(page, `handout-${ep}-print-${format}`)
      }
    })
  }
}

// The print style of the cheat sheet (docs/specs/episode-pages.md, "Handout page"; LLS-138). The sheet of
// math-101 sequences has the widest formula of the real sheets: wider than the paper when set on one line.
const WIDE = realEpisode('math-101', 'sequences')!
const WIDE_URL = `/course/${WIDE.school.slug}/math-101/sequences/handout`
/** The cheat sheet with the wide formula, laid out at the width print gives an A4 page with 10 mm margins. */
async function openWide(page: Page, media: 'print' | 'screen') {
  await page.goto(WIDE_URL)
  await expect(page.getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.emulateMedia({ media })
  if (media === 'print') await page.setViewportSize({ width: 718, height: 1047 })
}
/** How the sheet is set: its columns, its text size and line height in px, and what the formula block spans. */
const sheetLayout = (page: Page) =>
  page.evaluate(() => {
    const sheet = document.querySelector('.sheet')!
    // Every paragraph and list item of body text: the smallest size and leading among them is the floor.
    const body = [...sheet.querySelectorAll('p, li')].filter((el) => !el.closest('figcaption, pre, code'))
    const styles = body.map((el) => getComputedStyle(el))
    const box = sheet.getBoundingClientRect()
    // Where the paragraphs start, as a share of the sheet's width: set in two columns, some start in the right half.
    const lefts = [...sheet.querySelectorAll('p')].map((el) => (el.getBoundingClientRect().left - box.left) / box.width)
    const formula = document.querySelector('.formula')!
    return {
      columns: getComputedStyle(sheet).columnCount,
      spread: Math.max(...lefts) - Math.min(...lefts),
      fontPx: Math.min(...styles.map((t) => parseFloat(t.fontSize))),
      leading: Math.min(...styles.map((t) => parseFloat(t.lineHeight) / parseFloat(t.fontSize))),
      formulaSpan: formula.getBoundingClientRect().width / sheet.getBoundingClientRect().width,
      formulaOverflow: formula.scrollWidth - formula.clientWidth,
      pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })

test('in print a formula wider than the paper wraps, so the page is not shrunk to hold it', async ({ page, errors }) => {
  void errors
  await openWide(page, 'print')
  const l = await sheetLayout(page)
  expect(l.formulaOverflow, 'the formula stays inside its box').toBeLessThanOrEqual(1)
  expect(l.pageOverflow, 'the page is no wider than the paper').toBeLessThanOrEqual(1)
})

test('in print the cheat sheet is set in two columns, the formula across both, in type no smaller than 9pt', async ({ page, errors }) => {
  void errors
  await openWide(page, 'print')
  const l = await sheetLayout(page)
  expect(l.columns).toBe('2')
  expect(l.spread, 'some paragraphs start in the right column').toBeGreaterThan(0.4)
  expect(l.formulaSpan, 'the formula spans both columns').toBeGreaterThan(0.9)
  // 9pt is 12 CSS px; under it, or under a line height of 1.25, a printed sheet is hard to read.
  expect(l.fontPx).toBeGreaterThanOrEqual(12)
  expect(l.leading).toBeGreaterThanOrEqual(1.25)
})

test('in print the figure of a mechanism step keeps the print margin under it, 3pt, not the screen gap', async ({ page, errors }) => {
  void errors
  await openWide(page, 'print')
  // 3pt is 4 CSS px. On screen the last figure of a step has a wider gap under it, by a rule of higher specificity.
  const under = await page.evaluate(() => getComputedStyle(document.querySelector('.sheet .note-steps li > .figure:last-child')!).marginBottom)
  expect(under).toBe('4px')
})

// Paper is the same on every machine (LLS-138): on Linux the sheet of math-101 sequences ran onto a second US Letter
// page that macOS did not print, from the two differences these two tests hold shut.
test('in print the code is set in the font of its block, not the browser\'s own monospace', async ({ page, errors }) => {
  void errors
  await openWide(page, 'print')
  // Two fonts on one line make the line taller than its line height, by an amount that differs from machine to machine.
  const font = await page.evaluate(() => {
    const pre = document.querySelector('.sheet .code-block pre')!
    return { pre: getComputedStyle(pre).fontFamily, code: getComputedStyle(pre.querySelector('code')!).fontFamily }
  })
  expect(font.code).toBe(font.pre)
  expect(font.code).not.toBe('monospace')
})

test('in print the sheet is laid out at the exact widths of its letters, not widths rounded to the screen', async ({ page, errors }) => {
  void errors
  await openWide(page, 'print')
  // Without exact letter widths Linux set the same words 2% wider than macOS (measured): more lines on paper.
  const rendering = await page.evaluate(() => [...document.querySelectorAll('.episode-head p, .sheet p, .sheet li, .sheet pre')].map((el) => getComputedStyle(el).textRendering))
  expect(rendering.length).toBeGreaterThan(5)
  expect(new Set(rendering)).toEqual(new Set(['geometricprecision']))
})

test('on screen the cheat sheet keeps one column (negative control: the print layout is for print alone)', async ({ page, errors }) => {
  void errors
  await openWide(page, 'screen')
  const l = await sheetLayout(page)
  expect(l.columns).toBe('auto')
  expect(l.spread, 'every paragraph starts at the left').toBeLessThan(0.4)
  expect(l.fontPx).toBeGreaterThan(12)
  // The 3pt print gap under a step figure stays in print: the screen keeps its 8px.
  const under = await page.evaluate(() => getComputedStyle(document.querySelector('.sheet .note-steps li > .figure:last-child')!).marginBottom)
  expect(under).toBe('8px')
  // The exact letter widths are for paper: on screen the text keeps the browser's own rendering.
  const rendering = await page.evaluate(() => [...document.querySelectorAll('.episode-head p, .sheet p, .sheet li')].map((el) => getComputedStyle(el).textRendering))
  expect(rendering.length).toBeGreaterThan(5)
  expect(new Set(rendering)).toEqual(new Set(['auto']))
})

test('in print the lecture keeps the browser\'s own text rendering: the exact letter widths are for the cheat sheet alone', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'lecture')
  await page.emulateMedia({ media: 'print' })
  const rendering = await page.evaluate(() => [...document.querySelectorAll('.episode-page p')].map((el) => getComputedStyle(el).textRendering))
  expect(rendering.length).toBeGreaterThan(5)
  expect(new Set(rendering)).toEqual(new Set(['auto']))
})

test('with Notes in front of the cheat sheet window, print still holds the sheet alone, on one page', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'handout')
  await visit(page, DESK)
  await expect(win(page, NOTES)).toHaveClass(/win-front/)
  await expect(epWin(page, 'handout')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(win(page, NOTES)).toBeHidden()
  await expect(map(page)).toBeHidden()
  await expect(page.getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
  const pdf = await page.pdf({ format: 'A4' })
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).toHaveLength(1)
})

test.describe('print on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test('with Notes in front, the cheat sheet sheet behind it is hidden, so print is not narrowed to it (negative control)', async ({ page, errors }) => {
    void errors
    await open(page, '1.1', 'handout')
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    await expect(epWin(page, 'handout')).toBeHidden()
    await page.emulateMedia({ media: 'print' })
    await expect(win(page, NOTES)).toBeVisible()
    await expect(map(page)).toBeVisible()
  })
})

test('the page count check sees a second page: the window does not clip print to its own height (negative control)', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'lecture')
  await page.emulateMedia({ media: 'print' })
  const pdf = await page.pdf({ format: 'A4' })
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBeGreaterThan(1)
})

test('with the Episode window minimised, print is not narrowed to it (negative control: the campus prints)', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'handout')
  await epWin(page, 'handout').getByRole('button', { name: `Minimise ${PART.handout}` }).click()
  await page.emulateMedia({ media: 'print' })
  await expect(map(page)).toBeVisible()
})

test('the lecture of 1.1 opens its Practice page, the check marks an answer at once, and back on the lecture it is marked finished', async ({ page, errors }) => {
  void errors
  // Progress is saved only while signed in (decision-7), and this test ends on marking the lecture, so the learner is signed in.
  await page.route('**/api/me', (route) => route.fulfill({ json: { id: 'u1', email: 'a@example.com', displayName: null, roles: ['learner'], identities: [] } }))
  await open(page, '1.1', 'lecture')
  const lecture = epWin(page, 'lecture')
  await expect(lecture.getByRole('region', { name: 'Practice check' })).toHaveCount(0)
  const n = realEpisode(COURSE, EP['1.1'])!.lecture.practiceCheck.length
  await lecture.getByRole('link', { name: `Practice check: ${n} questions` }).click()
  await expect(page).toHaveURL(new RegExp(`${url('1.1', 'practice')}$`))
  const practice = epWin(page, 'practice')
  const check = practice.getByRole('region', { name: 'Practice check' })
  const box = check.getByRole('textbox', { name: 'ln(0.5) + ln(0.2) is the natural log of which number?' })
  await box.fill('0.1')
  await box.press('Enter')
  await expect(check.getByRole('status').first()).toHaveText('Right.')
  await expect(practice.getByRole('button', { name: /^Mark / })).toHaveCount(0)
  await practice.getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Lecture' }).click()
  await expect(page).toHaveURL(new RegExp(`${url('1.1', 'lecture')}$`))
  const mark = epWin(page, 'lecture').getByRole('button', { name: 'Mark lecture finished' })
  await expect(mark).toBeEnabled() // enabled once the device belongs to the signed in account
  // Marking keeps the page, so the window keeps its place: only a page change starts at the top.
  const body = page.locator('.win-episode .win-body')
  await mark.scrollIntoViewIfNeeded()
  const before = await body.evaluate((el) => el.scrollTop)
  expect(before, 'the Mark button sits below the first screen of the lecture').toBeGreaterThan(0)
  await mark.click()
  await expect(page.getByText(/^Lecture finished on \d{4}-\d\d-\d\d$/)).toBeFocused()
  // The finished line is shorter than the button, so the browser may pull the offset back to the new foot; it must
  // land there, not at the top.
  const [after, foot] = await body.evaluate((el) => [el.scrollTop, el.scrollHeight - el.clientHeight])
  expect(after, 'marking the lecture did not throw the window to its top').toBe(Math.min(before, foot))
})

test('the flash cards take the keyboard in their window: Space and Enter flip, the arrows move, and the window keys still work', async ({ page, errors }) => {
  void errors
  await open(page, '1.2', 'deck')
  const w = epWin(page, 'deck')
  const card = w.getByRole('group', { name: new RegExp(`^Card \\d+ of ${CARDS_1_2}`) })
  await card.focus()
  const at = await boxOf(page, PART.deck)
  const scrolled = () => page.locator('.win-episode .win-body').evaluate((el) => el.scrollTop)
  // Focus may scroll the card into view; from here on nothing may.
  const top = await scrolled()
  await page.keyboard.press('Space')
  await expect(card).toHaveAccessibleName(`Card 1 of ${CARDS_1_2}, back`)
  await page.keyboard.press('Enter')
  await expect(card).toHaveAccessibleName(`Card 1 of ${CARDS_1_2}, front`)
  await page.keyboard.press('ArrowRight')
  await expect(card).toHaveAccessibleName(`Card 2 of ${CARDS_1_2}, front`)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(card).toHaveAccessibleName(`Card ${CARDS_1_2} of ${CARDS_1_2}, front`)
  await expect(card).toBeFocused()
  // The deck's keys neither moved the window nor scrolled its body.
  expect(await boxOf(page, PART.deck)).toEqual(at)
  expect(await scrolled()).toBe(top)
  // Alt with an arrow is the window's: it moves, the card stays.
  await page.keyboard.press('Alt+ArrowRight')
  const moved = await boxOf(page, PART.deck)
  expect(Math.round(moved.x - at.x)).toBe(16)
  await expect(card).toHaveAccessibleName(`Card ${CARDS_1_2} of ${CARDS_1_2}, front`)
  await expect(card).toBeFocused()
  // Escape closes the window from the card.
  await page.keyboard.press('Escape')
  await expect(w).toHaveCount(0)
  await expect(page).toHaveURL(/\/$/)
})

test('an order card\'s steps are dragged into place with the mouse', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'deck')
  for (let i = 0; i < ORDER_AT_1_1; i++) await page.getByRole('button', { name: 'Next card' }).click()
  const list = page.getByRole('list', { name: 'Steps, in your order' })
  const order = () => list.getByRole('listitem').evaluateAll((lis) => lis.map((li) => (li as HTMLElement).dataset.step))
  const before = await order()
  const first = before[0]!
  // Measure once the card has finished turning over.
  await settledAnimations(page)
  const grip = list.getByRole('listitem').first().locator('.order-grip')
  const g = (await grip.boundingBox())!
  const last = (await list.getByRole('listitem').last().boundingBox())!
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2)
  await page.mouse.down()
  await page.mouse.move(g.x + g.width / 2, last.y + last.height - 2, { steps: 8 })
  await page.mouse.up()
  const after = await order()
  expect(after[after.length - 1]).toBe(first)
  expect([...after].sort()).toEqual([...before].sort())
})

test('with reduced motion the card turns over at once', async ({ page, errors }) => {
  void errors
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, '1.1', 'deck')
  await expect(page.locator('.card-face')).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('.card-face')).toHaveCSS('animation-name', 'card-turn')
})

test.describe('the way in', () => {
  test('the Course window opens each part in the Episode window, in front of it', async ({ page, errors }) => {
    void errors
    await page.goto(`/course/${SCHOOL}/${COURSE}`)
    const w = win(page, ROADMAP)
    await expect(w).toBeVisible()
    // The episode list names each lesson under its story title.
    await expect(w.getByText(LESSON['1.1'])).toBeVisible()
    await expect(w.getByText(LESSON['1.2'])).toBeVisible()
    await w.getByRole('link', { name: 'Lecture, 1.2' }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.2', 'lecture')}$`))
    const ep = epWin(page, 'lecture')
    await expect(ep.getByRole('heading', { level: 1, name: TITLE['1.2'] })).toBeVisible()
    // The Episode window shows the lesson under the heading.
    await expect(ep.getByText(LESSON['1.2'])).toBeVisible()
    await expect(map(page)).toBeVisible()
    await expect(w).toBeVisible()
    // The breadcrumb leads back to the course, whose window comes to the front; the episode stays open behind it.
    await ep.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Essential Maths and Stats' }).click()
    await expect(page).toHaveURL(new RegExp(`/course/${SCHOOL}/${COURSE}$`))
    await expect(w).toHaveClass(/win-front/)
    await expect(ep).toBeVisible()
    await w.getByRole('link', { name: 'Flash cards, 1.2' }).click()
    await expect(epWin(page, 'deck')).toHaveClass(/win-front/)
    await expect(page.getByRole('dialog')).toHaveCount(2)
  })

  test("the whiteboard opens today's lecture", async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    // From the keyboard: the Roadmap window that opened with the course lies over the whiteboard. Nothing is done, so today is 1.1.
    await page.getByRole('button', { name: `Whiteboard: today's lesson, 1.1, ${LESSON['1.1']}, Open lesson, Essential Maths and Stats`, exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`${url('1.1', 'lecture')}$`))
    await expect(epWin(page, 'lecture').getByRole('heading', { level: 1, name: TITLE['1.1'] })).toBeVisible()
    await expect(map(page)).toBeVisible()
  })

  test('the desk folders open the cheat sheet and the flash cards', async ({ page, errors }) => {
    void errors
    await bookmark(page, REAL, [{ episode: EP['1.1'], part: 'handout' }, { episode: EP['1.2'], part: 'deck' }])
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    await page.getByRole('button', { name: sheet11, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.1', 'handout')}$`))
    await expect(epWin(page, 'handout').getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(epWin(page, 'handout')).toHaveCount(0)
    await expect(map(page)).toBeVisible()
    // The campus stayed where the camera flew; the next folder is reached from the keyboard.
    await page.getByRole('button', { name: cards12, exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`${url('1.2', 'deck')}$`))
    await expect(epWin(page, 'deck').getByRole('group', { name: `Card 1 of ${CARDS_1_2}, front` })).toBeVisible()
  })
})

test.describe('the lesson tooltip on a desk folder', () => {
  const sheet1 = (page: Page) => page.getByRole('button', { name: sheet11, exact: true })
  // aria-hidden: the folder's name already holds the lesson, so only the eye sees the tooltip.
  const tip = (page: Page) => page.getByRole('tooltip', { includeHidden: true })
  test.beforeEach(async ({ page }) => {
    await bookmark(page, REAL, [{ episode: EP['1.1'], part: 'handout' }, { episode: EP['1.2'], part: 'deck' }])
  })

  test('appears on pointer hover with the episode number and lesson, and goes when the pointer leaves', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    await expect(tip(page)).toHaveCount(0)
    await sheet1(page).hover()
    await expect(tip(page)).toBeVisible()
    await expect(tip(page)).toHaveText(`1.1: ${LESSON['1.1']}`)
    await page.mouse.move(2, 2)
    await expect(tip(page)).toHaveCount(0)
  })

  test('appears on keyboard focus and goes on blur', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    await sheet1(page).focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(sheet1(page)).toBeFocused()
    await expect(tip(page)).toHaveText(`1.1: ${LESSON['1.1']}`)
    await sheet1(page).blur()
    await expect(tip(page)).toHaveCount(0)
  })

  test('goes when the wheel zooms the map under the pointer', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    await sheet1(page).hover()
    await expect(tip(page)).toBeVisible()
    await page.mouse.wheel(0, -240)
    await expect(tip(page)).toHaveCount(0)
  })

  test('Escape dismisses it, leaves focus on the folder, and closes no window', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    await sheet1(page).focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(tip(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(tip(page)).toHaveCount(0)
    await expect(sheet1(page)).toBeFocused()
    await expect(win(page, ROADMAP)).toBeVisible()
    // The next Escape, with no tooltip up, closes the window as before.
    await page.keyboard.press('Escape')
    await expect(win(page, ROADMAP)).toHaveCount(0)
  })

  test('wraps a long lesson inside its box and stays inside the stage, even for folders at the edges', async ({ page, errors }) => {
    void errors
    await page.setViewportSize({ width: 420, height: 800 })
    const long = 'A long lesson name that must wrap inside the tooltip box now'
    expect(long).toHaveLength(60)
    const catalogue = structuredClone(campusCatalogue)
    const season = catalogue.schools.flatMap((sc) => sc.courses).find((c) => c.title === 'Large Course')!.seasons[0]!
    season.episodes.forEach((e) => (e.lesson = long))
    await page.route('**/api/catalogue', (route) => route.fulfill({ json: catalogue }))
    // The real courses serve no roadmap for the sample courses, so serve each the one the server derives from its seasons.
    await page.route('**/api/courses/*/roadmap', (route) => {
      const slug = decodeURIComponent(new URL(route.request().url()).pathname.split('/')[3]!)
      const c = catalogue.schools.flatMap((sc) => sc.courses).find((x) => x.slug === slug)
      return route.fulfill(c ? { json: roadmapOf(c) } : { status: 404, json: { error: 'roadmap' } })
    })
    // Eight folders, the most a desk holds: the cheat sheets and flash cards of 1.1 to 1.4.
    const marks = [1, 2, 3, 4].flatMap((n) => (['handout', 'deck'] as const).map((part) => ({ episode: `s1-e${n}`, part })))
    await bookmark(page, 'ai-engineering/large-course', marks)
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Large Course')
    await page.keyboard.press('Escape')
    const folders = page.getByRole('button', { name: /^(Cheat sheet|Flash cards): \d+\.\d+, lesson /, includeHidden: true })
    // The folders nearest each side of the stage, by where they sit on screen.
    const boxes = await folders.evaluateAll((els) => els.map((e, i) => ({ i, ep: /: (\d+\.\d+), lesson/.exec(e.getAttribute('aria-label') ?? '')?.[1], r: e.getBoundingClientRect() })))
    const onScreen = boxes.filter((b) => b.r.width > 0 && b.r.left > 0 && b.r.right < 420 && b.r.top > 60 && b.r.bottom < 780)
    expect(onScreen.length).toBeGreaterThan(1)
    const edges = [onScreen.reduce((a, b) => (b.r.left < a.r.left ? b : a)), onScreen.reduce((a, b) => (b.r.right > a.r.right ? b : a))]
    for (const e of edges) {
      await folders.nth(e.i).hover()
      // The tooltip is this folder's own, not the previous one's.
      await expect(tip(page)).toHaveText(`${e.ep}: ${long}`)
      const fit = await page.evaluate(() => {
        const t = document.querySelector('.iso .tip')!
        const r = t.getBoundingClientRect()
        const st = document.querySelector('.iso .stage')!.getBoundingClientRect()
        return { overflowX: t.scrollWidth - t.clientWidth, overflowY: t.scrollHeight - t.clientHeight, inside: r.left >= st.left && r.right <= st.right && r.top >= st.top && r.bottom <= st.bottom }
      })
      expect(fit.overflowX).toBeLessThanOrEqual(0)
      expect(fit.overflowY).toBeLessThanOrEqual(0)
      expect(fit.inside).toBe(true)
    }
  })

  test('after a window opened from a folder closes with Escape, the focus it hands back shows the tooltip; the next Escape dismisses it and keeps focus', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    // Close the Course window first, so the folder's window is the only one and hands focus straight back.
    await page.keyboard.press('Escape')
    await expect(win(page, ROADMAP)).toHaveCount(0)
    await sheet1(page).focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(sheet1(page)).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(epWin(page, 'handout')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(epWin(page, 'handout')).toHaveCount(0)
    await expect(sheet1(page)).toBeFocused()
    await expect(tip(page)).toHaveText(`1.1: ${LESSON['1.1']}`)
    await page.keyboard.press('Escape')
    await expect(tip(page)).toHaveCount(0)
    await expect(sheet1(page)).toBeFocused()
  })

  test.describe('on a 390x844 phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

    test('a tap never shows the tooltip, not even for a frame', async ({ page, errors }) => {
      void errors
      await page.goto('/')
      await expect(map(page)).toBeVisible()
      await visit(page, 'Course: Essential Maths and Stats')
      // The Course window is a full sheet on a phone; close it to reach the classroom.
      await page.keyboard.press('Escape')
      // Record any tooltip that is ever added to the page, however briefly.
      await page.evaluate(() => {
        const w = window as unknown as { __tipSeen: boolean }
        w.__tipSeen = false
        new MutationObserver((records) => {
          for (const r of records) for (const n of r.addedNodes) if (n instanceof Element && (n.matches('[role=tooltip]') || n.querySelector('[role=tooltip]'))) w.__tipSeen = true
        }).observe(document.body, { childList: true, subtree: true })
      })
      const seen = () => page.evaluate(() => (window as unknown as { __tipSeen: boolean }).__tipSeen)
      // Live control: a mouse over the folder does show it, and the observer sees that.
      const box = (await sheet1(page).boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await expect(tip(page)).toBeVisible()
      expect(await seen()).toBe(true)
      await page.mouse.move(1, 1)
      await expect(tip(page)).toHaveCount(0)
      await page.evaluate(() => ((window as unknown as { __tipSeen: boolean }).__tipSeen = false))
      // Hold the finger down a while before lifting it: a tooltip a touch could raise would be painted in that time
      // (a quick tap is over before React renders a hover, which would hide a missing guard).
      const centre = (await sheet1(page).boundingBox())!
      const point = { x: centre.x + centre.width / 2, y: centre.y + centre.height / 2 }
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
      await page.waitForTimeout(300)
      expect(await seen()).toBe(false)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect(page).toHaveURL(new RegExp(`${url('1.1', 'handout')}$`))
      expect(await seen()).toBe(false)
    })
  })
})

test.describe('the Episode window', () => {
  test('a deep link opens it over the campus; its tabs, Back and Forward move between the parts and the campus', async ({ page, errors }) => {
    void errors
    await page.goto(url('1.1', 'lecture'))
    const lecture = epWin(page, 'lecture')
    await expect(lecture.getByRole('heading', { level: 1, name: TITLE['1.1'] })).toBeVisible()
    await expect(map(page)).toBeVisible()
    await lecture.getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Cheat sheet' }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.1', 'handout')}$`))
    await expect(epWin(page, 'handout').getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await page.goBack()
    await expect(lecture.getByRole('heading', { level: 1, name: TITLE['1.1'] })).toBeVisible()
    await page.goForward()
    const handout = epWin(page, 'handout')
    await expect(handout).toBeVisible()
    // Only the Lecture page has the breadcrumb (the short header, LLS-163).
    await expect(handout.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0)
    await page.goBack()
    // The breadcrumb goes to the campus and closes the window; Back opens it again.
    await lecture.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Campus' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(map(page)).toBeVisible()
    await page.goBack()
    await expect(lecture.getByRole('heading', { level: 1, name: TITLE['1.1'] })).toBeVisible()
    await page.goForward()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('opens large, Notes opens beside it, F6 switches, Escape closes the front one only, and it maximises', async ({ page, errors }) => {
    void errors
    await open(page, '1.1', 'lecture')
    const name = PART.lecture
    const main = (await page.locator('.site-main').boundingBox())!
    const ep = await boxOf(page, name)
    expect(ep.width).toBeGreaterThan(main.width * 0.6)
    expect(ep.height).toBeGreaterThan(main.height - 40)
    // The classroom's whiteboard opens Notes, from the keyboard: the lecture lies over part of the campus.
    await visit(page, DESK)
    await expect(win(page, NOTES)).toBeVisible()
    const notes = await boxOf(page, NOTES)
    expect(notes.x).toBeGreaterThanOrEqual(ep.x + ep.width)
    expect(notes.x + notes.width).toBeLessThanOrEqual(main.x + main.width + 1)
    await expect(win(page, name)).toBeVisible()
    await settledAnimations(page)
    await shot(page, 'lecture-with-notes-1280x800')
    await page.keyboard.press('F6')
    await expect(page).toHaveURL(new RegExp(`${url('1.1', 'lecture')}$`))
    await page.keyboard.press('F6')
    await expect(page).toHaveURL(/\/notes$/)
    await page.keyboard.press('F6')
    await expect(win(page, name)).toHaveClass(/win-front/)
    await win(page, name).getByRole('button', { name: `Maximise ${name}` }).click()
    const max = await boxOf(page, name)
    expect(Math.round(max.width)).toBe(Math.round(main.width))
    expect(Math.round(max.height)).toBe(Math.round(main.height))
    await shot(page, 'lecture-maximised-1280x800')
    await win(page, name).getByRole('button', { name: `Restore ${name}` }).click()
    await page.keyboard.press('Escape')
    await expect(win(page, name)).toHaveCount(0)
    await expect(win(page, NOTES)).toBeVisible()
    await expect(page).toHaveURL(/\/notes$/)
  })

  test('comes back after a reload as it was', async ({ page, errors }) => {
    void errors
    await open(page, '1.2', 'handout')
    await page.goto('/')
    await expect(epWin(page, 'handout').getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await expect(map(page)).toBeVisible()
  })
})

test('in the window the episode keeps its own heading type: the window rules for headings do not reach it', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'lecture')
  const w = epWin(page, 'lecture')
  await w.getByRole('button', { name: `Maximise ${PART.lecture}` }).click()
  const style = (loc: ReturnType<Page['locator']>) =>
    loc.evaluate((el) => {
      const c = getComputedStyle(el)
      return { size: c.fontSize, top: c.marginTop, bottom: c.marginBottom }
    })
  await shot(page, 'headings-lecture-maximised-1280x800')
  // As episode.css sets them: the title clamp(1.9rem, 5vw, 2.7rem) at 1280 px, a track name 1.15rem, the worked example 1.3rem.
  expect(await style(w.getByRole('heading', { level: 1 }))).toMatchObject({ size: '43.2px' })
  expect(await style(w.locator('.track-name').first())).toEqual({ size: '18.4px', top: '0px', bottom: '8px' })
  const worked = w.getByRole('heading', { level: 3, name: 'Worked example' })
  await worked.scrollIntoViewIfNeeded()
  await shot(page, 'headings-worked-example-1280x800')
  expect(await style(worked)).toEqual({ size: '20.8px', top: '0px', bottom: '8px' })
  // The window rules still style the other windows' headings (negative control: the scope is not simply gone).
  await page.goto(`/course/${SCHOOL}/${COURSE}`)
  expect(await style(win(page, ROADMAP).getByRole('heading', { level: 4 }).first())).toMatchObject({ top: '12px', bottom: '4px' })
})

test.describe('the Episode window on a 390x844 phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('is a full height sheet with its tab, like the other windows', async ({ page, errors }) => {
    void errors
    await open(page, '1.1', 'lecture')
    const name = PART.lecture
    const main = (await page.locator('.site-main').boundingBox())!
    const sheet = await boxOf(page, name)
    expect(Math.round(sheet.width)).toBe(390)
    expect(sheet.height).toBeGreaterThan(main.height - 60)
    await expect(win(page, name).getByRole('button', { name: `Maximise ${name}` })).toHaveCount(0)
    await noSidewaysScroll(page)
    await shot(page, 'lecture-390x844')
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    await expect(win(page, name)).toBeHidden()
    await page.getByRole('navigation', { name: 'Open windows' }).getByRole('button', { name }).click()
    await expect(win(page, name)).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`${url('1.1', 'lecture')}$`))
  })
})
