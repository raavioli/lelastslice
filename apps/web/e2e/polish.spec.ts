// LLS-163, UI and visual polish: the browser checks of each slice, at the desktop width (the config default, 1280 by 800)
// and at a phone, 390 by 844. Real courses, signed out. The spec is docs/specs/episode-pages.md and the ticket's plan.
import type { Locator, Page } from '@playwright/test'
import { expect, realCatalogue, realEpisode, serveRealCourses, test, win } from './fixtures'
import { serveTests } from './serveTests'

const SCHOOL = realCatalogue().schools.find((s) => s.courses.some((c) => c.slug === 'math-101'))!.slug
const HOME = `/course/${SCHOOL}/math-101`
const VECTORS = `${HOME}/vectors`

test.beforeEach(async ({ page }) => {
  await serveRealCourses(page)
  await serveTests(page)
})

const BOTH = [
  { name: 'at 1280', viewport: { width: 1280, height: 800 } },
  { name: 'at 390', viewport: { width: 390, height: 844 } },
] as const

for (const { name, viewport } of BOTH) {
  test.describe(`plain words and window names, ${name}`, () => {
    test.use({ viewport })

    test('the dialogs are named Sign in, Roadmap and Lecture', async ({ page, errors }) => {
      void errors
      await page.goto('/registrar')
      await expect(win(page, 'Sign in')).toBeVisible()
      await expect(win(page, 'Sign in').getByText(/^Sign in is not open to friends yet\./)).toBeVisible()
      await page.goto(HOME)
      await expect(win(page, 'Roadmap')).toBeVisible()
      await expect(win(page, 'Roadmap').getByRole('heading', { level: 3 }).first()).toBeVisible()
      await page.goto(`${VECTORS}/lecture`)
      await expect(win(page, 'Lecture')).toBeVisible()
      await expect(win(page, 'Lecture').getByRole('heading', { level: 1 })).toBeVisible()
    })
  })
}

test.describe('the short episode header on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('on Formulas the top of the code is above the fold', async ({ page, errors }) => {
    void errors
    await page.goto(`${VECTORS}/formulas`)
    const code = win(page, 'Formulas').locator('.code-block').first()
    await expect(code).toBeVisible()
    const box = (await code.boundingBox())!
    // Above the fold means above the bottom of the window body, not the viewport: the tab bar covers the foot of the screen.
    const body = (await win(page, 'Formulas').locator('.win-body').boundingBox())!
    expect(box.y, 'the top of .code-block against the bottom of the window body').toBeLessThan(body.y + body.height)
  })

  for (const part of ['practice', 'handout', 'deck', 'formulas', 'takeaways'] as const) {
    test(`on the ${part} page the content starts above 320 px`, async ({ page, errors }) => {
      void errors
      await page.goto(`${VECTORS}/${part}`)
      const nav = page.getByRole('navigation', { name: 'Episode pages' })
      await expect(nav).toBeVisible()
      // The tabs sit in the head row with the switch (LLS-167), so the content is the first block after that row.
      const first = nav.locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " head-row ")][1]/following-sibling::*[1]')
      await expect(first).toBeVisible()
      const box = (await first.boundingBox())!
      expect(box.y, `the first block after the tabs on ${part}`).toBeLessThan(320)
    })
  }
})


// Where a box sits inside another, to the pixel.
const inside = (inner: { x: number; y: number; width: number; height: number }, outer: { x: number; y: number; width: number; height: number }) =>
  inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.width <= outer.x + outer.width + 0.5 && inner.y + inner.height <= outer.y + outer.height + 0.5

/** Move to another address as a link in the page does: the app's router hears it, and no window is lost. */
const go = (page: Page, url: string) =>
  page.evaluate((u) => {
    history.pushState({}, '', u)
    dispatchEvent(new PopStateEvent('popstate'))
  }, url)

