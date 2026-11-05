// The episode pages in a real browser, in the Episode window over the
// campus, with the real episodes 1.1 and 1.2 served as the server serves
// them (docs/specs/episode-pages.md). With SHOTS_DIR set, each page is also
// saved as a screenshot there.
import { writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { boxOf, expect, map, realEpisode, serveRealCourses, test, visit, win } from './fixtures'

const SCHOOL = 'mathematics'
const COURSE = 'essential-maths'
const EP = { '1.1': 'logs-turn-products-into-sums', '1.2': 'floating-point-and-quantization' } as const
const TITLE = { '1.1': 'The Order Book That Ran Out of Zeros', '1.2': 'The Scale That Rounded the Salt to Nothing' } as const
type Ep = keyof typeof EP
// Counts come from the course files, so a new card changes no test.
const CARDS_1_2 = realEpisode(COURSE, EP['1.2'])!.deck.cards.length
const ORDER_AT_1_1 = realEpisode(COURSE, EP['1.1'])!.deck.cards.findIndex((c) => c.kind === 'order')
const url = (ep: Ep, part: string) => `/course/${SCHOOL}/${COURSE}/${EP[ep]}/${part}`
const PART = { lecture: 'Lecture', handout: 'Cheat sheet', deck: 'Flash cards' } as const
type PartId = keyof typeof PART
/** The Episode window, by its title: the part and the episode. */
const epWin = (page: Page, ep: Ep, part: PartId) => win(page, `${PART[part]}: ${TITLE[ep]}`)
const NOTES = 'Notes with the TA'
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
  await expect(epWin(page, ep, part).getByRole('heading', { level: 1, name: TITLE[ep] })).toBeVisible()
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
        const w = epWin(page, ep, 'lecture')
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
          await w.getByRole('button', { name: `Maximise ${PART.lecture}: ${TITLE[ep]}` }).click()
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
          await w.getByRole('button', { name: `Restore ${PART.lecture}: ${TITLE[ep]}` }).click()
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
      await expect(epWin(page, ep, 'handout').getByTestId('titlebar')).toBeHidden()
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

test('with Notes in front of the cheat sheet window, print still holds the sheet alone, on one page', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'handout')
  await visit(page, 'Whiteboard: your notes, bookmarks and reminders, Essential Maths and Stats')
  await expect(win(page, NOTES)).toHaveClass(/win-front/)
  await expect(epWin(page, '1.1', 'handout')).toBeVisible()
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
    await expect(epWin(page, '1.1', 'handout')).toBeHidden()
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
  await epWin(page, '1.1', 'handout').getByRole('button', { name: `Minimise ${PART.handout}: ${TITLE['1.1']}` }).click()
  await page.emulateMedia({ media: 'print' })
  await expect(map(page)).toBeVisible()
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

test('the flash cards take the keyboard in their window: Space and Enter flip, the arrows move, and the window keys still work', async ({ page, errors }) => {
  void errors
  await open(page, '1.2', 'deck')
  const w = epWin(page, '1.2', 'deck')
  const card = w.getByRole('group', { name: new RegExp(`^Card \\d+ of ${CARDS_1_2}`) })
  await card.focus()
  const at = await boxOf(page, `${PART.deck}: ${TITLE['1.2']}`)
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
  expect(await boxOf(page, `${PART.deck}: ${TITLE['1.2']}`)).toEqual(at)
  expect(await scrolled()).toBe(top)
  // Alt with an arrow is the window's: it moves, the card stays.
  await page.keyboard.press('Alt+ArrowRight')
  const moved = await boxOf(page, `${PART.deck}: ${TITLE['1.2']}`)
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
    const w = win(page, 'Course: Essential Maths and Stats')
    await expect(w).toBeVisible()
    await w.getByRole('link', { name: 'Lecture, Ep 2' }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.2', 'lecture')}$`))
    const ep = epWin(page, '1.2', 'lecture')
    await expect(ep.getByRole('heading', { level: 1, name: TITLE['1.2'] })).toBeVisible()
    await expect(map(page)).toBeVisible()
    await expect(w).toBeVisible()
    // The breadcrumb leads back to the course, whose window comes to the front; the episode stays open behind it.
    await ep.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Essential Maths and Stats' }).click()
    await expect(page).toHaveURL(new RegExp(`/course/${SCHOOL}/${COURSE}$`))
    await expect(w).toHaveClass(/win-front/)
    await expect(ep).toBeVisible()
    await w.getByRole('link', { name: 'Flash cards, Ep 2' }).click()
    await expect(epWin(page, '1.2', 'deck')).toHaveClass(/win-front/)
    await expect(page.getByRole('dialog')).toHaveCount(2)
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
    await expect(epWin(page, '1.2', 'lecture').getByRole('heading', { level: 1, name: TITLE['1.2'] })).toBeVisible()
    await expect(map(page)).toBeVisible()
  })

  test('the desk folders open the cheat sheet and the flash cards', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Essential Maths and Stats')
    await page.getByRole('button', { name: 'Cheat sheet: Ep 1, The Pantry Scales, Essential Maths and Stats', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.1', 'handout')}$`))
    await expect(epWin(page, '1.1', 'handout').getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(epWin(page, '1.1', 'handout')).toHaveCount(0)
    await expect(map(page)).toBeVisible()
    // The campus stayed where the camera flew; the next folder is reached from the keyboard.
    await page.getByRole('button', { name: 'Flash cards: Ep 2, The Pantry Scales, Essential Maths and Stats', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`${url('1.2', 'deck')}$`))
    await expect(epWin(page, '1.2', 'deck').getByRole('group', { name: `Card 1 of ${CARDS_1_2}, front` })).toBeVisible()
  })
})

test.describe('the Episode window', () => {
  test('a deep link opens it over the campus; its tabs, Back and Forward move between the parts and the campus', async ({ page, errors }) => {
    void errors
    await page.goto(url('1.1', 'lecture'))
    const lecture = epWin(page, '1.1', 'lecture')
    await expect(lecture.getByRole('heading', { level: 1, name: TITLE['1.1'] })).toBeVisible()
    await expect(map(page)).toBeVisible()
    await lecture.getByRole('navigation', { name: 'Episode pages' }).getByRole('link', { name: 'Cheat sheet' }).click()
    await expect(page).toHaveURL(new RegExp(`${url('1.1', 'handout')}$`))
    await expect(epWin(page, '1.1', 'handout').getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await page.goBack()
    await expect(lecture.getByRole('heading', { level: 1, name: TITLE['1.1'] })).toBeVisible()
    await page.goForward()
    const handout = epWin(page, '1.1', 'handout')
    await expect(handout).toBeVisible()
    // The breadcrumb goes to the campus and closes the window; Back opens it again.
    await handout.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Campus' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(map(page)).toBeVisible()
    await page.goBack()
    await expect(handout.getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await page.goForward()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('opens large, Notes opens beside it, F6 switches, Escape closes the front one only, and it maximises', async ({ page, errors }) => {
    void errors
    await open(page, '1.1', 'lecture')
    const name = `${PART.lecture}: ${TITLE['1.1']}`
    const main = (await page.locator('.site-main').boundingBox())!
    const ep = await boxOf(page, name)
    expect(ep.width).toBeGreaterThan(main.width * 0.6)
    expect(ep.height).toBeGreaterThan(main.height - 40)
    // The classroom's whiteboard opens Notes, from the keyboard: the lecture lies over part of the campus.
    await visit(page, 'Whiteboard: your notes, bookmarks and reminders, Essential Maths and Stats')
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
    await expect(epWin(page, '1.2', 'handout').getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    await expect(map(page)).toBeVisible()
  })
})

test('in the window the episode keeps its own heading type: the window rules for headings do not reach it', async ({ page, errors }) => {
  void errors
  await open(page, '1.1', 'lecture')
  const w = epWin(page, '1.1', 'lecture')
  await w.getByRole('button', { name: `Maximise ${PART.lecture}: ${TITLE['1.1']}` }).click()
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
  expect(await style(win(page, 'Course: Essential Maths and Stats').getByRole('heading', { level: 4 }).first())).toMatchObject({ top: '12px', bottom: '4px' })
})

test.describe('the Episode window on a 390x844 phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('is a full height sheet with its tab, like the other windows', async ({ page, errors }) => {
    void errors
    await open(page, '1.1', 'lecture')
    const name = `${PART.lecture}: ${TITLE['1.1']}`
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
