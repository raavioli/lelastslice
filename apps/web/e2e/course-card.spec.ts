// The course card in the Roadmap window (docs/specs/course-card.md, "The card in the Roadmap window"), on the real
// catalogue with the sample course given a card: a code, a summary, a kitchen picture and two prerequisites.
import type { Page } from '@playwright/test'
import { CARD, expect, realCatalogue, serveCardCourse, TALL_PICTURE, test, win } from './fixtures'

const HOME = `/course/${CARD.school}/${CARD.course}`
const courses = realCatalogue().schools.flatMap((school) => school.courses.map((course) => ({ school, course })))
const titled = (slug: string) => {
  const found = courses.find((c) => c.course.slug === slug)
  if (!found) throw new Error(`the live campus should serve ${slug}`)
  return { title: found.course.title, home: `/course/${found.school.slug}/${slug}` }
}
const SAMPLE = titled(CARD.course)
// The catalogue lists a course's prerequisites in the database's order, whatever order its course.json names them in.
// The fixture sorts them by code unit, the same order for these two slugs, which differ at their first letter.
const REQUIRED = [...CARD.prerequisites].sort().map(titled)
const requires = (page: Page) => win(page, `Roadmap: ${SAMPLE.title}`).getByRole('list', { name: 'Requires' })

test.beforeEach(async ({ page }) => {
  await serveCardCourse(page)
})

test('the Roadmap window shows the code, the summary and the kitchen picture, under the school and above the season test picker', async ({ page, errors }) => {
  void errors
  await page.goto(HOME)
  const w = win(page, `Roadmap: ${SAMPLE.title}`)
  await expect(w.getByText(CARD.code, { exact: true })).toBeVisible()
  await expect(w.getByText(CARD.summary, { exact: true })).toBeVisible()
  const picture = w.getByRole('img', { name: CARD.alt })
  await expect(picture).toBeVisible()
  // The picture is served at its address and drawn: an image that did not load has no natural width.
  await expect(picture).toHaveAttribute('src', `/api/courses/${CARD.course}/kitchen-picture`)
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { message: 'the kitchen picture loads' }).toBe(true)
  const y = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!.y
  const school = await y(w.getByText('Sample School', { exact: true }))
  const picker = await y(w.getByRole('heading', { level: 4, name: /^Season test/ }))
  for (const part of [w.getByText(CARD.code, { exact: true }), w.getByText(CARD.summary, { exact: true }), picture, requires(page)]) {
    expect(await y(part), 'under the school').toBeGreaterThan(school)
    expect(await y(part), 'above the season test picker').toBeLessThan(picker)
  }
})

test('Requires lists each prerequisite in the order the catalogue sends, as a link to its course window named by its title', async ({ page, errors }) => {
  void errors
  await page.goto(HOME)
  const links = requires(page).getByRole('link')
  await expect(links).toHaveText(REQUIRED.map((r) => r.title))
  expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual(REQUIRED.map((r) => r.home))
})

test('following a Requires link by keyboard shows that course in the same window, focus stays in it, and Back returns', async ({ page, errors }) => {
  void errors
  await page.goto(HOME)
  const to = REQUIRED[0]!
  const link = requires(page).getByRole('link', { name: to.title, exact: true })
  await link.focus()
  await page.keyboard.press('Enter')
  const next = win(page, `Roadmap: ${to.title}`)
  await expect(next).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`${to.home}$`))
  await expect(page.getByRole('dialog')).toHaveCount(1)
  // Focus is on the title of the course now shown, so the next Tab goes on from there, inside the window.
  await expect(next.getByRole('heading', { level: 3, name: to.title })).toBeFocused()
  // That course has no card field and no prerequisite: no card.
  await expect(next.locator('.course-card')).toHaveCount(0)
  await expect(next.getByRole('heading', { name: 'Requires' })).toHaveCount(0)
  await page.keyboard.press('Tab')
  expect(await next.evaluate((el) => el.contains(document.activeElement) && el !== document.activeElement), 'Tab from the title stays in the window').toBe(true)

  await page.goBack()
  const back = win(page, `Roadmap: ${SAMPLE.title}`)
  await expect(back).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`${HOME}$`))
  await expect(back.getByText(CARD.code, { exact: true })).toBeVisible()
  await expect(back.getByRole('heading', { level: 3, name: SAMPLE.title })).toBeFocused()
})