test.describe('the window frame on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('every window button is 44 by 44 or more', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    const buttons = win(page, 'Notes').locator('.win-btn')
    await expect(buttons.first()).toBeVisible()
    const boxes = await buttons.evaluateAll((all) => all.map((b) => ({ w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height })))
    expect(boxes.length).toBeGreaterThan(0)
    for (const b of boxes) {
      expect(b.w).toBeGreaterThanOrEqual(44)
      expect(b.h).toBeGreaterThanOrEqual(44)
    }
  })

  test('the tab bar scrolls to its last chip, and no chip takes more than 60% of the bar', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, 'Notes')).toBeVisible()
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
    await expect(win(page, 'Sign in')).toBeVisible()
    await go(page, VECTORS + '/lecture')
    await expect(win(page, 'Lecture')).toBeVisible()
    await go(page, HOME)
    await expect(win(page, 'Roadmap')).toBeVisible()
    await go(page, `${HOME}/test`)
    await expect(page.getByRole('navigation', { name: 'Open windows' }).getByRole('button')).toHaveCount(5)
    const bar = page.getByRole('navigation', { name: 'Open windows' })
    const chips = bar.getByRole('button')
    const barBox = (await bar.boundingBox())!
    const widths = await chips.evaluateAll((all) => all.map((c) => c.getBoundingClientRect().width))
    for (const w of widths) expect(w, 'a chip against the bar').toBeLessThanOrEqual(barBox.width * 0.6 + 1)
    expect(await bar.evaluate((b) => b.scrollWidth > b.clientWidth), 'five chips need the bar to scroll').toBe(true)
    // scrollIntoViewIfNeeded can scroll a box a learner cannot, so the bar itself must scroll.
    expect(await bar.evaluate((b) => getComputedStyle(b).overflowX), 'the tab bar scrolls for the learner').toMatch(/^(auto|scroll)$/)
    const fade = () => bar.evaluate((b) => Number(getComputedStyle(b, '::after').opacity))
    expect(await fade(), 'the fade shows while more chips wait').toBe(1)
    const last = chips.last()
    await last.scrollIntoViewIfNeeded()
    expect(inside((await last.boundingBox())!, barBox), 'the last chip, scrolled to').toBe(true)
    await bar.evaluate((b) => { b.scrollLeft = b.scrollWidth })
    await expect.poll(fade, { message: 'the fade goes at the end of the bar' }).toBe(0)
  })
})

test.describe('the window frame on a desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  const bodyOf = (w: Locator) => w.locator('.win-body')

  test('the Meditation Room shows Start with no scrolling', async ({ page, errors }) => {
    void errors
    await page.goto('/place/meditation')
    const w = win(page, 'Meditation Room')
    const start = w.getByRole('button', { name: 'Start' })
    await expect(start).toBeVisible()
    expect(inside((await start.boundingBox())!, (await bodyOf(w).boundingBox())!), 'Start inside the window body, unscrolled').toBe(true)
    expect(await bodyOf(w).evaluate((b) => b.scrollTop)).toBe(0)
  })

  test('Sign in shows Or sign in another way with no scrolling', async ({ page, errors }) => {
    void errors
    await page.goto('/registrar')
    const w = win(page, 'Sign in')
    const heading = w.getByRole('heading', { name: 'Or sign in another way' })
    await expect(heading).toBeVisible()
    expect(inside((await heading.boundingBox())!, (await bodyOf(w).boundingBox())!)).toBe(true)
    expect(await bodyOf(w).evaluate((b) => b.scrollTop)).toBe(0)
  })

  test('the course picker of Notes lies inside its column', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    const w = win(page, 'Notes')
    const select = w.locator('.notes-side select')
    await expect(select).toBeVisible()
    expect(inside((await select.boundingBox())!, (await w.locator('.notes-side').boundingBox())!)).toBe(true)
  })

  test('each window button is a drawn icon in ink, on its own button, 44 by 44 or more', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    const buttons = win(page, 'Notes').locator('.win-btn')
    await expect(buttons).toHaveCount(3)
    const found = await buttons.evaluateAll((all) =>
      all.map((b) => {
        const svg = b.querySelector('svg')
        return { icon: svg?.getAttribute('aria-hidden'), text: b.textContent, ink: svg ? getComputedStyle(svg).color : null, w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height }
      }),
    )
    for (const f of found) expect(f).toMatchObject({ icon: 'true', text: '', ink: 'rgb(43, 43, 43)' })
    for (const f of found) expect(Math.min(f.w, f.h)).toBeGreaterThanOrEqual(44)
  })

  test('a lone minimised window keeps its whole name in the tray', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await win(page, 'Notes').getByRole('button', { name: 'Minimise Notes' }).click()
    const name = page.getByRole('toolbar', { name: 'Minimised windows' }).locator('.win-tab-name')
    await expect(name).toHaveCount(1)
    // The 1 px allows sub pixel rounding; a chip capped at 60% of itself cuts about 56 px.
    expect(await name.evaluate((e) => e.scrollWidth - e.clientWidth), 'the name is not cut').toBeLessThanOrEqual(1)
  })
})

