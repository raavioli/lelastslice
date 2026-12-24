// A lecture read as pages or by scrolling, in a real browser (docs/specs/episode-pages.md, "Lecture page"; LLS-167),
// in the Episode window over the campus, on math-101's vectors (it has a video) and logarithms (it has none).
// The mode is seeded with an init script, as the device would hold it.
import type { Locator, Page } from '@playwright/test'
import { expectNoSeriousViolations } from './axe'
import { expect, map, serveRealCourses, serveVideoEpisode, test, VIDEO_EPISODE, win } from './fixtures'

const HOME = '/course/mathematics/math-101'
const EPISODES = { vectors: 'Vectors', logarithms: 'Logarithms' } as const
type Episode = keyof typeof EPISODES
const BEATS = ['Cold open', 'The trick', 'What this really is', 'Formula beside code', 'The catch', 'Next']
const LECTURE_KEY = 'lls.lecture.v1'

const lecture = (page: Page) => win(page, 'Lecture')

/** Opens an episode's lecture with the device holding `mode`; `hash` is the `#` part of the address. */
async function open(page: Page, episode: Episode, mode: 'pages' | 'scroll' | null, hash = '', served = false) {
  if (mode) await page.addInitScript(([k, m]) => window.localStorage.setItem(k!, JSON.stringify({ v: 1, mode: m })), [LECTURE_KEY, mode])
  if (!served) await serveRealCourses(page) // `served`: the caller already did, so a route is not added twice
  await page.goto(`${HOME}/${episode}/lecture${hash}`)
  await expect(lecture(page).getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const SIZES = [
  { name: '390x844', width: 390, height: 844 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '820x1180', width: 820, height: 1180 },
  { name: '1180x820', width: 1180, height: 820 },
] as const

const body = (page: Page) => lecture(page).locator('.win-body')
const pager = (page: Page) => lecture(page).getByRole('navigation', { name: 'Lecture pages' })
const next = (page: Page) => pager(page).getByRole('button', { name: /^Next/ })
const back = (page: Page) => pager(page).getByRole('button', { name: /^Back/ })
const beatHeadings = (page: Page) => lecture(page).locator('.beat > h2')

test.describe('print', () => {
  test('gives every beat and every figure in page mode, and no switch or pager', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    for (let i = 0; i < 2; i++) await next(page).click() // page 3: print gives every beat from wherever the learner is
    await expect(pager(page).locator('.pager-at')).toHaveText('Page 3 of 6')
    await expect(lecture(page).locator('.beat-current')).toHaveCount(1)
    await expect(beatHeadings(page)).toHaveCount(6)
    // On screen only the current beat shows.
    await expect(lecture(page).locator('.beat:visible')).toHaveCount(1)
    // vectors has a video, so in page mode its button is on screen: the print check below cannot pass on an absent node.
    const watchButton = lecture(page).getByRole('button', { name: 'Watch the video in the Roadmap' })
    await expect(watchButton).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(lecture(page).locator('.beat:visible')).toHaveCount(6)
    for (const name of BEATS) await expect(lecture(page).getByRole('heading', { level: 2, name, exact: true })).toBeVisible()
    await expect(lecture(page).locator('.lecture-intro .summary'), 'the intro prints, whatever page was shown').toBeVisible() // rule: intro-on-page-1-only (screen only)
    const figures = await lecture(page).locator('.figure').count()
    expect(figures).toBeGreaterThan(0)
    // Playwright's :visible needs a box with a size, and a lazy picture below the fold that has no caption has none until it loads
    // (a browser loads every lazy picture to print). So ask the style, not the size: no figure is display none or hidden.
    const shown = await lecture(page).locator('.figure').evaluateAll((els) => els.filter((e) => e.checkVisibility({ visibilityProperty: true })).length)
    expect(shown, 'every figure of the lecture prints, as in Scroll').toBe(figures)
    // Hidden is no width at all.
    const widths = await lecture(page).locator('.figure').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))
    expect(widths.filter((w) => w === 0)).toEqual([])
    await expect(lecture(page).getByRole('group', { name: 'Show as' })).toBeHidden()
    await expect(lecture(page).locator('.pager')).toBeHidden()
    await expect(watchButton, 'print leaves the way to the video out').toBeHidden()
  })
})

