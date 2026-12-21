// The practice test page in a real browser (docs/specs/practice-tests.md, "The test page"): a season test taken
// from the Roadmap window with a miss and the way to its lecture and back, a season test opened from an episode's
// Practice page, the final exam by keyboard alone, the
// two ways a test fails to load, the page at a phone's width and a laptop's, and the scored page under axe.
// The sample course's two tests hold every question kind of the format between them.
import type { Locator, Page } from '@playwright/test'
import { expectNoSeriousViolations } from './axe'
import { expect, serveRealCourses, settled, test, win } from './fixtures'
import { realTest, serveTests } from './serveTests'

const COURSE = '/course/sample-school/sample'
const SEASON_1 = `${COURSE}/seasons/season-1/test`
const FINAL = `${COURSE}/test`
const SEASON_TITLE = 'Season test: Season 1'
const FINAL_TITLE = 'Final exam: Sample Course'
// A real, long test: 20 questions drawn from a bank of many kinds, with code to print and steps to order.
const LONG = { url: '/course/mathematics/math-101/seasons/season-1/test', title: 'Season test: Lists and charts' }

test.beforeEach(async ({ page }) => {
  await serveRealCourses(page)
  await serveTests(page)
})

const question = (w: Locator, n: number, of: number) => w.getByRole('group', { name: `Question ${n} of ${of}` })
const score = (w: Locator, right: number, of: number) => w.getByRole('heading', { level: 2, name: `Your score: ${right} of ${of}` })
const review = (w: Locator) => w.getByRole('list', { name: 'Review' }).getByRole('listitem')

/** Neither the page nor the Test window's body scrolls sideways. */
async function expectNoSidewaysScroll(page: Page, label: string) {
  const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(scroll, `${label}: the page is no wider than the screen`).toBeLessThanOrEqual(inner)
  const [body, client] = await page.locator('.win-test .win-body').evaluate((el) => [el.scrollWidth, el.clientWidth])
  expect(body, `${label}: the window's content is no wider than the window`).toBeLessThanOrEqual(client)
}

/** Press Tab until `target` holds focus, as a keyboard user reaches it. */
async function tabTo(page: Page, target: Locator, most = 60) {
  for (let i = 0; i < most; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return
    await page.keyboard.press('Tab')
  }
  await expect(target, 'reached with Tab').toBeFocused()
}