test.describe('the course card rows on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('every link and button of a row is 44 by 44 px or more, with six pages linked', async ({ page, errors }) => {
    void errors
    await page.goto(HOME)
    const row = win(page, 'Roadmap').locator('li[data-episode]').first()
    await expect(row).toBeVisible()
    await expect(row.getByRole('link')).toHaveCount(6)
    const heights = await row.locator('a, button').evaluateAll((all) => all.map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width })))
    expect(heights.length).toBeGreaterThanOrEqual(6)
    for (const e of heights) {
      expect(e.h, `${e.name} tall`).toBeGreaterThanOrEqual(44)
      expect(e.w, `${e.name} wide`).toBeGreaterThanOrEqual(44)
    }
  })

  test('each page of a row is on its own line, and a signed out learner sees no Mark tick', async ({ page, errors }) => {
    void errors
    await page.goto(HOME)
    const row = win(page, 'Roadmap').locator('li[data-episode]').first()
    await expect(row).toBeVisible()
    const boxes = await row.getByRole('link').evaluateAll((all) => all.map((a) => a.closest('li')!.getBoundingClientRect()).map((r) => ({ y: r.top, x: r.left, h: r.height })))
    expect(boxes).toHaveLength(6)
    for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.y, `page ${i + 1} below page ${i}`).toBeGreaterThanOrEqual(boxes[i - 1]!.y + boxes[i - 1]!.h - 1)
    expect(new Set(boxes.map((b) => Math.round(b.x))).size, 'the pages line up in one column').toBe(1)
    await expect(row.getByRole('button', { name: /^Mark / })).toHaveCount(0)
  })

  test('signed in, every Mark button of a row is 44 by 44 px or more', async ({ page, errors }) => {
    void errors
    // Mark buttons are offered only to a signed in learner (docs/specs/synced-progress.md), so this one is signed in.
    await page.route('**/api/me', (route) => route.fulfill({ json: { id: 'u1', email: 'a@example.com', displayName: null, roles: ['learner'], identities: [] } }))
    await page.goto(HOME)
    const marks = win(page, 'Roadmap').locator('li[data-episode]').getByRole('button', { name: /^Mark / })
    await expect(marks.first()).toBeVisible()
    const sizes = await marks.evaluateAll((all) => all.map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width })))
    expect(sizes.length, 'Mark buttons found in the rows').toBeGreaterThan(0)
    for (const e of sizes) {
      expect(e.h, `${e.name} tall`).toBeGreaterThanOrEqual(44)
      expect(e.w, `${e.name} wide`).toBeGreaterThanOrEqual(44)
    }
  })

  test('the roadmap and its stops indent 12 px at most, and a season heading is larger than a stop title', async ({ page, errors }) => {
    void errors
    await page.goto(HOME)
    const w = win(page, 'Roadmap')
    await expect(w.locator('ol.roadmap')).toBeVisible()
    const indent = await w.evaluate((root) => {
      const px = (sel: string) => {
        const c = getComputedStyle(root.querySelector(sel)!)
        return Number.parseFloat(c.paddingLeft) + Number.parseFloat(c.marginLeft)
      }
      return { roadmap: px('ol.roadmap'), episodes: px('ol.episodes') }
    })
    expect(indent.roadmap, 'padding and margin on the left of the roadmap').toBeLessThanOrEqual(12)
    expect(indent.episodes, 'padding and margin on the left of the stops').toBeLessThanOrEqual(12)
    const size = await w.evaluate((root) => {
      const px = (sel: string) => Number.parseFloat(getComputedStyle(root.querySelector(sel)!).fontSize)
      return { season: px('ol.roadmap > li > h5'), stop: px('ol.episodes > li > strong') }
    })
    expect(size.season).toBeGreaterThan(size.stop)
  })

  test('the row links in ink with an underline, and no tomato', async ({ page, errors }) => {
    void errors
    await page.goto(HOME)
    const link = win(page, 'Roadmap').locator('li[data-episode] a').first()
    await expect(link).toBeVisible()
    const style = await link.evaluate((a) => ({ color: getComputedStyle(a).color, line: getComputedStyle(a).textDecorationLine }))
    expect(style.line).toBe('underline')
    expect(style.color).toBe('rgb(43, 43, 43)')
  })
})

