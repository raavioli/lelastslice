// Notes text in a real browser (docs/specs/episode-pages.md, "Notes text"), in the Episode window over the campus:
// the sample course's episode 3 holds every construct, in its lecture and on its cheat sheet. Each mark has its fill
// and a cue besides it, the pages pass the accessibility gate, and the cheat sheet still prints on one page.
// With SHOTS_DIR set, the pages and the printed sheets are saved there.
import { writeFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { MARKS } from '@lelastslice/course-format/notes'
import { expectNoSeriousViolations, violationsFor } from './axe'
import { expect, serveRealCourses, test, win } from './fixtures'

const EP = '/course/sample-school/sample/episode-3'
type Part = 'lecture' | 'handout'
const PART = { lecture: 'Lecture', handout: 'Cheat sheet' } as const
const epWin = (page: Page, part: Part) => win(page, `${PART[part]}: Episode 3`)

test.beforeEach(async ({ page }) => {
  await serveRealCourses(page)
})

async function open(page: Page, part: Part) {
  await page.goto(`${EP}/${part}`)
  await expect(epWin(page, part).getByRole('heading', { level: 1, name: 'Episode 3' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // The window is narrower than side by side needs, so the lecture opens on its story: the learner picks Notes.
  if (part === 'lecture') await epWin(page, part).getByRole('button', { name: 'Notes', exact: true }).click()
}

async function shot(page: Page, name: string, target: Locator) {
  const dir = process.env.SHOTS_DIR
  if (!dir) return
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity))
  await target.screenshot({ path: `${dir}/${name}.png` })
}

// The fills of docs/specs/episode-pages.md, "Notes text", as a browser reports them, and the ink they sit under.
const FILL = { term: 'rgb(211, 228, 214)', kitchen: 'rgb(244, 226, 189)', careful: 'rgb(243, 211, 201)', takeaway: 'rgb(242, 207, 91)' } as const
const INK = 'rgb(43, 43, 43)'

/** WCAG contrast of two colours given as "rgb(r, g, b)". */
function contrast(a: string, b: string): number {
  const lum = (c: string) => {
    const [r, g, bl] = c.match(/\d+/g)!.map((v) => {
      const s = Number(v) / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

/** What a mark looks like: its fill, its ink, and the weight and slant of the cue inside it. */
const look = (mark: Locator) =>
  mark.evaluate((el) => {
    const cue = el.querySelector('dfn, em, strong')!
    const own = getComputedStyle(el)
    const inner = getComputedStyle(cue)
    return { fill: own.backgroundColor, ink: inner.color, weight: Number(inner.fontWeight), slant: inner.fontStyle, line: inner.textDecorationLine, dots: inner.textDecorationStyle, adjust: own.getPropertyValue('print-color-adjust') || own.getPropertyValue('-webkit-print-color-adjust') }
  })

for (const part of ['lecture', 'handout'] as const) {
  test(`every mark on the ${part} has its fill, readable ink and a cue besides colour`, async ({ page }) => {
    await open(page, part)
    const w = epWin(page, part)
    for (const m of MARKS) {
      const mark = w.locator(`mark.note-mark-${m.name}`).first()
      await mark.scrollIntoViewIfNeeded()
      await expect(mark, m.name).toBeVisible()
      const seen = await look(mark)
      expect(seen.fill, m.name).toBe(FILL[m.name])
      expect(seen.ink, m.name).toBe(INK)
      expect(contrast(seen.ink, seen.fill), m.name).toBeGreaterThanOrEqual(7)
      // Colour is never the only cue: a term is bold, upright and underlined with dots, which sets it apart from plain
      // bold; a kitchen word is slanted; the other two are bold and labelled.
      if (m.name === 'kitchen') expect(seen.slant, m.name).toBe('italic')
      else expect(seen.weight, m.name).toBeGreaterThanOrEqual(700)
      if (m.name === 'term') expect([seen.slant, seen.line, seen.dots], m.name).toEqual(['normal', 'underline', 'dotted'])
      else expect(seen.line, m.name).toBe('none')
      if (m.label !== null) await expect(mark.locator('.note-mark-label'), m.name).toHaveText(m.label)
      else await expect(mark.locator('.note-mark-label'), m.name).toHaveCount(0)
      // Print keeps the fill.
      expect(seen.adjust, m.name).toBe('exact')
    }
    await shot(page, `notes-text-${part}`, w)
  })

  test(`the ${part} of the fixture passes the accessibility gate`, async ({ page }) => {
    await open(page, part)
    await expect(epWin(page, part).locator('mark.note-mark')).not.toHaveCount(0)
    await expectNoSeriousViolations(page, { label: `notes text, ${part}`, campus: 'live' })
  })
}

// Inside a window axe cannot measure contrast: it files every text there under "incomplete", because the paper's
// drawn edge is a pseudo element behind the text. So the test above measures each mark's ink against its fill itself,
// and these two controls show that both checks can fail: the measurement on faint ink, the gate on broken notes markup.
test('the contrast measurement fails a mark whose ink is too faint (negative control)', async ({ page }) => {
  await open(page, 'lecture')
  const mark = epWin(page, 'lecture').locator('mark.note-mark-takeaway').first()
  expect(contrast((await look(mark)).ink, FILL.takeaway)).toBeGreaterThanOrEqual(7)
  await page.addStyleTag({ content: '.note-mark-takeaway, .note-mark-takeaway * { color: #e8c07d !important; }' })
  const seen = await look(mark)
  expect(seen.ink).toBe('rgb(232, 192, 125)')
  expect(contrast(seen.ink, seen.fill)).toBeLessThan(4.5)
})

test('the gate scans the notes: a list item left outside its list fails it (negative control)', async ({ page }) => {
  await open(page, 'lecture')
  expect(await violationsFor(page, { label: 'control', campus: 'live' })).toEqual([])
  // The fault a renderer would make by drawing items with no list around them.
  await epWin(page, 'lecture').locator('ul.note-list').first().evaluate((ul) => {
    const div = document.createElement('div')
    div.className = 'note-list planted'
    div.append(...ul.children)
    ul.replaceWith(div)
  })
  const found = await violationsFor(page, { label: 'control', campus: 'live' })
  expect(found.map((f) => f.rule)).toContain('listitem')
  expect(found.some((f) => f.target.includes('.planted'))).toBe(true)
})

test('lists, the quote and inline code are drawn as such in the lecture, and inline code is in the code font', async ({ page }) => {
  await open(page, 'lecture')
  const cold = epWin(page, 'lecture').getByRole('region', { name: 'Cold open' }).locator('.track-notes')
  await expect(cold.getByRole('listitem')).toHaveCount(2)
  expect(await cold.locator('ul.note-list').evaluate((el) => getComputedStyle(el).listStyleType)).toBe('disc')
  const quote = cold.getByRole('blockquote')
  await expect(quote).toBeVisible()
  // A quote is set apart by a rule down its side, not by colour alone.
  expect(await quote.evaluate((el) => parseFloat(getComputedStyle(el).borderLeftWidth))).toBeGreaterThanOrEqual(2)
  const fonts = await cold.locator('code.note-code').evaluate((el) => [getComputedStyle(el).fontFamily, getComputedStyle(el.closest('li')!).fontFamily])
  expect(fonts[0]).toContain('monospace')
  expect(fonts[0]).not.toBe(fonts[1])
  const trick = epWin(page, 'lecture').getByRole('region', { name: 'The trick' }).locator('.track-notes')
  expect(await trick.locator('ol.note-list').evaluate((el) => getComputedStyle(el).listStyleType)).toBe('decimal')
})

test('at 390 px the notes fit the window, a long inline code and a long mark included: nothing scrolls sideways', async ({ page }) => {
  // The fixture's code is short, so this serves a note with code and a mark far wider than a phone: both must wrap.
  const LONG = 'struct.pack_into_a_very_long_name(format_string_for_binary16,value_to_round_through_the_format,65520.0)'
  await serveRealCourses(page, { edit: (files) => {
    const episode = files.episode
    files.episode = (course, slug) => {
      const e = episode(course, slug)
      if (course === 'sample' && slug === 'episode-3') e.lecture.notes.coldOpen.text = `Sample code \`${LONG}\` and ==takeaway:${'a sample line to keep that runs on and on '.repeat(4)}end.==`
      return e
    }
  } })
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'lecture')
  const code = epWin(page, 'lecture').locator('code.note-code', { hasText: LONG })
  await expect(code).toBeVisible()
  expect((await code.boundingBox())!.height).toBeGreaterThan(40)
  await expect(epWin(page, 'lecture').locator('mark.note-mark-takeaway').first()).toBeVisible()
  const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(scroll).toBeLessThanOrEqual(inner)
  const [body, client] = await page.locator('.win-episode .win-body').evaluate((el) => [el.scrollWidth, el.clientWidth])
  expect(body).toBeLessThanOrEqual(client)
  await shot(page, 'notes-text-lecture-390', epWin(page, 'lecture'))
})

test('bold inside a mark that is bold already is underlined, so it still shows', async ({ page }) => {
  await serveRealCourses(page, { edit: (files) => {
    const episode = files.episode
    files.episode = (course, slug) => {
      const e = episode(course, slug)
      if (course === 'sample' && slug === 'episode-3') e.lecture.notes.coldOpen.text = 'Plain **bold**. ==careful:Mind the **gap** here.== ==takeaway:Keep **this**.== A ==term:dot **product**== too.'
      return e
    }
  } })
  await open(page, 'lecture')
  const cold = epWin(page, 'lecture').getByRole('region', { name: 'Cold open' }).locator('.track-notes')
  const line = (target: Locator) => target.evaluate((el) => getComputedStyle(el).textDecorationLine)
  for (const inner of ['.note-mark-careful strong strong', '.note-mark-takeaway strong strong', '.note-mark-term dfn strong']) {
    await expect(cold.locator(inner), inner).toBeVisible()
    expect(await line(cold.locator(inner)), inner).toBe('underline')
  }
  // Inside a term the solid line lies over the term's dotted one, as thick or thicker, so no dot shows beside it.
  const thick = (target: Locator) => target.evaluate((el) => parseFloat(getComputedStyle(el).textDecorationThickness))
  const [dotted, solid] = [await thick(cold.locator('.note-mark-term dfn')), await thick(cold.locator('.note-mark-term dfn strong'))]
  expect(dotted).toBeGreaterThan(0)
  expect(solid).toBeGreaterThanOrEqual(dotted)
  // Bold outside a mark, and the bold a mark gives its whole text, carry no line.
  expect(await line(cold.locator('p > strong').first())).toBe('none')
  expect(await line(cold.locator('.note-mark-careful > strong'))).toBe('none')
})

test('a quote is ruled in dough on screen and in ink on paper, where dough prints too faint', async ({ page }) => {
  await open(page, 'handout')
  const quote = page.locator('.sheet .note-quote')
  const rule = () => quote.evaluate((el) => getComputedStyle(el).borderLeftColor)
  expect(await rule()).toBe('rgb(232, 192, 125)')
  await page.emulateMedia({ media: 'print' })
  expect(await rule()).toBe(INK)
  expect(await quote.evaluate((el) => parseFloat(getComputedStyle(el).borderLeftWidth))).toBeGreaterThanOrEqual(1.5)
})

for (const format of ['A4', 'Letter'] as const) {
  test(`the cheat sheet of the fixture, with every construct, prints on one ${format} page with its marks filled`, async ({ page }) => {
    await open(page, 'handout')
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByRole('button', { name: 'Print this sheet' })).toBeHidden()
    await expect(page.getByRole('heading', { level: 2, name: 'The kitchen picture' })).toBeVisible()
    for (const m of MARKS) {
      const seen = await look(page.locator(`.sheet mark.note-mark-${m.name}`).first())
      expect(seen.fill, m.name).toBe(FILL[m.name])
      expect(seen.adjust, m.name).toBe('exact')
    }
    await expect(page.locator('.sheet').getByText('Watch out:')).toBeVisible()
    await expect(page.locator('.sheet').getByText('Takeaway:')).toBeVisible()
    const pdf = await page.pdf({ format })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).toHaveLength(1)
    if (process.env.SHOTS_DIR) {
      writeFileSync(`${process.env.SHOTS_DIR}/notes-text-handout-${format}.pdf`, pdf)
      await page.setViewportSize({ width: 794, height: 1123 })
      await shot(page, `notes-text-handout-print-${format}`, page.locator('.sheet'))
    }
  })
}
