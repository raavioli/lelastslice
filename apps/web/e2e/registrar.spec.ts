import type { Page } from '@playwright/test'
import { campusCatalogue, campusDone } from '../src/iso/campusFixture'
import { frameCam } from '../src/iso/camera'
import { project } from '../src/iso/iso'
import { buildCampusLayout, WALL_H } from '../src/iso/layout'
import { remoteFootprint } from '../src/iso/overlay'
import { buildWorld } from '../src/iso/world'
import { expect, map, PROVIDERS, settled, test } from './fixtures'

const layout = buildCampusLayout(campusCatalogue)
const office = layout.registrar.box
const world = buildWorld(campusCatalogue, layout, {}, campusDone)

const ana = { id: 'u1', email: 'ana@example.com', displayName: 'Ana', roles: ['learner'], identities: [{ kind: 'email' }, { kind: 'passkey', label: 'Laptop' }] }
const heading = (page: Page) => page.getByRole('heading', { name: 'Sign in or create an account' })

test.describe('the Registrar building', () => {
  test.beforeEach(async ({ page, errors }) => {
    void errors
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
  })

  test('is a button on the campus; clicking it flies there and opens the registration desk', async ({ page }) => {
    const b = page.getByRole('button', { name: "Registrar's Office", exact: true })
    await expect(b).toBeVisible()
    await b.click()
    await expect(page).toHaveURL(/\/registrar$/)
    await expect(heading(page)).toBeVisible()
  })

  test('opens from the keyboard', async ({ page }) => {
    const b = page.getByRole('button', { name: "Registrar's Office", exact: true })
    await b.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/registrar$/)
  })

  for (const [w, h] of [[1280, 800], [390, 844]] as const) {
    test(`${w}x${h}: it is on the campus frame, not under the remote, and a click on its roof opens the desk`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h })
      await page.goto('/demo')
      await expect(map(page)).toBeVisible()
      await settled(page)
      const stage = (await page.locator('.iso .stage').boundingBox())!
      const campusCam = frameCam(world.targets.get('campus')!.frame, stage.width, stage.height, 1)
      // The middle of the front roof slope, where the name label sits.
      const roofY = office.y - 0.7 + ((office.d + 1.4) * 3) / 4
      const p = project(office.x + office.w / 2, roofY, WALL_H + 2)
      const x = (p.x - campusCam.cx) * campusCam.s + stage.width / 2
      const y = (p.y - campusCam.cy) * campusCam.s + stage.height / 2
      expect(x > 0 && x < stage.width && y > 0 && y < stage.height, 'on screen').toBe(true)
      const r = remoteFootprint(stage.width, stage.height)
      expect(x < r.x0 || y < r.y0, 'not under the remote').toBe(true)
      await page.mouse.click(stage.x + x, stage.y + y)
      await expect(page).toHaveURL(/\/registrar$/)
    })
  }
})

test.describe('the registration desk, signed out', () => {
  test('requests a magic link with the CSRF header and says Check your email', async ({ page, context, errors, baseURL }) => {
    void errors
    await context.addCookies([{ name: 'lls_csrf', value: 'csrf-abc', url: baseURL! }])
    const seen: { body: string | null; csrf: string | undefined }[] = []
    await page.route('**/api/auth/magic-link', async (route) => {
      seen.push({ body: route.request().postData(), csrf: await route.request().headerValue('x-csrf-token') ?? undefined })
      await route.fulfill({ status: 202, json: { status: 'sent' } })
    })
    await page.goto('/registrar')
    await expect(heading(page)).toBeVisible()
    await page.getByLabel('Email').fill('ana@example.com')
    await page.getByRole('button', { name: /email me a sign in link/i }).click()
    await expect(page.getByText('Check your email')).toBeVisible()
    expect(seen).toEqual([{ body: '{"email":"ana@example.com"}', csrf: 'csrf-abc' }])
  })

  // No console error check in these: the browser logs the 4xx and 5xx they make on purpose.
  for (const [status, error, text] of [
    [400, 'email', 'valid email'],
    [429, 'rate', 'Too many requests'],
    [503, 'mail', 'could not send the email'],
  ] as const) {
    test(`a ${status} from the magic link request shows its message, not Check your email`, async ({ page }) => {
      await page.route('**/api/auth/magic-link', (route) => route.fulfill({ status, json: { error } }))
      await page.goto('/registrar')
      await page.getByLabel('Email').fill('ana@example.com')
      await page.getByRole('button', { name: /email me a sign in link/i }).click()
      await expect(page.getByRole('alert')).toContainText(text)
      await expect(page.getByText('Check your email')).toHaveCount(0)
    })
  }

  test('shows a friendly message for ?error=link', async ({ page, errors }) => {
    void errors
    await page.goto('/registrar?error=link')
    await expect(page.getByRole('alert')).toContainText('That sign in link did not work')
    await expect(page.getByLabel('Email')).toBeVisible()
  })

  test('shows Google and Apple disabled, coming soon, with no link, when providers say so', async ({ page }) => {
    await page.goto('/registrar')
    await expect(heading(page)).toBeVisible()
    for (const name of ['Google', 'Apple']) {
      const b = page.getByRole('button', { name: new RegExp(name) })
      await expect(b).toBeDisabled()
      await expect(page.getByRole('link', { name: new RegExp(name) })).toHaveCount(0)
    }
    await expect(page.getByText('coming soon')).toHaveCount(2)
    await expect(page.locator('a[href*="/api/auth/oauth/"]')).toHaveCount(0)
  })

  test('links to an enabled provider', async ({ page }) => {
    await page.route('**/api/auth/providers', (route) => route.fulfill({ json: PROVIDERS.map((p) => (p.id === 'google' ? { ...p, enabled: true } : p)) }))
    await page.goto('/registrar')
    await expect(page.getByRole('link', { name: /Google/ })).toHaveAttribute('href', '/api/auth/oauth/google/start')
    await expect(page.getByRole('button', { name: /Apple/ })).toBeDisabled()
  })

  test('offers Sign in in the header, linking to /registrar', async ({ page }) => {
    await page.goto('/demo')
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/registrar')
  })
})