test.describe('code and figures on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('on Formulas the code keeps its lines and scrolls sideways in a keyboard stop, at 14 px or more', async ({ page, errors }) => {
    void errors
    await page.goto(`${VECTORS}/formulas`)
    const w = win(page, 'Formulas')
    const pre = w.locator('.code-block pre').first()
    await expect(pre).toBeVisible()
    const inners = await w.locator('.code-block pre code').evaluateAll((all) => all.map((e) => Number.parseFloat(getComputedStyle(e).fontSize)))
    expect(inners.length, 'code blocks on the page').toBeGreaterThan(0)
    for (const inner of inners) expect(inner, 'the code text itself, not only its box').toBeGreaterThanOrEqual(14)
    const style = await pre.evaluate((e) => ({ space: getComputedStyle(e).whiteSpace, overflow: getComputedStyle(e).overflowX, tab: e.getAttribute('tabindex'), px: Number.parseFloat(getComputedStyle(e).fontSize) }))
    expect(style).toMatchObject({ space: 'pre', overflow: 'auto', tab: '0' })
    expect(style.px, 'code size on a phone').toBeGreaterThanOrEqual(14)
    await pre.focus()
    await expect(pre).toBeFocused()
    // A genuinely wide line scrolls sideways: one snippet is made wider than the window, as a long line of code would be.
    const scrolls = await pre.evaluate((e) => {
      const code = e.querySelector('code')!
      const was = code.textContent
      code.textContent = `${was}\n${'x'.repeat(200)}`
      const wide = e.scrollWidth > e.clientWidth
      const before = e.scrollLeft
      e.scrollLeft = 40
      const moved = e.scrollLeft > before
      code.textContent = was
      return { wide, moved }
    })
    expect(scrolls, 'a 200 character line overflows the box and the box scrolls sideways').toEqual({ wide: true, moved: true })
  })

  test('on Formulas the formula is 14 px or more', async ({ page, errors }) => {
    void errors
    await page.goto(`${VECTORS}/formulas`)
    const formulas = win(page, 'Formulas').locator('.formula')
    await expect(formulas.first()).toBeVisible()
    const sizes = await formulas.evaluateAll((all) => all.map((e) => ({ px: Number.parseFloat(getComputedStyle(e).fontSize), drawn: Number.parseFloat(getComputedStyle(e.querySelector('.katex-html') ?? e).fontSize) })))
    expect(sizes.length, 'formulas on the page').toBeGreaterThan(0)
    for (const f of sizes) {
      expect(f.px, 'font size of .formula').toBeGreaterThanOrEqual(14)
      expect(f.drawn, 'font size of the drawn formula, .katex-html').toBeGreaterThanOrEqual(14)
    }
  })

  test('Larger makes a still picture 600 px wide or more, in a box that scrolls', async ({ page, errors }) => {
    void errors
    await page.goto(`${VECTORS}/lecture`)
    const figure = win(page, 'Lecture').locator('figure.figure-still').first()
    await figure.scrollIntoViewIfNeeded()
    const larger = figure.getByRole('button', { name: 'Larger' })
    await expect(larger).toHaveAttribute('aria-pressed', 'false')
    await larger.click()
    await expect(larger).toHaveAttribute('aria-pressed', 'true')
    const img = figure.locator('img')
    expect((await img.boundingBox())!.width).toBeGreaterThanOrEqual(600)
    // The picture alone scrolls, in a keyboard stop; the button and the caption stay in view.
    const box = figure.locator('.figure-scroll')
    expect(await box.evaluate((e) => ({ scrolls: e.scrollWidth > e.clientWidth, overflow: getComputedStyle(e).overflowX, tab: e.getAttribute('tabindex') }))).toEqual({ scrolls: true, overflow: 'auto', tab: '0' })
    await box.evaluate((e) => { e.scrollLeft = 200 })
    await expect(larger).toBeInViewport()
    expect(await figure.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'the figure itself does not scroll').toBe(true)
  })
})