test.describe('a season test, from the Roadmap window', () => {
  test('is taken with one miss, the miss opens its lecture, and the test keeps its score', async ({ page, errors }) => {
    void errors
    await page.goto(COURSE)
    const roadmap = win(page, 'Roadmap: Sample Course')
    await roadmap.getByRole('link', { name: 'Take the season test, season 1' }).click()
    await expect(page).toHaveURL(new RegExp(`${SEASON_1}$`))
    const w = win(page, SEASON_TITLE)
    await expect(w.getByRole('heading', { level: 1, name: SEASON_TITLE })).toBeVisible()
    await expect(w.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(w).toHaveAttribute('aria-modal', 'false')
    await expect(w.getByTestId('test-count')).toHaveText('0 of 3 answered')

    // A multiple choice question missed, the line with the mistake spotted, the output predicted.
    await question(w, 1, 3).getByRole('radio', { name: 'Sample choice B' }).check()
    await question(w, 2, 3).getByRole('radio', { name: 'Line 3: Sample line 3' }).check()
    await expect(question(w, 3, 3).getByText('placeholder code')).toBeVisible()
    await question(w, 3, 3).getByRole('textbox', { name: 'What it prints' }).fill('placeholder output')
    await expect(w.getByTestId('test-count')).toHaveText('3 of 3 answered')
    await w.getByRole('button', { name: 'Submit' }).click()

    await expect(score(w, 2, 3)).toBeFocused()
    await expect(question(w, 1, 3).getByRole('radio', { name: 'Sample choice B' })).toBeDisabled()
    await expect(review(w)).toHaveCount(3)
    await expect(review(w).nth(0)).toContainText('Question 1: Not quite.')
    await expect(review(w).nth(0)).toContainText('Your answer: Sample choice B')
    await expect(review(w).nth(0)).toContainText('The answer: Sample choice A')
    await expect(review(w).nth(1)).toContainText('Question 2: Right.')
    await expect(w.getByRole('link', { name: /^Lecture/ })).toHaveCount(1)

    // The miss links the lecture its question comes from, which opens in the Episode window.
    await review(w).nth(0).getByRole('link', { name: 'Lecture: Episode 1' }).click()
    await expect(page).toHaveURL(new RegExp(`${COURSE}/episode-1/lecture$`))
    await expect(win(page, 'Lecture: Episode 1').getByRole('heading', { level: 1, name: 'Episode 1' })).toBeVisible()
    // Back to the test: it is the same window, with its score and its locked answers.
    await page.goBack()
    await expect(score(w, 2, 3)).toBeVisible()
    await expect(question(w, 1, 3).getByRole('radio', { name: 'Sample choice B' })).toBeChecked()
    // And after a reload too: the test is kept for the browser tab.
    await page.reload()
    await expect(score(win(page, SEASON_TITLE), 2, 3)).toBeVisible()

    // A new test starts clean.
    await win(page, SEASON_TITLE).getByRole('button', { name: 'Take a new test' }).click()
    await expect(win(page, SEASON_TITLE).getByRole('heading', { level: 1 })).toBeFocused()
    await expect(win(page, SEASON_TITLE).getByTestId('test-count')).toHaveText('0 of 3 answered')
  })

  test('says how many questions have no answer before it scores a test with blanks', async ({ page, errors }) => {
    void errors
    await page.goto(SEASON_1)
    const w = win(page, SEASON_TITLE)
    await question(w, 2, 3).getByRole('radio', { name: 'Line 3: Sample line 3' }).check()
    await w.getByRole('button', { name: 'Submit' }).click()
    await expect(w.getByRole('alert')).toHaveText('2 questions have no answer.')
    await w.getByRole('link', { name: 'Go to question 1' }).click()
    await expect(question(w, 1, 3).getByRole('radio').first()).toBeFocused()
    await expect(page, 'the link moves inside the page: the address stays').toHaveURL(new RegExp(`${SEASON_1}$`))
    await w.getByRole('button', { name: 'Submit anyway' }).click()
    await expect(score(w, 1, 3)).toBeFocused()
    await expect(review(w).nth(0)).toContainText('Question 1: Not answered.')
  })
})

test.describe('a season test, from an episode\'s Practice page', () => {
  test('opens in the Test window from "Take the season test", and the Practice page stays open behind it', async ({ page, errors }) => {
    void errors
    await page.goto(`${COURSE}/episode-1/practice`)
    const practice = win(page, 'Practice: Episode 1')
    await expect(practice.getByRole('heading', { level: 1, name: 'Episode 1' })).toBeVisible()
    await practice.getByRole('link', { name: 'Take the season test: Season 1' }).click()
    await expect(page).toHaveURL(new RegExp(`${SEASON_1}$`))
    const w = win(page, SEASON_TITLE)
    await expect(w.getByRole('heading', { level: 1, name: SEASON_TITLE })).toBeVisible()
    await expect(practice).toBeVisible()
    // Back returns to the Practice page: the address, and the Episode window in front showing it, the Test window behind.
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`${COURSE}/episode-1/practice$`))
    await expect(practice).toHaveClass(/win-front/)
    await expect(w).not.toHaveClass(/win-front/)
    await expect(practice.getByRole('region', { name: 'Practice check' })).toBeVisible()
  })
})

test.describe('the final exam, by keyboard alone', () => {
  test('is answered, ordered and submitted without a pointer, and Enter in a number box does not submit it', async ({ page, errors }) => {
    void errors
    const bank = realTest('sample', null)!
    const [first, steps, last] = bank.questions
    if (first?.kind !== 'number' || steps?.kind !== 'order' || last?.kind !== 'number') throw new Error('the sample final should hold a number, an order and a number question')
    await page.goto(FINAL)
    const w = win(page, FINAL_TITLE)
    await expect(w.getByRole('heading', { level: 1, name: FINAL_TITLE })).toBeVisible()
    await settled(page)

    const one = question(w, 1, 3).getByRole('textbox')
    await tabTo(page, one)
    await page.keyboard.type(String(first.answer))
    await page.keyboard.press('Enter')
    await expect(w.getByTestId('test-count')).toHaveText('2 of 3 answered')
    await expect(w.getByRole('alert'), 'Enter in a number box does not submit: the alert stays empty').toHaveText('')
    await expect(w.getByRole('heading', { level: 2, name: /^Your score/ }), 'no score yet').toHaveCount(0)

    // The steps start out of order; each is moved up with its button until the list reads as the answer does.
    const list = question(w, 2, 3).getByRole('list', { name: 'Steps, in your order' })
    const order = () => list.getByRole('listitem').evaluateAll((items) => items.map((li) => li.getAttribute('data-step')))
    expect(await order()).not.toEqual(steps.answer)
    for (const [i, step] of steps.answer.entries()) {
      while ((await order()).indexOf(step) > i) {
        await tabTo(page, list.getByRole('button', { name: `Move up: ${step}` }))
        await page.keyboard.press('Enter')
      }
    }
    expect(await order()).toEqual(steps.answer)

    await tabTo(page, question(w, 3, 3).getByRole('textbox'))
    await page.keyboard.type(String(last.answer))
    await tabTo(page, w.getByRole('button', { name: 'Submit' }))
    await page.keyboard.press('Enter')
    await expect(score(w, 3, 3)).toBeFocused()
    await expect(review(w).nth(1)).toContainText(`Your answer: ${steps.answer.map((s, i) => `${i + 1}. ${s}`).join('; ')}`)
    await expect(w.getByRole('link', { name: /^Lecture/ })).toHaveCount(0)

    // From the score, Tab reaches "Take a new test", and Enter starts one.
    await tabTo(page, w.getByRole('button', { name: 'Take a new test' }))
    await page.keyboard.press('Enter')
    await expect(w.getByRole('heading', { level: 1 })).toBeFocused()
    await expect(w.getByTestId('test-count')).toHaveText('1 of 3 answered')
  })
})

