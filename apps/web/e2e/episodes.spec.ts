// The episode pages in a real browser, with the real episodes 1.1 and 1.2
// served as the server serves them (docs/specs/episode-pages.md). With
// SHOTS_DIR set, each page is also saved as a screenshot there.
import { writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, map, realEpisode, serveRealCourses, test, visit, win } from './fixtures'

const SCHOOL = 'mathematics'
const COURSE = 'essential-maths'
const EP = { '1.1': 'logs-turn-products-into-sums', '1.2': 'floating-point-and-quantization' } as const
const TITLE = { '1.1': 'The Order Book That Ran Out of Zeros', '1.2': 'The Scale That Rounded the Salt to Nothing' } as const
type Ep = keyof typeof EP
// Counts come from the course files, so a new card changes no test.
const CARDS_1_2 = realEpisode(COURSE, EP['1.2'])!.deck.cards.length
const ORDER_AT_1_1 = realEpisode(COURSE, EP['1.1'])!.deck.cards.findIndex((c) => c.kind === 'order')
const url = (ep: Ep, part: string) => `/course/${SCHOOL}/${COURSE}/${EP[ep]}/${part}`
const SIZES = [
  { name: '1280x800', width: 1280, height: 800 },
  { name: '390x844', width: 390, height: 844 },
] as const

test.beforeEach(async ({ page }) => {
  await serveRealCourses(page)
})

async function open(page: Page, ep: Ep, part: string) {
  await page.goto(url(ep, part))
  await expect(page.getByRole('heading', { level: 1, name: TITLE[ep] })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Nothing is wider than the window: the page never scrolls sideways. */
async function noSidewaysScroll(page: Page) {
  const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(scroll).toBeLessThanOrEqual(inner)
}

async function shot(page: Page, name: string) {
  const dir = process.env.SHOTS_DIR
  if (!dir) return
  await settledAnimations(page)
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true })
}

const settledAnimations = (page: Page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))

/** Every formula on the page drew as KaTeX, with real size, and none fell back to its source. */
async function formulasDrawn(page: Page) {
  const formulas = page.locator('.formula')
  expect(await formulas.count()).toBeGreaterThan(0)
  for (const f of await formulas.all()) {
    await expect(f.locator('.katex-html')).toBeVisible()
    const box = (await f.locator('.katex-html').boundingBox())!
    expect(box.height).toBeGreaterThan(20)
    // The whole formula shows: its box need not scroll.
    const [scroll, client] = await f.evaluate((el) => [el.scrollWidth, el.clientWidth])
    expect(scroll).toBeLessThanOrEqual(client + 1)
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
        const tracks = page.getByRole('region', { name: 'Cold open' })
        if (size.width >= 1024) {
          // Side by side: the notes sit to the right of the story, level with it.
          const story = (await tracks.locator('.track-story').boundingBox())!
          const notes = (await tracks.locator('.track-notes').boundingBox())!
          expect(notes.x).toBeGreaterThan(story.x + story.width - 1)
          expect(Math.abs(notes.y - story.y)).toBeLessThan(2)
        } else {
          // One track at a time, the story first; the formula is in the notes.
          await expect(page.getByRole('button', { name: 'Side by side' })).toHaveCount(0)
          await expect(tracks.locator('.track-notes')).toHaveCount(0)
          await noSidewaysScroll(page)
          await shot(page, `lecture-${ep}-story-${size.name}`)
          await page.getByRole('button', { name: 'Notes' }).click()
        }
        await formulasDrawn(page)
        await noSidewaysScroll(page)
        await shot(page, `lecture-${ep}-${size.width >= 1024 ? 'both' : 'notes'}-${size.name}`)
        if (size.width >= 1024) {
          await page.getByRole('button', { name: 'Notes' }).click()
          await formulasDrawn(page)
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
    }
  })
}

for (const ep of ['1.1', '1.2'] as const) {
  for (const format of ['A4', 'Letter'] as const) {
    test(`the cheat sheet of episode ${ep} prints on one ${format} page`, async ({ page, errors }) => {
      void errors
      await open(page, ep, 'handout')
      await page.emulateMedia({ media: 'print' })
      await expect(page.getByRole('navigation', { name: 'Episode pages' })).toBeHidden()
      await expect(page.getByRole('button', { name: 'Print this sheet' })).toBeHidden()
      await expect(page.getByRole('banner')).toBeHidden()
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

test('the page count check sees a second page (negative control)', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'lecture')
  await page.emulateMedia({ media: 'print' })
  const pdf = await page.pdf({ format: 'A4' })
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBeGreaterThan(1)
})

test('the practice check of 1.1 marks an answer at once, and the lecture is marked finished', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'lecture')
  const check = page.getByRole('region', { name: 'Practice check' })
  const box = check.getByRole('textbox', { name: 'ln(0.5) + ln(0.2) is the natural log of which number?' })
  await box.fill('0.1')
  await box.press('Enter')
  await expect(check.getByRole('status').first()).toHaveText('Right.')
  await page.getByRole('button', { name: 'Mark lecture finished' }).click()
  await expect(page.getByText(/^Lecture finished on \d{4}-\d\d-\d\d$/)).toBeFocused()
})

test('the flash cards take the keyboard: Space and Enter flip, the arrows move', async ({ page, errors }) => {
  void errors
  await open(page, '1.2', 'deck')
  const card = page.getByRole('group', { name: new RegExp(`^Card \\d+ of ${CARDS_1_2}`) })
  await card.focus()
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
  test('the Course window links each part to its page', async ({ page, errors }) => {
    void errors
    await page.goto(`/course/${SCHOOL}/${COURSE}`)
    const w = win(page, 'Course: Essential Maths and Stats')
    await expect(w).toBeVisible()
    await w.getByRole('link', { name: 'Lecture, Ep 2' }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.2', 'lecture')}$`))
    await expect(page.getByRole('heading', { level: 1, name: TITLE['1.2'] })).toBeVisible()
    // The breadcrumb leads back to the course, which opens its window again.
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Essential Maths and Stats' }).click()
    await expect(w).toBeVisible()
  })

  test('a slide on the lecture screen opens the lecture', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    // From the keyboard: the Course window that opened with the course lies over the screen.
    await page.getByRole('button', { name: `Lecture: ${TITLE['1.2']}, Essential Maths and Stats`, exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`${url('1.2', 'lecture')}$`))
    await expect(page.getByRole('heading', { level: 1, name: TITLE['1.2'] })).toBeVisible()
  })

  test('the desk folders open the cheat sheet and the flash cards', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    await page.getByRole('button', { name: 'Cheat sheet: Ep 1, The Pantry Scales, Essential Maths and Stats', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.1', 'handout')}$`))
    await expect(page.getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await page.goBack()
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    await page.getByRole('button', { name: 'Flash cards: Ep 2, The Pantry Scales, Essential Maths and Stats', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.2', 'deck')}$`))
    await expect(page.getByRole('group', { name: `Card 1 of ${CARDS_1_2}, front` })).toBeVisible()
  })
})