for (const { name, viewport } of BOTH) {
  test.describe(`the hidden school, ${name}`, () => {
    test.use({ viewport })

    test('the campus does not draw the sample school, and its course still opens at its address', async ({ page, errors }) => {
      await page.goto('/')
      await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'School: Mathematics' })).toBeAttached()
      await expect(page.getByRole('button', { name: 'School: Sample School' })).toHaveCount(0)
      await expect(page.getByText('Sample School', { exact: true })).toHaveCount(0)
      await page.goto('/course/sample-school/sample')
      await expect(win(page, 'Roadmap')).toBeVisible()
      await expect(win(page, 'Roadmap').getByRole('heading', { name: 'Sample Course' }).first()).toBeVisible()
      // The course picker of Notes does not list it either, while a course of a drawn school is there.
      await page.goto('/notes')
      const picker = win(page, 'Notes').getByRole('combobox', { name: /Course/ })
      await expect(picker).toBeVisible()
      await expect(picker.locator('option')).not.toHaveCount(0) // a course of a drawn school is listed, so the list is read once loaded
      const options = await picker.locator('option').allTextContents()
      expect(options.some((o) => /Essential Maths and Stats/.test(o)), 'a course of a drawn school is listed').toBe(true)
      expect(options.filter((o) => /Sample Course/.test(o)), 'the Notes picker lists no course of the hidden school').toEqual([])
      expect(errors).toEqual([])
    })
  })
}

const CLOSED = [
  { id: 'library', title: 'Library', link: 'Read a lecture now' },
  { id: 'stadium', title: 'Stadium', link: 'Take a season test' },
  { id: 'pool', title: 'Swimming Pool', link: 'Take a breath in the Meditation Room' },
  { id: 'hangout', title: 'Hang Out', link: 'Open your notes' },
  { id: 'coffee', title: 'Coffee Shop', link: 'See what Le Last Slice is' },
]
for (const { name, viewport } of BOTH) {
  test.describe(`the closed places, ${name}`, () => {
    test.use({ viewport })

    for (const p of CLOSED) {
      test(`${p.title} shows its picture, its line and its link inside the window, unscrolled`, async ({ page, errors }) => {
        void errors
        await page.goto(`/place/${p.id}`)
        const w = win(page, p.title)
        await expect(w.getByRole('heading', { name: 'Opening soon' })).toBeVisible()
        const link = w.getByRole('link', { name: p.link })
        await expect(link).toBeVisible()
        const picture = w.locator('img')
        await expect(picture).toBeVisible()
        await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { message: 'the picture loads' }).toBe(true)
        const body = (await w.locator('.win-body').boundingBox())!
        const line = (await w.locator('.place-closed p').boundingBox())!
        for (const part of [await picture.boundingBox(), line, await link.boundingBox()]) expect(inside(part!, body), 'the picture, the line and the link inside the window body, on all four sides').toBe(true)
        expect(await w.locator('.win-body').evaluate((b) => b.scrollTop)).toBe(0)
        const lb = (await link.boundingBox())!
        expect(lb.height, 'the link tall').toBeGreaterThanOrEqual(44) // rule: place-next-tap
        expect(lb.width, 'the link wide').toBeGreaterThanOrEqual(44)
      })
    }
  })
}

test.describe('the campus toolbar on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('at the whole campus it is one short row with no Back out and no breadcrumb', async ({ page, errors }) => {
    void errors
    await page.goto('/')
    await expect(page.getByRole('group', { name: 'Campus map' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Back out' })).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0)
    const bar = (await page.locator('.iso .toolbar').boundingBox())!
    expect(bar.height).toBeLessThan(56)
  })
})

