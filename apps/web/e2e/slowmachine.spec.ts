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
  await expect(win(page, 'Registration').getByRole('heading', { name: 'Sign in or create an account' })).toBeVisible()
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
