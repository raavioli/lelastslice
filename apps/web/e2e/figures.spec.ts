// Figures in a real browser (docs/specs/figures.md, "Web"), in the Episode
// window over the campus: the sample course's episode 2 carries a still
// figure and a vector plot in its lecture and its cheat sheet. With
// SHOTS_DIR set, the window, the plot and a drag in progress are saved there.
import { writeFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { layout } from '../src/episode/vectors'
import { expect, realEpisode, serveRealCourses, test, win } from './fixtures'

const EP = '/course/sample-school/sample/episode-2'
const STILL = 'Sample figure: a long red arrow and a short green arrow leave one corner at the same angle.'
const plotData = realEpisode('sample', 'episode-2')!.lecture.notes.whatThisReallyIs.steps[0]!.figure!
if (plotData.kind !== 'vectorPlot') throw new Error('the sample note figure should be a vector plot')
const L = layout(plotData.axes)
const SIZES = [
  { name: '1280x800', width: 1280, height: 800 },
  { name: '390x844', width: 390, height: 844 },
] as const
type Part = 'lecture' | 'handout'
const PART = { lecture: 'Lecture', handout: 'Cheat sheet' } as const

test.beforeEach(async ({ page }) => {
  await serveRealCourses(page)
})

/** The Episode window showing a part of episode 2. */
const epWin = (page: Page, part: Part) => win(page, `${PART[part]}: Episode 2`)

async function open(page: Page, part: Part) {
  await page.goto(`${EP}/${part}`)
  await expect(epWin(page, part).getByRole('heading', { level: 1, name: 'Episode 2' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function shot(page: Page, name: string, target: Locator) {
  const dir = process.env.SHOTS_DIR
  if (!dir) return
  // Every animation that ends has ended; the campus boats and buses run for ever and are not waited for.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity))
  await target.screenshot({ path: `${dir}/${name}.png` })
}

/** Neither the page nor the window's body scrolls sideways. */
async function noSidewaysScroll(page: Page) {
  const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(scroll).toBeLessThanOrEqual(inner)
  const [body, client] = await page.locator('.win-episode .win-body').evaluate((el) => [el.scrollWidth, el.clientWidth])
  expect(body).toBeLessThanOrEqual(client)
}

/** The still figure has loaded and drawn at a real size. */
async function stillDrawn(img: Locator) {
  await img.scrollIntoViewIfNeeded()
  await expect(img).toBeVisible()
  await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  expect((await img.boundingBox())!.height).toBeGreaterThan(40)
}

/** Where a plot point is on the screen, through the plot's own screen matrix. */
async function screenPoint(page: Page, x: number, y: number) {
  return page.locator('.figure-plot .plot').first().evaluate(
    (svg, p) => {
      const q = new DOMPoint(p.x, p.y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!)
      return { x: q.x, y: q.y }
    },
    { x: L.px(x), y: L.py(y) },
  )
}

const tip = (page: Page) => page.getByRole('slider', { name: 'Tip of b' })
const readout = (page: Page, name: string) => page.getByRole('list', { name: 'Readouts' }).getByRole('listitem').filter({ has: page.locator('.readout-name', { hasText: new RegExp(`^${name}$`) }) }).locator('.readout-value')
// The tracks that hold the figures: the plot is in a note of What this really is, the still in a scene of The trick.
const plotTrack = (page: Page) => page.getByRole('region', { name: 'What this really is' }).locator('.track-notes')
const stillTrack = (page: Page) => page.getByRole('region', { name: 'The trick' }).locator('.track-story')

/** Show the notes, where the plot is: the window is too narrow for side by side until maximised. */
async function showNotes(page: Page) {
  await epWin(page, 'lecture').getByRole('button', { name: 'Notes', exact: true }).click()
  await page.locator('.figure-plot').scrollIntoViewIfNeeded()
}

/** The plot fits its track and keeps its view box's shape: both axes at one scale. */
async function plotFits(page: Page) {
  const svg = (await page.locator('.figure-plot .plot').boundingBox())!
  const track = (await plotTrack(page).boundingBox())!
  expect(svg.x + svg.width).toBeLessThanOrEqual(track.x + track.width + 1)
  expect(svg.width / svg.height).toBeCloseTo(L.width / L.height, 1)
  return { svg, track }
}

/** Drag the tip of b from (2, 3) to (4.2, 1.9); with snap it lands on (4, 2). */
async function dragTip(page: Page, midShot?: string) {
  await expect(tip(page)).toHaveCSS('touch-action', 'none')
  const from = await screenPoint(page, 2, 3)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  const mid = await screenPoint(page, 3.1, 2.4)
  await page.mouse.move(mid.x, mid.y, { steps: 6 })
  await expect(tip(page)).toHaveAttribute('aria-valuetext', 'x 3, y 2')
  await expect(page.locator('.figure-plot .plot')).toHaveClass(/plot-held/)
  // Held by a pointer, the tip has focus but not the keyboard's ring.
  await expect(tip(page)).toBeFocused()
  await expect(page.locator('.plot-focus')).toBeHidden()
  if (midShot) await shot(page, midShot, page.locator('.figure-plot'))
  const to = await screenPoint(page, 4.2, 1.9)
  await page.mouse.move(to.x, to.y, { steps: 6 })
  await page.mouse.up()
  await expect(tip(page)).toHaveAttribute('aria-valuetext', 'x 4, y 2')
  await expect(readout(page, 'Angle between a and b')).toHaveText('12.5 degrees')
  await expect(readout(page, 'Cosine of the angle between a and b')).toHaveText('0.976')
  await expect(readout(page, 'Dot product of a and b')).toHaveText('18')
  await expect(page.getByTestId('plot-said')).toHaveText(/^b \(4, 2\)\. Length of b: 4\.47\./)
}

for (const size of SIZES) {
  test.describe(`at ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } })

    test('the lecture window draws both figures within their tracks', async ({ page, errors }) => {
      void errors
      await open(page, 'lecture')
      const w = epWin(page, 'lecture')
      // The window opens narrower than side by side needs: the story first, with its still figure.
      await expect(w.getByRole('button', { name: 'Side by side' })).toHaveCount(0)
      await stillDrawn(w.getByRole('img', { name: STILL }))
      await noSidewaysScroll(page)
      await shot(page, `figures-window-story-${size.name}`, w)
      await showNotes(page)
      await expect(tip(page)).toHaveAttribute('aria-valuetext', 'x 2, y 3')
      const { svg, track } = await plotFits(page)
      // One track is up to 46rem; a figure stops at 34rem.
      if (track.width > 40 * 16) expect(svg.width).toBeLessThanOrEqual(34 * 16 + 1)
      await noSidewaysScroll(page)
      await shot(page, `figures-window-notes-${size.name}`, w)
      await shot(page, `figures-plot-${size.name}`, page.locator('.figure-plot'))
    })

    test('the cheat sheet window draws both figures', async ({ page, errors }) => {
      void errors
      await open(page, 'handout')
      const w = epWin(page, 'handout')
      await stillDrawn(w.getByRole('region', { name: 'The kitchen picture' }).getByRole('img', { name: STILL }))
      const plot = w.getByRole('region', { name: 'The mechanism' }).locator('.figure-plot')
      await plot.scrollIntoViewIfNeeded()
      await expect(plot).toBeVisible()
      await noSidewaysScroll(page)
      await shot(page, `figures-window-handout-${size.name}`, w)
    })

    test('a tip is dragged with the mouse and the readouts follow', async ({ page, errors }) => {
      void errors
      await open(page, 'lecture')
      await showNotes(page)
      await dragTip(page, `figures-mid-drag-${size.name}`)
      await noSidewaysScroll(page)
    })
  })
}

test.describe('in a window resized or maximised', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('resized narrow, the figures shrink with the window and the tip still drags', async ({ page, errors }) => {
    void errors
    await open(page, 'lecture')
    const w = epWin(page, 'lecture')
    await showNotes(page)
    const before = await plotFits(page)
    // Drag the window's corner 420 px to the left: the window, not the screen, gets narrow.
    const grip = (await w.getByTestId('resize-se').boundingBox())!
    const at = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.mouse.move(at.x - 420, at.y, { steps: 8 })
    await page.mouse.up()
    expect((await w.boundingBox())!.width).toBeLessThan(420)
    await page.locator('.figure-plot').scrollIntoViewIfNeeded()
    const after = await plotFits(page)
    expect(after.svg.width).toBeLessThan(before.svg.width - 100)
    expect(after.svg.width).toBeGreaterThan(after.track.width * 0.7)
    await noSidewaysScroll(page)
    await shot(page, 'figures-window-narrow-1280x800', w)
    await dragTip(page)
    await page.getByRole('button', { name: 'Story', exact: true }).click()
    const img = w.getByRole('img', { name: STILL })
    await stillDrawn(img)
    const story = (await stillTrack(page).boundingBox())!
    expect((await img.boundingBox())!.width).toBeLessThanOrEqual(story.width)
  })

  test('maximised, the lecture reads side by side with the plot in the notes', async ({ page, errors }) => {
    void errors
    await open(page, 'lecture')
    const w = epWin(page, 'lecture')
    await w.getByRole('button', { name: 'Maximise Lecture: Episode 2' }).click()
    await expect(w.getByRole('button', { name: 'Side by side' })).toHaveAttribute('aria-pressed', 'true')
    await stillDrawn(w.getByRole('img', { name: STILL }))
    await page.locator('.figure-plot').scrollIntoViewIfNeeded()
    const { svg } = await plotFits(page)
    expect(svg.width).toBeLessThanOrEqual(34 * 16 + 1)
    await noSidewaysScroll(page)
    await shot(page, 'figures-window-maximised-1280x800', w)
    await dragTip(page)
  })
})

test('a tip moves with the arrow keys, shows its focus ring, and nothing scrolls', async ({ page, errors }) => {
  void errors
  await open(page, 'lecture')
  await showNotes(page)
  // Reach the tip from the keyboard, so its focus ring shows: from the control before it, Tab.
  await tip(page).focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(tip(page)).toBeFocused()
  await expect(page.locator('.plot-tip .plot-focus')).toBeVisible()
  const scrolled = () => page.evaluate(() => [window.scrollY, document.querySelector('.win-episode .win-body')!.scrollTop])
  const before = await scrolled()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(tip(page)).toHaveAttribute('aria-valuetext', 'x -1, y 2')
  expect(await scrolled()).toEqual(before)
  await expect(page.getByTestId('plot-said')).toHaveText(/^b \(-1, 2\)\./)
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowDown']) await page.keyboard.press(key)
  await expect(tip(page)).toHaveAttribute('aria-valuetext', 'x 0, y 0')
  await expect(readout(page, 'Angle between a and b')).toHaveText('no angle')
  await expect(page.locator('.plot-arc')).toHaveCount(0)
})

test('with reduced motion nothing in a figure moves on its own', async ({ page, errors }) => {
  void errors
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, 'lecture')
  await showNotes(page)
  await tip(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect(tip(page)).toHaveAttribute('aria-valuetext', 'x 3, y 3')
  // This sees the plot and the figure boxes; inside a still figure's image it cannot see, which is why the validator refuses animation there.
  const moving = await page.locator('.figure').evaluateAll((figs) =>
    figs.flatMap((f) => [f, ...f.querySelectorAll('*')]).filter((el) => el.getAnimations().length > 0 || getComputedStyle(el).transitionDuration.split(',').some((d) => parseFloat(d) > 0)).length,
  )
  expect(moving).toBe(0)
})

for (const format of ['A4', 'Letter'] as const) {
  test(`the cheat sheet window with both figures prints on one ${format} page, the plot as it stands`, async ({ page, errors }) => {
    void errors
    await open(page, 'handout')
    await tip(page).focus()
    await page.keyboard.press('ArrowRight')
    await page.emulateMedia({ media: 'print' })
    await stillDrawn(page.getByRole('img', { name: STILL }))
    await expect(page.locator('.figure-plot .plot')).toBeVisible()
    await expect(page.locator('.plot-hint')).toBeHidden()
    await expect(readout(page, 'Dot product of a and b')).toBeVisible()
    await expect(readout(page, 'Dot product of a and b')).toHaveText('15')
    const width = (await page.locator('.figure-plot').boundingBox())!.width
    expect(width).toBeLessThanOrEqual((8 / 2.54) * 96 + 1)
    const pdf = await page.pdf({ format })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).toHaveLength(1)
    if (process.env.SHOTS_DIR) writeFileSync(`${process.env.SHOTS_DIR}/figures-handout-${format}.pdf`, pdf)
  })
}