for (const { name, viewport } of BOTH) {
  test.describe(`the first view of the campus, ${name}`, () => {
    test.use({ viewport })

    test('shows a place name on first paint, no "new school", and records the zoom band', async ({ page, errors }, info) => {
      void errors
      await page.goto('/')
      const map = page.getByRole('group', { name: 'Campus map' })
      await expect(map).toBeVisible()
      const places = ['Library', 'Stadium', 'Swimming Pool', 'Hang Out', 'Pizza Center', 'Coffee Shop', 'Meditation Room', "Registrar's Office"]
      // allTextContents does not wait, so wait for the labels to be drawn first.
      await expect(page.locator('.labels .lbl-course', { hasText: 'Stadium' })).toHaveCount(1)
      const shown = await page.locator('.labels .lbl-course').allTextContents()
      expect(shown.filter((t) => places.includes(t)).length, `place names on first paint: ${shown.join(', ')}`).toBeGreaterThan(0)
      // On a phone the first paint names the school and several places too (the 12 px floor, LLS-163). Founder ruling of 2026-12-24 (the
      // first frame is smaller on the peninsula): the Registrar's Office now shows; the Library waits for a closer view on a phone.
      await expect.poll(() => page.locator('.labels [class*="lbl-"]').allTextContents(), { message: 'names on first paint' }).toEqual(expect.arrayContaining(['Mathematics', 'Stadium', 'Swimming Pool']))
      // On the live campus no plot is empty any more (a planned school stands on each site), so this passes whatever the empty plot does; the
      // empty plot's own "new school" name is held by the unit tests (addschool.world.test.ts, view.test.ts), which draw an empty plot.
      await expect(page.locator('.labels .lbl-plot', { hasText: 'new school' })).toHaveCount(0)
      // The Stadium's name stands by the stadium: nearer its box than any other place's (LLS-163, L6).
      const gaps = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll<SVGGElement>('[role="button"][aria-label]')].map((e) => ({ name: e.getAttribute('aria-label')!, r: e.getBoundingClientRect() }))
        const dist = (r: DOMRect, x: number, y: number) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
        const out: string[] = []
        for (const l of document.querySelectorAll('.labels .lbl-course')) {
          const t = l.textContent!
          if (t !== 'Stadium') continue
          const b = l.getBoundingClientRect()
          const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
          const own = boxes.find((q) => q.name.startsWith(t))
          if (!own) { out.push(`no button is named ${t}`); continue } // rule: stadium-anchor-checked-against-its-own-button
          const nearest = boxes.filter((q) => q !== own && /^(Library|Stadium|Swimming Pool|Hang Out|Pizza Center|Coffee Shop|Meditation Room|Registrar)/.test(q.name)).sort((a, c) => dist(a.r, x, y) - dist(c.r, x, y))[0]
          if (nearest && dist(nearest.r, x, y) < dist(own.r, x, y)) out.push(`${t} is nearer ${nearest.name}`)
        }
        return out
      })
      expect(gaps, 'the Stadium name nearer another place than the stadium').toEqual([])
      expect(await page.locator('.labels .lbl-course', { hasText: 'Stadium' }).count(), 'the Stadium name is drawn').toBe(1)
      info.annotations.push({ type: 'data-band', description: `${name}: ${await map.getAttribute('data-band')}` })
    })
  })
}

