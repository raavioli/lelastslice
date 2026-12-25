import { expect, map, test, win } from './fixtures'

// LLS-19: /registrar once failed on the self hosted runner, about 8x slower than a laptop around the failure
// (1.4x over the whole run); the campus map is a CPU bound first render. This is the recorded reproduction:
// slow the page's CPU on purpose, and the map and the Registration window must still come up within the
// ordinary five second expect budget, not a longer one. It is opt in, `E2E_SLOW=1 pnpm test:e2e`, and Chromium
// only (CDP throttling), so CI does not spend its minutes on it.
const SLOWDOWN = 16

test.skip(!process.env.E2E_SLOW, 'opt in with E2E_SLOW=1')

test('on a CPU sixteen times slower than a laptop, /registrar still shows the map and the Registration window within the default budget', async ({ page, errors, browserName }) => {
  test.skip(browserName !== 'chromium', 'CPU throttling is a Chromium DevTools feature')
  void errors
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN })
  await page.goto('/registrar')
  await expect(map(page)).toBeVisible()
  await expect(win(page, 'Sign in').getByRole('heading', { name: 'Sign in or create an account' })).toBeVisible()
})

// LLS-23 AC1, measured (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Render budget"): milliseconds from the start of navigation to the
// element named "Campus map" being visible, on /demo, at the same throttle. The page itself notes the moment: a
// script added before any of the page's own runs looks once a frame and keeps performance.now() of the first frame
// in which the map has a box and is not hidden. Reading the clock after `toBeVisible` instead would add the wait
// between two of its polls, up to half a second. It fails if the map is not visible inside the default expect
// budget, and it prints the figure, which the lane records before and after.
test('on a CPU sixteen times slower than a laptop, /demo reports its time to the map visible', async ({ page, errors, browserName }) => {
  test.skip(browserName !== 'chromium', 'CPU throttling is a Chromium DevTools feature')
  void errors
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN })
  await page.addInitScript(() => {
    const w = window as unknown as { mapVisibleAt?: number }
    const look = () => {
      const el = document.querySelector('[aria-label="Campus map"]')
      const box = el?.getBoundingClientRect()
      if (el && box && box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden') w.mapVisibleAt = performance.now() // rule: map-visible-noted-in-the-page
      else requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  await page.waitForFunction(() => (window as unknown as { mapVisibleAt?: number }).mapVisibleAt !== undefined)
  // performance.now() counts from the start of this navigation.
  const [seen, after] = await page.evaluate(() => [(window as unknown as { mapVisibleAt?: number }).mapVisibleAt ?? null, performance.now()] as const)
  expect(seen, 'the page noted the frame in which the map was first visible').not.toBeNull()
  const ms = Math.round(seen!)
  console.log(`time to the map visible on /demo at CPU throttle ${SLOWDOWN}: ${ms} ms (the clock read after the visibility check: ${Math.round(after)} ms)`)
  expect(ms).toBeGreaterThan(0)
  expect(seen!).toBeLessThanOrEqual(after)
})

// LLS-171 slice 3, the performance budget (backlog/docs/specs, "The campus ground: flags, pond and shadows", section "Performance budget"): a drag across
// the map on a phone sized view and a CPU four times slower. An init script notes performance.now() in every animation frame; the test drags the
// map with the button down, 40 moves of 6 px down the map (240 px, which fits a phone's 844), each awaited, and prints the median and the 95th centile gap between the frames of the drag. The lane
// records the figure before and after. It fails only if no frame was recorded: the budget is read from the printed figure, not asserted here.
test('on a phone sized view and a CPU four times slower, a drag across the map reports its frame gaps', async ({ page, errors, browserName }) => {
  test.skip(browserName !== 'chromium', 'CPU throttling is a Chromium DevTools feature')
  void errors
  await page.setViewportSize({ width: 390, height: 844 })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.addInitScript(() => {
    const w = window as unknown as { frameTimes: number[] }
    w.frameTimes = []
    const tick = () => {
      w.frameTimes.push(performance.now())
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  const box = (await map(page).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.waitForTimeout(500)
  const start = await page.evaluate(() => performance.now())
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 40; i++) await page.mouse.move(x, y + i * 6)
  await page.mouse.up()
  const end = await page.evaluate(() => performance.now())
  const all = await page.evaluate(() => (window as unknown as { frameTimes: number[] }).frameTimes)
  const frames = all.filter((t) => t >= start && t <= end)
  expect(frames.length, 'frames recorded during the drag').toBeGreaterThan(1)
  const gaps = frames.slice(1).map((t, i) => t - frames[i]!).sort((a, b) => a - b)
  const at = (p: number) => gaps[Math.min(gaps.length - 1, Math.floor(p * gaps.length))]!
  console.log(`DRAG frames=${frames.length} median=${at(0.5).toFixed(1)} p95=${at(0.95).toFixed(1)}`)
})
