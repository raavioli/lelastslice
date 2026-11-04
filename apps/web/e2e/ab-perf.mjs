// A/B of the SVG and canvas renderers with one script.
//   node e2e/ab-perf.mjs <base url> <output dir> [runs]
// First render time, frame intervals during a campus to episode flight and
// during wheel zoom, channel switch time; plus side by side screenshots.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

const [base, out, runsArg] = process.argv.slice(2)
const RUNS = Number(runsArg ?? 3)
mkdirSync(out, { recursive: true })
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)]
const pct = (a, p) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))]
const r1 = (v) => Math.round(v * 10) / 10

// Samples every animation frame interval until stop() is called.
const sampler = `
window.__sample = { on: false, d: [], last: 0 }
const loop = (t) => { const s = window.__sample; if (s.on) { if (s.last) s.d.push(t - s.last); s.last = t } requestAnimationFrame(loop) }
requestAnimationFrame(loop)
window.__ready = 0
const check = () => {
  const r = new URLSearchParams(location.search).get('renderer')
  let ok = false
  if (r === 'canvas') {
    const c = document.querySelector('canvas')
    if (c && c.width > 300) {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      const seen = new Set(); for (let i = 0; i < d.length; i += 4 * 211) seen.add((d[i] << 16) | (d[i+1] << 8) | d[i+2])
      ok = seen.size > 8
    }
  } else ok = document.querySelectorAll('svg polygon').length > 200
  if (ok) window.__ready = performance.now(); else requestAnimationFrame(check)
}
requestAnimationFrame(check)
`
const startSampling = (page) => page.evaluate(() => { const s = window.__sample; s.d = []; s.last = 0; s.on = true })
const stopSampling = (page) => page.evaluate(() => { const s = window.__sample; s.on = false; return s.d })

async function run(browser, renderer, throttle) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  await page.addInitScript(sampler)
  await page.goto(`${base}/demo?renderer=${renderer}`)
  await page.waitForFunction(() => window.__ready > 0, null, { timeout: 60000 })
  const firstRender = await page.evaluate(() => window.__ready)
  await page.waitForTimeout(600)

  // Campus to episode flight.
  const ep = page.getByRole('button', { name: 'Lecture: S1 E4, Large Course', exact: true })
  await ep.focus()
  await startSampling(page)
  await page.keyboard.press('Enter')
  await page.locator('[role=group][aria-label="Campus map"]').and(page.locator('[data-moving="true"]')).waitFor({ timeout: 5000 }).catch(() => {})
  await page.locator('[role=group][aria-label="Campus map"][data-moving="false"]').waitFor({ timeout: 20000 })
  const flight = await stopSampling(page)
  await page.waitForTimeout(500)

  // Wheel zoom: 80 notches over the middle of the stage, in then out.
  await page.getByRole('button', { name: 'Whole campus' }).click()
  await page.locator('[data-moving="false"]').waitFor()
  await page.waitForTimeout(1200)
  await page.mouse.move(640, 450)
  await startSampling(page)
  for (let i = 0; i < 80; i++) { await page.mouse.wheel(0, i < 40 ? -90 : 90); await page.waitForTimeout(8) }
  await page.waitForTimeout(100)
  const wheel = await stopSampling(page)

  // Channel switch, with a course open.
  await page.getByRole('button', { name: 'Whole campus' }).click()
  await page.locator('[data-moving="false"]').waitFor()
  const course = page.getByRole('button', { name: 'Course: Large Course', exact: true })
  await course.focus()
  await page.keyboard.press('Enter')
  await page.locator('[data-moving="false"]').waitFor({ timeout: 20000 })
  await page.waitForTimeout(800)
  const sw = await page.evaluate(async () => {
    const frames = (n) => new Promise((res) => { const f = () => (--n <= 0 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f) })
    const btn = [...document.querySelectorAll('.remote button')].find((b) => b.getAttribute('aria-label') === 'Channel up' || b.textContent.trim() === 'Channel up' || b.textContent.includes('Channel up'))
    const t0 = performance.now()
    btn.click()
    while (!document.querySelector('[aria-label="Cheat sheet: S2 E4, Large Course"]')) await frames(1)
    const committed = performance.now() - t0
    await frames(3)
    return { committed, painted: performance.now() - t0 }
  })
  await ctx.close()
  return { firstRender, flight, wheel, sw }
}

async function shots(browser, renderer) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto(`${base}/demo?renderer=${renderer}`)
  await page.locator('[role=group][aria-label="Campus map"]').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${out}/${renderer}-campus.png` })
  const visit = async (name) => { const b = page.getByRole('button', { name, exact: true }); await b.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(1200) }
  await visit('Course: Large Course')
  await page.screenshot({ path: `${out}/${renderer}-interior.png` })
  await visit("Teacher's desk: tests, Large Course")
  await page.screenshot({ path: `${out}/${renderer}-teacher.png` })
  await ctx.close()
}

const browser = await chromium.launch({ args: (process.env.AB_ARGS ?? '').split(' ').filter(Boolean) })
const result = {}
for (const throttle of [1, 4]) {
  for (const renderer of ['svg', 'canvas']) {
    const runs = []
    for (let i = 0; i < RUNS; i++) runs.push(await run(browser, renderer, throttle))
    const m = (f) => r1(median(runs.map(f)))
    result[`${renderer}@${throttle}x`] = {
      firstRenderMs: m((r) => r.firstRender),
      flightFrameMedianMs: m((r) => median(r.flight)),
      flightFrameP95Ms: m((r) => pct(r.flight, 0.95)),
      flightFrames: m((r) => r.flight.length),
      wheelFrameMedianMs: m((r) => median(r.wheel)),
      wheelFrameP95Ms: m((r) => pct(r.wheel, 0.95)),
      wheelFrames: m((r) => r.wheel.length),
      switchCommittedMs: m((r) => r.sw.committed),
      switchPaintedMs: m((r) => r.sw.painted),
      raw: runs.map((r) => ({ first: r.firstRender, fm: median(r.flight), fp: pct(r.flight, 0.95), wm: median(r.wheel), wp: pct(r.wheel, 0.95), sw: r.sw })),
    }
  }
}
for (const renderer of ['svg', 'canvas']) await shots(browser, renderer)
await browser.close()
writeFileSync(`${out}/results.json`, JSON.stringify(result, null, 2))
console.log(JSON.stringify(Object.fromEntries(Object.entries(result).map(([k, v]) => [k, { ...v, raw: undefined }])), null, 1))