// Founder ruling 2026-12-19 (docs/specs/episode-pages.md, "Practice page", "Typing a number").
test.describe('a number typed with a comma', () => {
  test('is refused: not counted, said at Submit, and named in the review with what was typed', async ({ page, errors }) => {
    void errors
    const bank = realTest('sample', null)!
    const [first, , last] = bank.questions
    if (first?.kind !== 'number' || last?.kind !== 'number') throw new Error('the sample final should start and end with a number question')
    await page.goto(FINAL)
    const w = win(page, FINAL_TITLE)
    await expect(w.getByRole('heading', { level: 1, name: FINAL_TITLE })).toBeVisible()
    const typed = `${first.answer},000`
    await question(w, 1, 3).getByRole('textbox').fill(typed)
    await question(w, 3, 3).getByRole('textbox').fill(String(last.answer))
    await expect(w.getByTestId('test-count')).toHaveText('2 of 3 answered')
    await w.getByRole('button', { name: 'Submit' }).click()
    await expect(w.getByRole('alert')).toHaveText('1 question has no answer. Use a point for decimals, like 0.5, and no commas in big numbers, like 2048.')
    await w.getByRole('button', { name: 'Submit anyway' }).click()
    await expect(w.getByRole('heading', { level: 2, name: /^Your score: [01] of 3$/ })).toBeFocused()
    await expect(review(w).first()).toContainText('Question 1: Has a comma, so not marked.')
    await expect(review(w).first()).toContainText(`Your answer: ${typed}`)
  })
})

test.describe('at 1280 px, a window opened while the Test window holds the reading place', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('opens beside the test, not over it', async ({ page, errors }) => {
    void errors
    await page.goto(SEASON_1)
    const w = win(page, SEASON_TITLE)
    await expect(question(w, 1, 3)).toBeVisible()
    await w.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Sample Course' }).click()
    const roadmap = win(page, 'Roadmap: Sample Course')
    await expect(roadmap).toBeVisible()
    const [t, r] = [(await w.boundingBox())!, (await roadmap.boundingBox())!]
    expect(r.x, 'the Roadmap window starts to the right of the test').toBeGreaterThanOrEqual(t.x + t.width)
    expect(r.x + r.width, 'and is whole on the screen').toBeLessThanOrEqual(1280)
  })
})