for (const size of [
  { name: 'a window', width: 1280, height: 800, beside: true },
  { name: 'the phone sheet', width: 390, height: 780, beside: false },
]) {
  test(`a kitchen picture drawn 2400 wide stays inside ${size.name}`, async ({ page, errors }) => {
    void errors
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto(HOME)
    const w = win(page, `Roadmap: ${SAMPLE.title}`)
    const picture = w.getByRole('img', { name: CARD.alt })
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: 'the picture is drawn 2400 wide' }).toBe(2400)
    const body = w.locator('.win-body')
    const [p, b] = [(await picture.boundingBox())!, (await body.boundingBox())!]
    expect(p.x, 'left edge inside the window').toBeGreaterThanOrEqual(b.x)
    expect(p.x + p.width, 'right edge inside the window').toBeLessThanOrEqual(b.x + b.width)
    expect(p.width, 'a picture, not a speck').toBeGreaterThan(100)
    // Nothing in the window scrolls sideways.
    expect(await body.evaluate((el) => el.scrollWidth - el.clientWidth), 'no sideways scroll').toBeLessThanOrEqual(0)
    // The picture keeps its shape: 4 to 3.
    expect(p.width / p.height).toBeCloseTo(4 / 3, 1)
    // At most 220 wide and 220 high, its border included.
    expect(p.width, 'at most 220 wide').toBeLessThanOrEqual(220)
    expect(p.height, 'at most 220 high').toBeLessThanOrEqual(220)
    // Beside the words where the window is wide, under them where it is narrow.
    const words = (await w.locator('.card-words').boundingBox())!
    if (size.beside) {
      expect(p.x, 'to the right of the words').toBeGreaterThanOrEqual(words.x + words.width)
      expect(p.y, 'level with the words, not under them').toBeLessThan(words.y + words.height)
    } else {
      expect(p.y, 'under the words').toBeGreaterThanOrEqual(words.y + words.height)
      expect(Math.abs(p.x - words.x), 'at the left edge, where the words start').toBeLessThanOrEqual(1)
    }
  })
}

test('a kitchen picture drawn three times as tall as wide is at most 220 high', async ({ page, errors }) => {
  void errors
  // Registered after the one in beforeEach, so this picture is the one served.
  await serveCardCourse(page, TALL_PICTURE)
  await page.goto(HOME)
  const picture = win(page, `Roadmap: ${SAMPLE.title}`).getByRole('img', { name: CARD.alt })
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]), { message: 'the tall picture is drawn' }).toEqual([600, 1800])
  const p = (await picture.boundingBox())!
  expect(p.height, 'at most 220 high').toBeLessThanOrEqual(220)
  expect(p.width, 'at most 220 wide').toBeLessThanOrEqual(220)
  expect(p.height, 'a picture, not a speck').toBeGreaterThan(100)
  // The box is not the picture's own shape (1 to 3), so the picture keeps its shape only because it is fitted whole
  // inside the box, not stretched to fill it.
  expect(p.width / p.height, 'the box is wider than the picture is').toBeGreaterThan(0.5)
  expect(await picture.evaluate((img) => getComputedStyle(img).objectFit), 'the picture is fitted whole, not stretched').toBe('contain')
})

test('Back straight after a Requires link moves focus afresh to the title of the course that returns', async ({ page, errors }) => {
  void errors
  await page.goto(HOME)
  const to = REQUIRED[0]!
  await requires(page).getByRole('link', { name: to.title, exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(win(page, `Roadmap: ${to.title}`).getByRole('heading', { level: 3, name: to.title })).toBeFocused()
  // Focus is on the title and nothing else is pressed. Note every element focus arrives on from here.
  await page.evaluate(() => {
    const seen: string[] = []
    ;(window as unknown as { __arrivals: string[] }).__arrivals = seen
    document.addEventListener('focusin', (e) => seen.push(`${(e.target as Element).tagName}: ${(e.target as Element).textContent}`))
  })
  await page.goBack()
  const back = win(page, `Roadmap: ${SAMPLE.title}`)
  await expect(back.getByRole('heading', { level: 3, name: SAMPLE.title })).toBeFocused()
  // A focus event on the title is what tells a screen reader which course is shown now.
  expect(await page.evaluate(() => (window as unknown as { __arrivals: string[] }).__arrivals), 'focus arrived on the title').toContain(`H3: ${SAMPLE.title}`)
})

test('in a short window scrolled down, the course that Back returns starts at its title, and the page does not jump', async ({ page, errors }) => {
  void errors
  await page.setViewportSize({ width: 1280, height: 420 })
  await page.goto(HOME)
  const to = REQUIRED[0]!
  await requires(page).getByRole('link', { name: to.title, exact: true }).focus()
  await page.keyboard.press('Enter')
  const next = win(page, `Roadmap: ${to.title}`)
  await expect(next.getByRole('heading', { level: 3, name: to.title })).toBeFocused()
  // The learner reads down the roadmap: focus on its last link scrolls the window far below the title.
  await next.getByRole('list', { name: 'Roadmap' }).getByRole('link').last().focus()
  expect(await next.locator('.win-body').evaluate((el) => el.scrollTop), 'the window is scrolled down before Back').toBeGreaterThan(0)
  await page.goBack()
  const back = win(page, `Roadmap: ${SAMPLE.title}`)
  const title = back.getByRole('heading', { level: 3, name: SAMPLE.title })
  await expect(title).toBeFocused()
  const body = back.locator('.win-body')
  expect(await body.evaluate((el) => el.scrollTop), 'the course starts at the top of the window').toBe(0)
  const [t, b] = [(await title.boundingBox())!, (await body.boundingBox())!]
  expect(t.y, 'the title is not above the fold').toBeGreaterThanOrEqual(b.y)
  expect(t.y + t.height, 'the title is not below the fold').toBeLessThanOrEqual(b.y + b.height)
  expect(await page.evaluate(() => [window.scrollX, window.scrollY]), 'the page itself has not moved').toEqual([0, 0])
})
