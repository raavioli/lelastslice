import type { Page } from '@playwright/test'
import { boxOf, expect, LARGE, map, serveStandIn, settled, test, visit, win } from './fixtures'

const NOTES = 'Notes with the TA'
const COURSE = 'Roadmap: Large Course'

// Drag from a point to another with the real mouse.
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 4 })
  await page.mouse.up()
}
const titleBar = async (page: Page, name: string) => (await win(page, name).getByTestId('titlebar').boundingBox())!
const z = (page: Page, name: string) => win(page, name).evaluate((e) => Number(getComputedStyle(e).zIndex))

test.describe('a 1280x800 window', () => {
  test('opens from a click on a course building, moves by its title bar and resizes from its corner', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await page.getByRole('button', { name: 'Course: Large Course', exact: true }).click()
    await expect(win(page, COURSE)).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/course/${LARGE}$`))
    await settled(page)
    const before = await boxOf(page, COURSE)
    const bar = await titleBar(page, COURSE)
    await drag(page, { x: bar.x + 30, y: bar.y + bar.height / 2 }, { x: bar.x + 30 - 120, y: bar.y + bar.height / 2 + 60 })
    const moved = await boxOf(page, COURSE)
    expect(Math.round(moved.x - before.x)).toBe(-120)
    expect(Math.round(moved.y - before.y)).toBe(60)
    // Resize from the south east corner.
    const grip = (await win(page, COURSE).getByTestId('resize-se').boundingBox())!
    await drag(page, { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }, { x: grip.x + grip.width / 2 + 50, y: grip.y + grip.height / 2 + 40 })
    const grown = await boxOf(page, COURSE)
    expect(Math.round(grown.width - moved.width)).toBe(50)
    expect(Math.round(grown.height - moved.height)).toBe(40)
  })

  test('cannot be dragged out of the viewport, nor shrunk below its minimum', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    const bar = await titleBar(page, NOTES)
    await drag(page, { x: bar.x + 30, y: bar.y + 10 }, { x: 1279, y: 799 })
    const b = await boxOf(page, NOTES)
    const main = (await page.locator('.site-main').boundingBox())!
    expect(b.x + b.width).toBeLessThanOrEqual(main.x + main.width + 1)
    expect(b.y + b.height).toBeLessThanOrEqual(main.y + main.height + 1)
    const nw = (await win(page, NOTES).getByTestId('resize-nw').boundingBox())!
    await drag(page, { x: nw.x + 9, y: nw.y + 9 }, { x: 1200, y: 780 })
    const small = await boxOf(page, NOTES)
    expect(small.width).toBeGreaterThanOrEqual(279)
    expect(small.height).toBeGreaterThanOrEqual(159)
    expect(small.width).toBeLessThan(300)
  })

  test('two windows open at once; a click brings the one behind to the front, and the address follows', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
    await expect(win(page, 'Registration')).toBeVisible()
    await expect(win(page, NOTES)).toBeVisible()
    await expect(page).toHaveURL(/\/registrar$/)
    expect(await z(page, 'Registration')).toBeGreaterThan(await z(page, NOTES))
    await win(page, NOTES).click({ position: { x: 100, y: 6 } }) // the strip of its title bar the front window leaves showing
    expect(await z(page, NOTES)).toBeGreaterThan(await z(page, 'Registration'))
    await expect(page).toHaveURL(/\/notes$/)
  })

  test('minimises to a tab in the tray and restores from it', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await win(page, NOTES).getByRole('button', { name: `Minimise ${NOTES}` }).click()
    await expect(win(page, NOTES)).toHaveCount(0)
    const tab = page.getByRole('toolbar', { name: 'Minimised windows' }).getByRole('button', { name: NOTES })
    await expect(tab).toBeVisible()
    await tab.click()
    await expect(win(page, NOTES)).toBeVisible()
    await expect(page.getByRole('toolbar', { name: 'Minimised windows' })).toHaveCount(0)
  })

  test('maximises, restores, and closes back to /', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    const w = win(page, NOTES)
    const normal = await boxOf(page, NOTES)
    await w.getByRole('button', { name: `Maximise ${NOTES}` }).click()
    const big = await boxOf(page, NOTES)
    const main = (await page.locator('.site-main').boundingBox())!
    expect(Math.round(big.width)).toBe(Math.round(main.width))
    await w.getByRole('button', { name: `Restore ${NOTES}` }).click()
    expect(Math.round((await boxOf(page, NOTES)).width)).toBe(Math.round(normal.width))
    await w.getByRole('button', { name: `Close ${NOTES}` }).click()
    await expect(win(page, NOTES)).toHaveCount(0)
    await expect(page).toHaveURL(/\/$/)
  })

  test('a reload restores the layout, and the windows that were open', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    const bar = await titleBar(page, NOTES)
    await drag(page, { x: bar.x + 30, y: bar.y + bar.height / 2 }, { x: bar.x + 30 + 90, y: bar.y + bar.height / 2 + 45 })
    const grip = (await win(page, NOTES).getByTestId('resize-se').boundingBox())!
    await drag(page, { x: grip.x + 9, y: grip.y + 9 }, { x: grip.x + 9 + 30, y: grip.y + 9 + 20 })
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
    await expect(win(page, 'Registration')).toBeVisible()
    const notes = await boxOf(page, NOTES)
    const reg = await boxOf(page, 'Registration')
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    for (const [name, want] of [[NOTES, notes], ['Registration', reg]] as const) {
      await expect(win(page, name)).toBeVisible()
      const got = await boxOf(page, name)
      expect([Math.round(got.x), Math.round(got.y), Math.round(got.width), Math.round(got.height)], name).toEqual([Math.round(want.x), Math.round(want.y), Math.round(want.width), Math.round(want.height)])
    }
  })

  test('Escape closes the frontmost window only; F6 switches; Alt+arrows move and Alt+Shift+arrows resize', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    expect(await win(page, NOTES).evaluate((e) => e.contains(document.activeElement))).toBe(true)
    const a = await boxOf(page, NOTES)
    await page.keyboard.press('Alt+ArrowRight')
    await page.keyboard.press('Alt+ArrowDown')
    const b = await boxOf(page, NOTES)
    expect([Math.round(b.x - a.x), Math.round(b.y - a.y)]).toEqual([16, 16])
    await page.keyboard.press('Alt+Shift+ArrowRight')
    expect(Math.round((await boxOf(page, NOTES)).width - b.width)).toBe(16)
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
    await expect(win(page, 'Registration')).toBeVisible()
    await page.keyboard.press('F6')
    await expect(page).toHaveURL(/\/notes$/)
    await page.keyboard.press('Escape')
    await expect(win(page, NOTES)).toHaveCount(0)
    await expect(win(page, 'Registration')).toBeVisible()
    await expect(page).toHaveURL(/\/registrar$/)
  })
})

test.describe('addresses', () => {
  test('/registrar opens the campus with the Registration window up', async ({ page, errors }) => {
    void errors
    await page.goto('/registrar')
    await expect(map(page)).toBeVisible()
    await expect(win(page, 'Registration').getByRole('heading', { name: 'Sign in or create an account' })).toBeVisible()
  })

  // No console error check: the browser logs the 400 this test makes on purpose.
  test('/registrar/confirm shows Confirm in the window, clears the token and posts only on the click', async ({ page }) => {
    const posts: string[] = []
    page.on('request', (r) => r.method() === 'POST' && posts.push(r.url()))
    await page.route('**/api/auth/magic-link/verify', (route) => route.fulfill({ status: 400, json: { error: 'link' } }))
    await page.goto('/registrar/confirm#token=tok-1')
    const w = win(page, 'Registration')
    await expect(w.getByRole('button', { name: 'Confirm sign in' })).toBeEnabled()
    expect(page.url()).not.toContain('tok-1')
    await page.waitForTimeout(400)
    expect(posts.filter((u) => u.includes('verify'))).toEqual([])
    await w.getByRole('button', { name: 'Confirm sign in' }).click()
    await expect.poll(() => posts.filter((u) => u.includes('verify')).length).toBe(1)
  })

  test('/notes and /course/:school/:course open their windows', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    await page.goto(`/course/${LARGE}`)
    await expect(win(page, COURSE)).toBeVisible()
  })
})

test.describe('the windows over the classroom', () => {
  test.beforeEach(async ({ page, errors }) => {
    void errors
    // The desk holds only bookmarks: two folders, the cheat sheet of 1.4 and the flash cards of 1.9, are bookmarked before the page loads.
    const notes = {
      v: 1,
      courses: { [LARGE]: { notes: [], reminders: [], bookmarks: [{ id: 'b1', episode: 's1-e4', part: 'handout' }, { id: 'b2', episode: 's1-e9', part: 'deck' }] } },
    }
    await page.addInitScript((json) => localStorage.setItem('lls.notes.v1', json), JSON.stringify(notes))
    await page.goto('/')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Large Course')
  })

  test('picking Season 2 in the Roadmap window changes the season test on the teacher\'s desk, the desk folders stay', async ({ page }) => {
    const w = win(page, COURSE)
    await expect(w).toBeVisible()
    const folders = page.getByRole('button', { name: /^(Cheat sheet|Flash cards): \d+\.\d+, lesson .+, Season 1, Large Course, bookmarked$/ })
    await expect(folders).toHaveCount(2)
    await expect(page.getByRole('button', { name: 'Season test: Season 1, Large Course', exact: true })).toBeAttached()
    await w.getByRole('button', { name: 'Season 2, 9 episodes' }).click()
    await expect(page.getByRole('button', { name: 'Season test: Season 2, Large Course', exact: true })).toBeAttached()
    await expect(page.getByRole('button', { name: 'Season test: Season 1, Large Course', exact: true })).toHaveCount(0)
    await expect(folders).toHaveCount(2)
  })

  test('a season picked by keyboard keeps the tooltip of the folder the mouse rests on, and removing its bookmark by keyboard drops it', async ({ page }) => {
    const w = win(page, COURSE)
    await expect(w).toBeVisible()
    await page.getByRole('button', { name: 'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked', exact: true }).hover()
    await expect(page.getByRole('tooltip', { includeHidden: true })).toHaveText('1.4: Maths of S1 E4')
    await w.getByRole('button', { name: 'Season 2, 9 episodes' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Season test: Season 2, Large Course', exact: true })).toBeAttached()
    // The desk no longer follows the season, so the folder under the mouse stays and so does its tooltip.
    await expect(page.getByRole('tooltip', { includeHidden: true })).toHaveText('1.4: Maths of S1 E4')
    // Taking the bookmark off from the keyboard removes the folder, and its tooltip goes with it.
    const toggle = w.getByRole('button', { name: 'Bookmark Cheat sheet, 1.4' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await toggle.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /^Cheat sheet: 1\.4, / })).toHaveCount(0)
    await expect(page.getByRole('tooltip', { includeHidden: true })).toHaveCount(0)
  })

  test('a desk folder opens its flash cards page, and Back returns to the campus with the window', async ({ page }) => {
    await serveStandIn(page, 'ai-engineering', 'large-course', 's1-e9')
    const w = win(page, COURSE)
    await expect(w).toBeVisible()
    await page.getByRole('button', { name: 'Flash cards: 1.9, lesson Maths of S1 E9, Season 1, Large Course, bookmarked', exact: true }).click()
    await expect(page).toHaveURL(/\/course\/ai-engineering\/large-course\/s1-e9\/deck$/)
    await expect(page.getByRole('group', { name: /^Card 1 of 4/ })).toBeVisible()
    await page.goBack()
    await expect(map(page)).toBeVisible()
    await expect(w).toBeVisible()
  })

  test('the desk opens Notes with the TA', async ({ page }) => {
    await page.getByRole('button', { name: 'Your desk: notes, reminders and bookmarks, Large Course', exact: true }).click()
    const w = win(page, NOTES)
    await expect(w).toBeVisible()
    await expect(page).toHaveURL(/\/notes$/)
    await expect(w.getByText(/kept on this device for now/i)).toBeVisible()
    await expect(w.getByText('TA: coming soon')).toBeVisible()
  })

  test('the TA cubicle opens Notes with the TA panel focused', async ({ page }) => {
    await page.getByRole('button', { name: 'TA: opening soon, Large Course', exact: true }).click()
    const w = win(page, NOTES)
    await expect(w).toBeVisible()
    await expect(w.getByRole('region', { name: 'TA chat' })).toBeFocused()
  })
})

test.describe('a 390x844 phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('windows are full height sheets, switched with tabs', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
    await expect(win(page, 'Registration')).toBeVisible()
    await expect(win(page, NOTES)).toHaveCount(0)
    const main = (await page.locator('.site-main').boundingBox())!
    const sheet = await boxOf(page, 'Registration')
    expect(Math.round(sheet.width)).toBe(390)
    expect(sheet.height).toBeGreaterThan(main.height - 60)
    const tabs = page.getByRole('navigation', { name: 'Open windows' })
    await tabs.getByRole('button', { name: NOTES }).click()
    await expect(win(page, NOTES)).toBeVisible()
    await expect(win(page, 'Registration')).toHaveCount(0)
    await expect(win(page, NOTES).getByRole('button', { name: /^Minimise/ })).toHaveCount(0)
  })
})