test.describe('a test that does not load', () => {
  // The browser logs each failed request, so these two do not use the console check.
  test('a test the server does not have is not on the menu, inside the window', async ({ page }) => {
    await page.goto(`${COURSE}/seasons/season-9/test`)
    const w = win(page, 'Season test')
    await expect(w.getByRole('heading', { level: 1, name: 'This is not on the menu' })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
  })

  test('a server error shows an alert, and Try again loads the test once the server answers', async ({ page }) => {
    let broken = true
    await serveTests(page, { answer: () => (broken ? { status: 500, json: { error: 'boom' } } : undefined) })
    await page.goto(SEASON_1)
    const w = win(page, SEASON_TITLE)
    await expect(w.getByRole('alert')).toHaveText('Could not load this test: Test request failed with status 500')
    await expect(w.getByRole('group')).toHaveCount(0)
    broken = false
    await w.getByRole('button', { name: 'Try again' }).click()
    await expect(question(w, 1, 3)).toBeVisible()
    await expect(w.getByText('Could not load this test')).toHaveCount(0)
    await expect(w.getByRole('alert'), 'the place for the blanks warning, empty').toHaveText('')
  })
})

for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`at ${size.width} px`, () => {
    test.use({ viewport: size })

    test('a long real test does not scroll sideways, before or after it is scored', async ({ page, errors }) => {
      void errors
      await page.goto(LONG.url)
      const w = win(page, LONG.title)
      await expect(question(w, 20, 20)).toBeVisible()
      await settled(page)
      if (size.width < 640) {
        // A phone: a full height sheet with a tab of its own.
        await expect(page.getByRole('navigation', { name: 'Open windows' }).getByRole('button', { name: LONG.title })).toHaveAttribute('aria-current', 'true')
        expect((await w.boundingBox())!.width).toBe(size.width)
      }
      await expectNoSidewaysScroll(page, 'not started')
      await w.getByRole('button', { name: 'Submit' }).click()
      await expect(w.getByRole('alert')).toContainText('have no answer.')
      // The warning comes up under Submit, at the foot of a long page: it is brought into view with its two ways on.
      await expect(w.getByRole('button', { name: 'Submit anyway' })).toBeInViewport({ ratio: 1 })
      await expect(w.getByRole('link', { name: /^Go to question \d+$/ })).toBeInViewport({ ratio: 1 })
      await expectNoSidewaysScroll(page, 'with blanks')
      // A second press of Submit, with the warning out of view under the foot of the window, brings it back.
      const body = w.locator('.win-body')
      const submit = w.getByRole('button', { name: 'Submit', exact: true })
      await submit.evaluate((el) => el.scrollIntoView({ block: 'end' }))
      await expect(w.getByRole('button', { name: 'Submit anyway' }), 'the warning sits under the foot of the window').not.toBeInViewport({ ratio: 1 })
      const before = await body.evaluate((el) => el.scrollTop)
      await submit.click()
      await expect(w.getByRole('button', { name: 'Submit anyway' })).toBeInViewport({ ratio: 1 })
      expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(before)
      await w.getByRole('button', { name: 'Submit anyway' }).click()
      await expect(w.getByRole('heading', { level: 2, name: /^Your score: \d+ of 20$/ })).toBeFocused()
      await expect(review(w)).toHaveCount(20)
      await expectNoSidewaysScroll(page, 'scored')
    })

    test('the page keeps to a reading column, in the middle of a window wider than it', async ({ page, errors }) => {
      void errors
      await page.goto(LONG.url)
      const w = win(page, LONG.title)
      await expect(question(w, 20, 20)).toBeVisible()
      if (size.width >= 1024) await w.getByRole('button', { name: `Maximise ${LONG.title}` }).click()
      await settled(page)
      const m = await w.locator('.test-page').evaluate((el) => {
        const body = el.closest('.win-body')!.getBoundingClientRect()
        const box = el.getBoundingClientRect()
        return { cap: getComputedStyle(el).maxWidth, rem: parseFloat(getComputedStyle(document.documentElement).fontSize), width: box.width, body: body.width, left: box.left - body.left, right: body.right - box.right }
      })
      // 52rem, whatever the window's width (docs/specs/practice-tests.md, "Access").
      expect(m.cap).toBe(`${52 * m.rem}px`)
      expect(m.width).toBeLessThanOrEqual(52 * m.rem)
      if (size.width >= 1024) {
        expect(m.body, 'the maximised window is wider than the column').toBeGreaterThan(52 * m.rem)
        expect(m.width).toBe(52 * m.rem)
        // The scroll bar takes its width from the right of the body, so the two sides differ by that at most.
        expect(Math.abs(m.left - m.right)).toBeLessThan(24)
      }
    })

    test('axe: a scored test, with its review and its locked answers', async ({ page, errors }) => {
      void errors
      await page.goto(SEASON_1)
      const w = win(page, SEASON_TITLE)
      await question(w, 1, 3).getByRole('radio', { name: 'Sample choice B' }).check()
      await w.getByRole('button', { name: 'Submit' }).click()
      await expect(w.getByRole('alert')).toBeVisible()
      await settled(page)
      await expectNoSeriousViolations(page, { label: `${SEASON_1} at ${size.width} px, with blanks`, campus: 'live' })
      await w.getByRole('button', { name: 'Submit anyway' }).click()
      await expect(score(w, 0, 3)).toBeFocused()
      await expectNoSeriousViolations(page, { label: `${SEASON_1} at ${size.width} px, scored`, campus: 'live' })
    })
  })
}
