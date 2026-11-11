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