test.describe('the registration desk, signed in', () => {
  test('shows the account, the header badge, and signs out', async ({ page, context, errors, baseURL }) => {
    void errors
    await context.addCookies([{ name: 'lls_csrf', value: 'csrf-xyz', url: baseURL! }])
    let signedIn = true
    let logoutCsrf: string | null | undefined
    await page.route('**/api/me', (route) => (signedIn ? route.fulfill({ json: ana }) : route.fulfill({ status: 401, json: {} })))
    await page.route('**/api/auth/logout', async (route) => {
      logoutCsrf = await route.request().headerValue('x-csrf-token')
      signedIn = false
      await route.fulfill({ status: 204 })
    })
    await page.goto('/registrar')
    const card = page.getByRole('region', { name: 'Your account' })
    await expect(card).toContainText('ana@example.com')
    await expect(card).toContainText('learner')
    await expect(card).toContainText('Passkey: Laptop')
    await expect(page.getByRole('button', { name: 'Add a passkey' })).toBeVisible()
    const badge = page.getByRole('banner').getByRole('link', { name: 'Account: ana@example.com' })
    await expect(badge).toHaveText('A')
    await expect(badge).toHaveAttribute('href', '/registrar')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(heading(page)).toBeVisible()
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible()
    expect(logoutCsrf).toBe('csrf-xyz')
  })

  test('the signed in header badge shows on the campus too', async ({ page, errors }) => {
    void errors
    await page.route('**/api/me', (route) => route.fulfill({ json: ana }))
    await page.goto('/demo')
    await expect(page.getByRole('banner').getByRole('link', { name: 'Account: ana@example.com' })).toBeVisible()
  })
})

test.describe('the confirm page', () => {
  const verifyPosts = (page: Page) => {
    const seen: { body: string | null; csrf: string | null }[] = []
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().endsWith('/api/auth/magic-link/verify')) seen.push({ body: r.postData(), csrf: null })
    })
    return seen
  }

  test('shows Confirm sign in, removes the token from the address bar, and posts nothing until the click', async ({ page, errors }) => {
    void errors
    const seen = verifyPosts(page)
    await page.goto('/registrar/confirm#token=tok-123')
    await expect(page.getByRole('heading', { name: 'Confirm sign in' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Confirm sign in' })).toBeEnabled()
    expect(page.url()).not.toContain('tok-123')
    expect(page.url()).not.toContain('#')
    await page.waitForTimeout(500)
    expect(seen).toEqual([])
  })

  test('on the click posts the token with the CSRF header, then shows the signed in account', async ({ page, context, errors, baseURL }) => {
    void errors
    await context.addCookies([{ name: 'lls_csrf', value: 'csrf-c', url: baseURL! }])
    let signedIn = false
    let csrf: string | null | undefined
    let body: string | null = null
    await page.route('**/api/me', (route) => (signedIn ? route.fulfill({ json: ana }) : route.fulfill({ status: 401, json: { error: 'signed_out' } })))
    await page.route('**/api/auth/magic-link/verify', async (route) => {
      csrf = await route.request().headerValue('x-csrf-token')
      body = route.request().postData()
      signedIn = true
      await route.fulfill({ json: ana })
    })
    await page.goto('/registrar/confirm#token=tok-123')
    await page.getByRole('button', { name: 'Confirm sign in' }).click()
    await expect(page).toHaveURL(/\/registrar$/)
    await expect(page.getByRole('region', { name: 'Your account' })).toContainText('ana@example.com')
    await expect(page.getByRole('banner').getByRole('link', { name: 'Account: ana@example.com' })).toBeVisible()
    expect(body).toBe('{"token":"tok-123"}')
    expect(csrf).toBe('csrf-c')
  })

  // No console error check: the browser logs the 400 this test makes on purpose.
  test('an expired or used link shows the friendly message and a way to ask again', async ({ page }) => {
    await page.route('**/api/auth/magic-link/verify', (route) => route.fulfill({ status: 400, json: { error: 'link' } }))
    await page.goto('/registrar/confirm#token=old')
    await page.getByRole('button', { name: 'Confirm sign in' }).click()
    await expect(page.getByRole('alert')).toContainText('This link has expired or was already used')
    await page.getByRole('link', { name: 'Request a new link' }).click()
    await expect(page).toHaveURL(/\/registrar$/)
    await expect(heading(page)).toBeVisible()
  })

  test('a link with no token shows the same message and never posts', async ({ page, errors }) => {
    void errors
    const seen = verifyPosts(page)
    await page.goto('/registrar/confirm')
    await expect(page.getByRole('alert')).toContainText('This link has expired or was already used')
    await expect(page.getByRole('button', { name: 'Confirm sign in' })).toHaveCount(0)
    expect(seen).toEqual([])
  })
})