test.describe('the cheat sheet header on paper', () => {
  test('the season and episode line, the lesson and the summary print, and stay off the screen', async ({ page, errors }) => {
    void errors
    const e = realEpisode('math-101', 'vectors')!
    await page.goto(`${VECTORS}/handout`)
    await expect(win(page, 'Cheat sheet').getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    const kicker = page.locator('.print-kicker')
    const head = page.locator('.print-head')
    const line = `Season ${e.season.number}: ${e.season.title}. Episode ${e.episode.number}.`
    // Off the screen as a whole, not the lesson alone: the season line, the lesson and the summary.
    await expect(kicker).toBeHidden()
    await expect(head).toBeHidden()
    await page.emulateMedia({ media: 'print' })
    await expect(head.getByText(e.episode.lesson, { exact: true })).toBeVisible()
    await expect(head.getByText(e.lecture.summary, { exact: true })).toBeVisible()
    await expect(kicker.getByText(line, { exact: true })).toBeVisible()
    // On paper the season line prints above the title (rule: print-kicker-above-the-title).
    const [k, h1] = [await kicker.boundingBox(), await page.locator('.episode-head h1').boundingBox()]
    expect(k!.y, 'the season line above the title').toBeLessThan(h1!.y)
  })
})

test.describe('stacked windows on a desktop', () => {
  test('each window opens a whole title bar below the one behind it, so that title shows whole', async ({ page, errors }) => {
    void errors
    await page.goto('/notes')
    await expect(win(page, 'Notes')).toBeVisible()
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
    await expect(win(page, 'Sign in')).toBeVisible()
    const back = (await win(page, 'Notes').boundingBox())!
    const front = (await win(page, 'Sign in').boundingBox())!
    const bar = await win(page, 'Notes').locator('.win-body').evaluate((b) => b.getBoundingClientRect().top - b.closest('.win')!.getBoundingClientRect().top)
    expect(front.y - back.y, `the front window below the back one, whose title bar is ${bar}px`).toBeGreaterThanOrEqual(bar)
    // The title of the back window is not covered: the point on its title text is the back window's own.
    const title = (await win(page, 'Notes').getByRole('heading', { level: 2 }).boundingBox())!
    const topmost = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('.win')?.querySelector('h2')?.textContent ?? null, [title.x + title.width / 2, title.y + title.height / 2])
    expect(topmost).toBe('Notes')
  })
})

test.describe('the Roadmap pages of a stop at 1280', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  const SIGNED_IN = { id: 'u1', email: 'a@example.com', displayName: null, roles: ['learner'], identities: [] }
  const boxesOf = (row: Locator) =>
    row.getByRole('link').evaluateAll((all) => all.map((a) => a.closest('li')!.getBoundingClientRect()).map((r) => ({ y: r.top, x: r.left, h: r.height })))

  test('the six pages go two to a row', async ({ page, errors }) => {
    void errors
    await page.goto(HOME)
    const row = win(page, 'Roadmap').locator('li[data-episode]').first()
    await expect(row).toBeVisible()
    const boxes = await boxesOf(row)
    expect(boxes).toHaveLength(6)
    expect(Math.abs(boxes[0]!.y - boxes[1]!.y), 'pages 1 and 2 share a row').toBeLessThanOrEqual(1)
    expect(boxes[2]!.y, 'page 3 is below page 1').toBeGreaterThan(boxes[0]!.y + 1)
    expect(new Set(boxes.map((b) => Math.round(b.x))).size, 'two columns').toBe(2) // rule: roadmap-pages-two-to-a-row-at-desktop
  })

  test('signed in, the two columns hold the Mark buttons and the body does not scroll sideways', async ({ page, errors }) => {
    void errors
    await page.route('**/api/me', (route) => route.fulfill({ json: SIGNED_IN }))
    await page.goto(HOME)
    const w = win(page, 'Roadmap')
    const row = w.locator('li[data-episode]').first()
    const marks = row.getByRole('button', { name: /^Mark / })
    await expect(marks.first()).toBeVisible()
    const body = await w.locator('.win-body').evaluate((b) => ({ sw: b.scrollWidth, cw: b.clientWidth }))
    expect(body.sw, 'no sideways scroll in the Roadmap window').toBeLessThanOrEqual(body.cw + 1) // rule: roadmap-two-columns-hold-the-mark-buttons
    const sizes = await marks.evaluateAll((all) => all.map((e) => ({ h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width })))
    expect(sizes.length).toBeGreaterThan(0)
    for (const e of sizes) {
      expect(e.h).toBeGreaterThanOrEqual(44)
      expect(e.w).toBeGreaterThanOrEqual(44)
    }
    if (process.env.SHOTS_DIR) await row.screenshot({ path: `${process.env.SHOTS_DIR}/roadmap-row-signed-in-1280.png` })
  })
})