for (const size of SIZES) {
  test.describe(`turning pages at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } })

    test('keeps Next in view on every page, starts each page at its heading, and leaves the campus where it was', async ({ page, errors }) => {
      void errors
      await open(page, 'vectors', 'pages')
      await page.evaluate(() =>
        document.addEventListener('focusin', (e) => {
          const el = document.querySelector('.win-episode .win-body')!
          if (e.target instanceof Element && e.target.matches('.beat-current > h2')) {
            const edge = el.querySelector('.show-switch')!.getBoundingClientRect().bottom // the stuck switch's rendered bottom
            ;(window as unknown as { __turn: unknown }).__turn = { top: e.target.getBoundingClientRect().top - edge, atEnd: el.scrollTop + el.clientHeight >= el.scrollHeight - 1 }
          }
        }),
      )
      const campus = await map(page).boundingBox()
      for (let at = 0; at < BEATS.length; at++) {
        if (at > 0) await next(page).click()
        const name = BEATS[at]!
        const h = lecture(page).getByRole('heading', { level: 2, name, exact: true })
        await expect(h).toBeVisible()
        if (at > 0) await expect(h).toBeFocused()
        await expect(pager(page).getByText(`Page ${at + 1} of 6`)).toBeVisible()
        // The pager is inside the window's body, in view without scrolling (after a turn: the page's own heading is at the top then).
        const [b, p] = [(await body(page).boundingBox())!, (await pager(page).boundingBox())!]
        if (at > 0) {
          expect(p.y, `${name}: pager top`).toBeGreaterThanOrEqual(b.y - 1)
          expect(p.y + p.height, `${name}: pager bottom`).toBeLessThanOrEqual(b.y + b.height + 1)
        }
        if (at > 0) {
          // The heading is at the top of the body, unless the body could not scroll that far. Read at the very moment the
          // heading took focus (the page's own turn): a lazy picture that loads later grows the page below the heading,
          // and the body could then scroll further than it could when the page turned.
          const { top, atEnd } = await page.evaluate(() => (window as unknown as { __turn: { top: number; atEnd: boolean } }).__turn)
          expect(Math.abs(top) <= 1 || (atEnd && top >= -1), `${name}: heading ${top}px below the switch at the top of the body, at end ${atEnd}`).toBe(true)
        }
      }
      expect(await map(page).boundingBox()).toEqual(campus)
      expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0])
      await expect(next(page)).toBeDisabled()
      await back(page).click()
      await expect(lecture(page).getByRole('heading', { level: 2, name: 'The catch', exact: true })).toBeFocused()
    })
  })
}

test.describe('the arrow keys', () => {
  const at = (page: Page) => pager(page).locator('.pager-at')

  test('right, right, left lands on page 2', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowLeft')
    await expect(at(page)).toHaveText('Page 2 of 6')
    await expect(lecture(page).getByRole('heading', { level: 2, name: 'The trick', exact: true })).toBeFocused()
  })

  test('four arrows in a row land on page 5, and a late address change does not pull it back', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
    await expect(at(page)).toHaveText('Page 5 of 6')
    await page.waitForTimeout(400) // a late address change from an earlier turn must not pull the page back
    await expect(at(page)).toHaveText('Page 5 of 6')
    await expect(page).toHaveURL(/\/vectors\/lecture#the-catch$/)
  })

  test('a code block and a plot handle keep their own arrows', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    // Find the pages that hold each, by turning through them.
    const seen = { code: false, slider: false }
    for (let i = 0; i < BEATS.length; i++) {
      const here = (await at(page).textContent())!
      const code = lecture(page).locator('.beat-current pre')
      const slider = lecture(page).locator('.beat-current [role="slider"]')
      if ((await code.count()) > 0) {
        seen.code = true
        await code.first().focus()
        await page.keyboard.press('ArrowRight')
        await expect(at(page), 'code block').toHaveText(here)
      }
      if ((await slider.count()) > 0) {
        seen.slider = true
        await slider.first().focus()
        const value = await slider.first().getAttribute('aria-valuenow')
        expect(value, 'the handle has a value').not.toBeNull()
        await page.keyboard.press('ArrowRight')
        await expect(at(page), 'plot handle, after the right arrow').toHaveText(here)
        await expect(slider.first(), 'the handle took the arrow').not.toHaveAttribute('aria-valuenow', value!)
        await page.keyboard.press('ArrowLeft')
        await expect(at(page), 'plot handle, after the left arrow').toHaveText(here)
      }
      if (i < BEATS.length - 1) await next(page).click()
    }
    expect(seen, 'a code block and a plot handle were both met').toEqual({ code: true, slider: true })
  })

  test('Scroll mode has no arrow turning', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'scroll')
    await page.keyboard.press('ArrowRight')
    await expect(pager(page)).toHaveCount(0)
    // Nothing was turned behind the scenes: the pages open on the first.
    await lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Pages' }).click()
    await expect(pager(page).locator('.pager-at')).toHaveText('Page 1 of 6')
  })
})

test.describe('swiping', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  const at = (page: Page) => pager(page).locator('.pager-at')

  /** One finger from (x0, y0) to (x1, y1) on `target`, as touch events (Playwright's "Touch events (legacy)": dispatchEvent). */
  async function swipe(target: Locator, from: [number, number], to: [number, number], fingers = 1) {
    const point = (id: number, [x, y]: [number, number]) => ({ identifier: id, clientX: x, clientY: y })
    const start = Array.from({ length: fingers }, (_, i) => point(i, from))
    const end = Array.from({ length: fingers }, (_, i) => point(i, to))
    await target.dispatchEvent('touchstart', { touches: start, changedTouches: start, targetTouches: start })
    await target.dispatchEvent('touchmove', { touches: end, changedTouches: end, targetTouches: end })
    await target.dispatchEvent('touchend', { touches: [], changedTouches: end, targetTouches: [] })
  }

  test('left turns forward and right turns back', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    const shown = lecture(page).locator('.beat-current')
    await swipe(shown.locator('h2'), [250, 300], [100, 300])
    await expect(at(page)).toHaveText('Page 2 of 6')
    await swipe(lecture(page).locator('.beat-current h2'), [100, 300], [250, 300])
    await expect(at(page)).toHaveText('Page 1 of 6')
  })

  test('a swipe that is too short, mostly vertical or with two fingers turns nothing', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    const h = () => lecture(page).locator('.beat-current h2')
    await swipe(h(), [250, 300], [200, 300]) // 50 px
    await swipe(h(), [250, 300], [150, 420]) // 100 across, 120 down
    await swipe(h(), [250, 300], [100, 300], 2)
    await expect(at(page)).toHaveText('Page 1 of 6')
    await swipe(h(), [250, 300], [150, 300]) // and the right one still turns
    await expect(at(page)).toHaveText('Page 2 of 6')
  })

  test('a swipe on the code block, a formula or a figure turns nothing', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    for (let i = 0; i < 3; i++) await next(page).click()
    await expect(at(page)).toHaveText('Page 4 of 6')
    // Each of the three is on this page: a renamed class would otherwise leave the others to pass alone.
    for (const sel of ['pre', '.formula', '.figure']) expect(await lecture(page).locator('.beat-current').locator(sel).count(), sel).toBeGreaterThan(0)
    const owners = lecture(page).locator('.beat-current').locator('pre, .formula, .figure')
    for (const owner of await owners.all()) await swipe(owner, [250, 300], [100, 300])
    await expect(at(page)).toHaveText('Page 4 of 6')
  })

  test('Scroll mode has no swipe turning', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'scroll')
    await swipe(lecture(page).locator('.beat h2').first(), [250, 300], [100, 300])
    await expect(pager(page)).toHaveCount(0)
    await expect(lecture(page).locator('.beat:visible')).toHaveCount(6)
    // Nothing was turned behind the scenes: the pages open on the first.
    await lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Pages' }).click()
    await expect(at(page)).toHaveText('Page 1 of 6')
  })
})

test.describe('addresses and the choice', () => {
  const at = (page: Page) => pager(page).locator('.pager-at')
  const switchTo = (page: Page, name: 'Pages' | 'Scroll') => lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name }).click()

  /** How far a beat's heading is below the stuck switch's rendered bottom. */
  const below = (page: Page, name: string) =>
    page.evaluate((n) => {
      const h = [...document.querySelectorAll('.win-episode .beat > h2')].find((x) => x.textContent === n)!
      return h.getBoundingClientRect().top - document.querySelector('.win-episode .show-switch')!.getBoundingClientRect().bottom
    }, name)

  test('the choice survives a reload', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', null)
    await expect(lecture(page).locator('.beat:visible')).toHaveCount(6) // a first visit opens in Scroll
    await switchTo(page, 'Pages')
    await expect(at(page)).toHaveText('Page 1 of 6')
    await page.reload()
    await expect(lecture(page).getByRole('heading', { level: 1 })).toBeVisible()
    await expect(at(page)).toHaveText('Page 1 of 6')
    await expect(lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Pages' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('a # opens that page in page mode', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages', '#formula-beside-code')
    await expect(at(page)).toHaveText('Page 4 of 6')
    await expect(lecture(page).locator('.beat-current > h2')).toHaveText('Formula beside code')
  })

  test('a # scrolls to that heading in scroll mode', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'scroll', '#formula-beside-code')
    await expect.poll(async () => Math.abs(await below(page, 'Formula beside code'))).toBeLessThanOrEqual(1)
    await expect(pager(page)).toHaveCount(0)
  })

  test('a turn writes the address and adds no step to the history, so one Back still leaves the lecture', async ({ page, errors }) => {
    void errors
    await serveRealCourses(page)
    await page.goto('/') // the page before the lecture, for Back to return to
    await open(page, 'vectors', 'pages', '', true)
    const steps = await page.evaluate(() => history.length)
    for (let i = 0; i < 3; i++) await next(page).click()
    await expect(page).toHaveURL(/\/vectors\/lecture#formula-beside-code$/)
    expect(await page.evaluate(() => history.length)).toBe(steps)
    await page.goBack()
    await expect(page).not.toHaveURL(/\/vectors\/lecture/) // one Back, not three
  })

  test('the switch stays at the top of the window while the lecture scrolls, and Pages opens the beat being read', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'scroll')
    const group = lecture(page).getByRole('group', { name: 'Show as' })
    await body(page).hover()
    await page.mouse.wheel(0, 4500)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const [b, g] = [(await body(page).boundingBox())!, (await group.boundingBox())!]
    expect(g.y, 'the switch stays under the top of the window body').toBeGreaterThanOrEqual(b.y - 1)
    expect(g.y + g.height, 'and stays in view').toBeLessThanOrEqual(b.y + 80)
    // Stuck, its rendered bottom is the body's top plus its height: the edge a heading is brought to (LecturePage topEdge).
    const border = await body(page).evaluate((el) => el.clientTop) // the body's own border: the scrollport starts inside it
    expect(Math.abs(g.y - (b.y + border)), 'stuck at the top of the body').toBeLessThanOrEqual(1)
    // The beat being read is the first whose bottom is below the switch.
    const reading = await page.evaluate(() => {
      const el = document.querySelector('.win-episode .win-body')!
      const line = el.getBoundingClientRect().top + el.clientTop + (el.querySelector('.show-switch')?.getBoundingClientRect().height ?? 0)
      return [...document.querySelectorAll('.win-episode .beat')].findIndex((x) => x.getBoundingClientRect().bottom > line)
    })
    expect(reading, 'the wheel moved the lecture past its first beat').toBeGreaterThan(0)
    await group.getByRole('button', { name: 'Pages' }).click()
    await expect(at(page)).toHaveText(`Page ${reading + 1} of 6`)
  })

  test('the Watch button and the switch are tap sized, and the pager and the switch are cleared by the body\'s scroll padding at the foot and the top', async ({ page, errors }) => {
    void errors
    await serveVideoEpisode(page)
    await page.addInitScript(([k, m]) => window.localStorage.setItem(k!, JSON.stringify({ v: 1, mode: m })), [LECTURE_KEY, 'pages'])
    await page.goto(`/course/${VIDEO_EPISODE.school}/${VIDEO_EPISODE.course}/${VIDEO_EPISODE.episode}/lecture`)
    await expect(lecture(page).getByRole('heading', { level: 1, name: VIDEO_EPISODE.title })).toBeVisible()
    // --tap resolved to rendered pixels by a probe, so a unit other than px cannot make the checks pass by accident
    const tap = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--tap)'
      document.body.append(probe)
      const h = probe.getBoundingClientRect().height
      probe.remove()
      return h
    })
    expect(tap, '--tap resolves to a real size').toBeGreaterThan(0)
    const watch = (await lecture(page).getByRole('button', { name: 'Watch the video in the Roadmap' }).boundingBox())!
    expect(watch.height, 'Watch the video in the Roadmap').toBeGreaterThanOrEqual(tap - 0.5)
    const [pad, height] = await page.evaluate(() => [parseFloat(getComputedStyle(document.querySelector('.win-episode .win-body')!).scrollPaddingBottom), document.querySelector('.pager')!.getBoundingClientRect().height])
    expect(pad, 'scroll padding at the foot is at least the pager').toBeGreaterThanOrEqual(height - 0.5)
    const buttons = lecture(page).locator('.show-switch button')
    expect(await buttons.count(), 'Pages and Scroll').toBe(2)
    for (const r of await buttons.evaluateAll((els) => els.map((e) => ({ w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })))) {
      expect(r.h, 'a switch button, tall').toBeGreaterThanOrEqual(tap - 0.5)
      expect(r.w, 'a switch button, wide').toBeGreaterThanOrEqual(tap - 0.5)
    }
    const turns = lecture(page).locator('.pager .pager-btn')
    expect(await turns.count(), 'Back and Next').toBe(2)
    for (const r of await turns.evaluateAll((els) => els.map((e) => ({ w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })))) {
      expect(r.h, 'a pager button, tall').toBeGreaterThanOrEqual(tap - 0.5)
      expect(r.w, 'a pager button, wide').toBeGreaterThanOrEqual(tap - 0.5)
    }
    const [top, switchHeight] = await page.evaluate(() => [parseFloat(getComputedStyle(document.querySelector('.win-episode .win-body')!).scrollPaddingTop), document.querySelector('.show-switch')!.getBoundingClientRect().height])
    expect(top, 'scroll padding at the top is at least the switch').toBeGreaterThanOrEqual(switchHeight - 0.5)
    // Scroll mode has the switch and no pager: the top padding stays, the foot's goes (docs/specs/episode-pages.md, Read as pages or by scrolling).
    await lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Scroll' }).click()
    const scrolled = await page.evaluate(() => {
      const cs = getComputedStyle(document.querySelector('.win-episode .win-body')!)
      return { top: parseFloat(cs.scrollPaddingTop), bottom: cs.scrollPaddingBottom, switchHeight: document.querySelector('.show-switch')!.getBoundingClientRect().height }
    })
    expect(scrolled.top, 'scroll mode: padding at the top is at least the switch').toBeGreaterThanOrEqual(scrolled.switchHeight - 0.5)
    expect(scrolled.bottom, 'scroll mode: no padding at the foot, there is no pager').toBe('auto')
  })

  test('the practice check link shows on page 6 only', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    const link = lecture(page).getByRole('link', { name: /^Practice check: \d+ questions?$/ })
    await expect(link).toBeHidden()
    for (let i = 0; i < 5; i++) await next(page).click()
    await expect(at(page)).toHaveText('Page 6 of 6')
    await expect(link).toBeVisible()
    await back(page).click()
    await expect(link).toBeHidden()
  })

  test('the heading of a turned page has the focus ring', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    await page.keyboard.press('ArrowRight')
    const h = lecture(page).locator('.beat-current > h2')
    await expect(h).toBeFocused()
    expect(await h.evaluate((el) => getComputedStyle(el).outlineStyle), 'a ring, not the browser default').toBe('solid')
    expect(await h.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth)), 'a ring with a width').toBeGreaterThan(0)
  })

  test('the lecture clips sideways overflow by 8 px on screen and not in print, so a focus ring at the edge stays whole', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    const clip = () => lecture(page).locator('.lecture').evaluate((el) => ({ x: getComputedStyle(el).overflowX, margin: getComputedStyle(el).overflowClipMargin }))
    expect(await clip()).toEqual({ x: 'clip', margin: '8px' })
    await page.emulateMedia({ media: 'print' })
    expect(await clip(), 'print has no clip at all').toEqual({ x: 'visible', margin: '0px' }) // rule: clip-is-screen-only
  })

  test('changing the mode keeps the place', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'scroll')
    // Read down to the third beat, then ask for Pages: the page is the beat being read. A lazy picture above can load as
    // the scroll passes and move the beats, so the heading is put a little past the top again until the third beat is
    // the one being read (the first whose bottom is below the switch), as the lecture itself measures it.
    await expect
      .poll(async () => {
        const reading = await page.evaluate(() => {
          const el = document.querySelector('.win-episode .win-body')!
          const h = [...document.querySelectorAll('.win-episode .beat > h2')].find((x) => x.textContent === 'What this really is')!
          el.scrollTop += h.getBoundingClientRect().top - el.getBoundingClientRect().top + 30
          el.dispatchEvent(new Event('scroll')) // heard now, on this layout, not a frame later
          const edge = el.getBoundingClientRect().top + el.clientTop + document.querySelector('.show-switch')!.getBoundingClientRect().height
          return [...document.querySelectorAll('.win-episode .beat')].findIndex((x) => x.getBoundingClientRect().bottom > edge)
        })
        return reading
      })
      .toBe(2)
    // Pressed in the page, not by Playwright's click: its actionability scrolling may move the body a little, and the
    // place is read from where the body stands when the press comes.
    await lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Pages' }).evaluate((b: HTMLElement) => b.click())
    await expect(at(page)).toHaveText('Page 3 of 6')
    // The page's heading is at the top, just under the switch (the switch's rendered bottom), not at the offset the scroll had.
    await expect.poll(async () => Math.abs(await below(page, 'What this really is'))).toBeLessThanOrEqual(1)
    await next(page).click()
    await expect(at(page)).toHaveText('Page 4 of 6')
    // Off its heading first, so the check below proves Scroll brings the heading back, not that the browser held it still.
    await body(page).evaluate((el) => {
      el.scrollTop += 120
    })
    expect(Math.abs(await below(page, 'Formula beside code')), 'the page was scrolled off its heading').toBeGreaterThan(1)
    await switchTo(page, 'Scroll')
    await expect.poll(async () => Math.abs(await below(page, 'Formula beside code'))).toBeLessThanOrEqual(1)
  })
})

// The video of a lecture read as pages plays in the Roadmap (docs/specs/episode-pages.md, "Video first lecture"). The
// sample course's episode 2 is served with the fixture clip, three seconds long.
test.describe('the lecture video in the Roadmap', () => {
  const ADDRESS = `/course/${VIDEO_EPISODE.school}/${VIDEO_EPISODE.course}/${VIDEO_EPISODE.episode}/lecture`
  const roadmap = (page: Page) => win(page, 'Roadmap')
  const player = (page: Page) => roadmap(page).locator('.roadmap-video video')
  const watch = (page: Page) => lecture(page).getByRole('button', { name: 'Watch the video in the Roadmap' })
  const at = (page: Page) => pager(page).locator('.pager-at')
  /** The clip knows its length, so it can seek. */
  const ready = (video: Locator) => expect.poll(() => video.evaluate((v: HTMLVideoElement) => (v.seekable.length ? v.seekable.end(0) : 0))).toBe(VIDEO_EPISODE.seconds)

  async function openVideo(page: Page, mode: 'pages' | 'scroll') {
    await page.addInitScript(([k, m]) => window.localStorage.setItem(k!, JSON.stringify({ v: 1, mode: m })), [LECTURE_KEY, mode])
    await serveVideoEpisode(page)
    await page.goto(ADDRESS)
    await expect(lecture(page).getByRole('heading', { level: 1, name: VIDEO_EPISODE.title })).toBeVisible()
  }

  for (const size of [
    { width: 1280, height: 800 },
    { width: 1180, height: 820 },
  ]) {
    test.describe(`at ${size.width}x${size.height}`, () => {
      test.use({ viewport: size })

      test('both windows show, and the player is the same element at the same second after three turns', async ({ page, errors }) => {
        void errors
        await openVideo(page, 'pages')
        await expect(lecture(page).locator('video')).toHaveCount(0)
        await watch(page).click()
        await expect(roadmap(page)).toBeVisible()
        await expect(player(page)).toBeFocused()
        await ready(player(page))
        await player(page).evaluate((v: HTMLVideoElement) => {
          v.currentTime = 1
          v.dataset.same = 'yes'
        })
        // The lecture window is still on screen beside the Roadmap: its Next is in view and works.
        await expect(lecture(page)).toBeVisible()
        for (let i = 0; i < 3; i++) await next(page).click()
        await expect(at(page)).toHaveText('Page 4 of 6')
        await expect(player(page)).toHaveAttribute('data-same', 'yes')
        expect(await player(page).evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(1, 1)
        await expect(page.locator('video')).toHaveCount(1) // one video in all, never two
      })

      test('changing to Scroll moves the video into the lecture at the same second', async ({ page, errors }) => {
        void errors
        await openVideo(page, 'pages')
        await watch(page).click()
        await ready(player(page))
        await player(page).evaluate((v: HTMLVideoElement) => {
          v.currentTime = 2
        })
        await lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Scroll' }).click()
        await expect(roadmap(page).locator('.roadmap-video')).toHaveCount(0)
        const inLecture = lecture(page).locator('video')
        await expect(inLecture).toHaveCount(1)
        await expect.poll(() => inLecture.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(2, 1)
        expect(await inLecture.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
        await expect(page.locator('video')).toHaveCount(1)
      })
    })
  }

  test.describe('at 390x844', () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test('the button brings the Roadmap sheet forward, and going back to the lecture pauses the player', async ({ page, errors }) => {
      void errors
      await openVideo(page, 'pages')
      await watch(page).click()
      await expect(roadmap(page)).toBeVisible()
      await expect(lecture(page)).toHaveCount(0) // a sheet: one window at a time
      await expect(player(page)).toBeFocused()
      await ready(player(page))
      // The clip is three seconds long: looped, it cannot end by itself, so a pause is the page's own doing.
      await player(page).evaluate((v: HTMLVideoElement) => {
        v.loop = true
      })
      expect(await player(page).evaluate((v: HTMLVideoElement) => v.play().then(() => !v.paused, () => false)), 'the player plays').toBe(true)
      await page.getByRole('navigation', { name: 'Open windows' }).getByRole('button', { name: 'Lecture' }).click()
      await expect(lecture(page)).toBeVisible()
      await expect(roadmap(page)).toHaveCount(0)
      // Hidden, not gone: the same player, now paused.
      const hidden = page.locator('.win-course video')
      await expect.poll(() => hidden.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
      await page.waitForTimeout(700) // and it stays paused
      expect(await hidden.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true)
    })
  })
})

// Both modes at the four sizes: axe, no sideways scroll, nothing lost or repeated, and the shots.
const FBC = 'Formula beside code'

/** Brings a beat into view in either mode: a turn to its page in page mode, the heading to the top of the window body in scroll mode. */
async function showBeat(page: Page, mode: 'pages' | 'scroll', name: string) {
  if (mode === 'pages') {
    for (let i = BEATS.indexOf(name); i > 0 && (await lecture(page).locator('.beat-current > h2').textContent()) !== name; ) {
      await next(page).click()
      i--
    }
    await expect(lecture(page).locator('.beat-current > h2')).toHaveText(name)
  } else {
    await lecture(page).getByRole('heading', { level: 2, name, exact: true }).evaluate((h) => {
      const body = h.closest('.win-body')!
      const stuck = body.querySelector('.show-switch')?.getBoundingClientRect().height ?? 0 // the heading lands under the sticky switch, as LecturePage places it
      body.scrollTop += h.getBoundingClientRect().top - body.getBoundingClientRect().top - stuck
    })
  }
}

/** `--tap` resolved to rendered pixels by a probe, so a unit other than px cannot make a check pass by accident. */
const tapPx = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--tap)'
    document.body.append(probe)
    const h = probe.getBoundingClientRect().height
    probe.remove()
    return h
  })

test.describe('the compact header in page mode', () => {
  for (const size of [SIZES[1], SIZES[0]]) {
    for (const episode of ['vectors', 'logarithms'] as const) {
      test.describe(`${episode} at ${size.name}`, () => {
        test.use({ viewport: { width: size.width, height: size.height } })

        test('gives the page 60 percent of the window and shows the pager with nothing scrolled', async ({ page, errors }) => {
          void errors
          await open(page, episode, 'pages')
          const tap = await tapPx(page)
          expect(tap, '--tap resolves to a real size').toBeGreaterThan(0)
          const [scrollY, bodyTop] = [await page.evaluate(() => window.scrollY), await body(page).evaluate((el) => el.scrollTop)]
          expect([scrollY, bodyTop], 'nothing is scrolled').toEqual([0, 0])
          const row = lecture(page).locator('.head-row')
          const [r, p, w, b] = [(await row.boundingBox())!, (await pager(page).boundingBox())!, (await lecture(page).boundingBox())!, (await body(page).boundingBox())!]
          const share = (p.y - (r.y + r.height)) / w.height
          console.log(`LLS-167 share ${episode} ${size.name}: page ${Math.round(p.y - (r.y + r.height))} of window ${Math.round(w.height)} = ${share.toFixed(3)}; row ${Math.round(r.height)} px`)
          expect(share, 'the page is at least 60 percent of the window').toBeGreaterThanOrEqual(0.6)
          expect(p.y, 'the pager is inside the window body, top').toBeGreaterThanOrEqual(b.y - 1)
          expect(p.y + p.height, 'the pager is inside the window body, foot').toBeLessThanOrEqual(b.y + b.height + 1)
          expect(p.y + p.height, 'the pager is inside the viewport').toBeLessThanOrEqual(size.height)
          const summary = (await lecture(page).locator('.lecture-intro .summary').boundingBox())!
          expect(summary.y, 'the summary is under the row').toBeGreaterThanOrEqual(r.y + r.height - 1)
          expect(summary.y, 'the summary is above the pager').toBeLessThan(p.y)
          expect(r.height, 'one row').toBeLessThanOrEqual(tap + 9)
          for (const btn of [...(await row.locator('.show-switch button').all()), row.locator('button').last()]) {
            const x = (await btn.boundingBox())!
            expect(x.x, 'a control, left edge in the body').toBeGreaterThanOrEqual(b.x - 1)
            expect(x.x + x.width, 'a control, right edge in the body').toBeLessThanOrEqual(b.x + b.width + 1)
            expect(x.y, 'a control, top edge in the body').toBeGreaterThanOrEqual(b.y - 1)
            expect(x.y + x.height, 'a control, bottom edge in the body').toBeLessThanOrEqual(b.y + b.height + 1)
          }
          if (size.width === 1280 && episode === 'vectors') {
            const tabs = await row.getByRole('navigation', { name: 'Episode pages' }).getByRole('link').all()
            expect(tabs, 'six tabs').toHaveLength(6)
            const widths: string[] = []
            for (const t of tabs) {
              const x = (await t.boundingBox())!
              widths.push(`${await t.innerText()}:${Math.round(x.x - r.x)}..${Math.round(x.x + x.width - r.x)}`)
              expect(x.x, `${widths.at(-1)} inside the row, left`).toBeGreaterThanOrEqual(r.x - 1)
              expect(x.x + x.width, `${widths.at(-1)} inside the row, right (row ${Math.round(r.width)} wide)`).toBeLessThanOrEqual(r.x + r.width + 1)
            }
            console.log(`LLS-167 tabs at 1280: ${widths.join(' ')}; row width ${Math.round(r.width)}`)
          }
          const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
          expect(scroll, 'the page does not scroll sideways').toBeLessThanOrEqual(inner)
          const [wide, client] = await body(page).evaluate((el) => [el.scrollWidth, el.clientWidth])
          expect(wide, 'the window body does not scroll sideways').toBeLessThanOrEqual(client)
        })
      })
    }
  }
})

for (const size of SIZES) {
  for (const mode of ['pages', 'scroll'] as const) {
    test.describe(`${mode} at ${size.name}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } })

      test('is clean to axe on its first page and on Formula beside code, and nothing scrolls sideways', async ({ page, errors }) => {
        void errors
        await open(page, 'vectors', mode)
        const label = (where: string) => `vectors lecture, ${mode}, ${size.name}, ${where}`
        await expectNoSeriousViolations(page, { label: label('top'), campus: 'live' })
        await showBeat(page, mode, FBC)
        await expectNoSeriousViolations(page, { label: label(FBC), campus: 'live' })
        const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
        expect(scroll).toBeLessThanOrEqual(inner)
        const [wide, client] = await body(page).evaluate((el) => [el.scrollWidth, el.clientWidth])
        expect(wide).toBeLessThanOrEqual(client)
      })

      test('has the pager in view on page 1', async ({ page, errors }) => {
        void errors
        test.skip(mode === 'scroll', 'only page mode has a pager')
        await open(page, 'vectors', 'pages')
        // The compact header leaves the pager in view with nothing scrolled, at every size.
        const [b, p] = [(await body(page).boundingBox())!, (await pager(page).boundingBox())!]
        expect(p.y).toBeGreaterThanOrEqual(b.y - 1)
        expect(p.y + p.height).toBeLessThanOrEqual(b.y + b.height + 1)
      })

      test('saves its shots when LECTURE_SHOTS names a folder', async ({ page, errors }) => {
        void errors
        const dir = process.env.LECTURE_SHOTS
        test.skip(!dir, 'LECTURE_SHOTS names no folder')
        await open(page, 'vectors', mode)
        await page.waitForTimeout(300)
        await page.screenshot({ path: `${dir}/lecture-${mode}-${size.name}-top.png` })
        await showBeat(page, mode, FBC)
        await page.waitForTimeout(300)
        await page.screenshot({ path: `${dir}/lecture-${mode}-${size.name}-formula-beside-code.png` })
      })
    })
  }
}

test.describe('a keyboard turn, for the eye', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  test('saves a shot of the pager with focus on Back after a keyboard turn when LECTURE_SHOTS names a folder', async ({ page, errors }) => {
    void errors
    const dir = process.env.LECTURE_SHOTS
    test.skip(!dir, 'LECTURE_SHOTS names no folder')
    await open(page, 'vectors', 'pages')
    await page.keyboard.press('ArrowRight') // the keyboard is the last input, so focus-visible shows
    await back(page).focus()
    await expect(back(page)).toBeFocused()
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${dir}/lecture-pages-1280x800-keyboard-back.png` })
  })
})

test.describe('nothing lost or repeated', () => {
  /** What each visible page shows: its heading, its figures, its formulas and its code blocks, counted where they can be seen. */
  const shown = (page: Page) =>
    lecture(page).evaluate((root) => {
      const seen = (sel: string) => [...root.querySelectorAll(sel)].filter((e) => e.getClientRects().length > 0).length
      return { headings: seen('.beat > h2'), figures: seen('.figure'), formulas: seen('.formula'), code: seen('.code-block') }
    })
  type Counts = Awaited<ReturnType<typeof shown>>
  const add = (a: Counts, b: Counts): Counts => ({ headings: a.headings + b.headings, figures: a.figures + b.figures, formulas: a.formulas + b.formulas, code: a.code + b.code })

  for (const episode of ['vectors', 'logarithms'] as const) {
    test(`${episode}: the six pages hold what the scroll holds`, async ({ page, errors }) => {
      void errors
      await open(page, episode, 'scroll')
      const scroll = await shown(page)
      expect(scroll.headings).toBe(6)
      expect(scroll.figures + scroll.formulas + scroll.code).toBeGreaterThan(0)
      await lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Pages' }).click()
      let total: Counts = { headings: 0, figures: 0, formulas: 0, code: 0 }
      for (let i = 0; i < 6; i++) {
        if (i > 0) await next(page).click()
        total = add(total, await shown(page))
      }
      expect(total).toEqual(scroll)
    })
  }

  test('each mode has one video, never two', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'scroll')
    await expect(page.locator('video')).toHaveCount(1)
    await expect(lecture(page).locator('video')).toHaveCount(1)
    await lecture(page).getByRole('group', { name: 'Show as' }).getByRole('button', { name: 'Pages' }).click()
    await expect(lecture(page).locator('video')).toHaveCount(0)
    await expect(page.locator('video')).toHaveCount(0) // none until the Roadmap is asked for
    await lecture(page).getByRole('button', { name: 'Watch the video in the Roadmap' }).click()
    await expect(page.locator('video')).toHaveCount(1)
    await expect(win(page, 'Roadmap').locator('video')).toHaveCount(1)
  })

  test('a plot on a page that opened hidden is wider than zero once shown', async ({ page, errors }) => {
    void errors
    await open(page, 'vectors', 'pages')
    let met = 0
    for (let i = 0; i < 6; i++) {
      if (i > 0) await next(page).click()
      for (const plot of await lecture(page).locator('.beat-current .plot').all()) {
        met++
        // A plot that drew itself at width 0 while its page was hidden would stay at a few pixels of border.
        expect((await plot.boundingBox())?.width ?? 0, `a plot on page ${i + 1}`).toBeGreaterThan(100)
      }
    }
    expect(met, 'vectors has plots').toBeGreaterThan(0)
  })
})

for (const size of [
  { name: '390x844', width: 390, height: 844 },
  { name: '1280x800', width: 1280, height: 800 },
]) {
  test.describe(`the pager bar at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } })

    test('the count sits on the buttons centre line, and the bar is the window colour', async ({ page, errors }) => {
      void errors
      await open(page, 'vectors', 'pages')
      await next(page).click()
      const at = pager(page).locator('.pager-at')
      await expect(at).toHaveText('Page 2 of 6')
      const centre = async (l: Locator) => {
        const b = (await l.boundingBox())!
        return b.y + b.height / 2
      }
      const [a, b, c] = [await centre(back(page)), await centre(at), await centre(next(page))]
      expect(Math.abs(a - b)).toBeLessThanOrEqual(1) // rule: pager-count-on-the-buttons-centre-line
      expect(Math.abs(c - b)).toBeLessThanOrEqual(1)
      expect(Math.abs(a - c)).toBeLessThanOrEqual(1)
      const bar = await pager(page).evaluate((el) => getComputedStyle(el).backgroundColor)
      const light = await page.evaluate(() => {
        const probe = document.createElement('div')
        probe.style.cssText = 'position:absolute;visibility:hidden;background:var(--paper-light)'
        document.body.append(probe)
        const c = getComputedStyle(probe).backgroundColor
        probe.remove()
        return c
      })
      expect(bar).toBe(light) // rule: pager-is-the-window-colour
    })
  })
}
