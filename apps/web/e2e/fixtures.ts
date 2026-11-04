import { expect, test as base, type Page } from '@playwright/test'
import { campusCatalogue } from '../src/iso/campusFixture'

export const PROVIDERS = [
  { id: 'email', enabled: true },
  { id: 'passkey', enabled: true },
  { id: 'google', enabled: false },
  { id: 'apple', enabled: false },
]

// Every test runs against the server the config started, and fails on any
// console error or uncaught page error.
export const test = base.extend<{ errors: string[] }>({
  page: async ({ page }, use) => {
    // The header asks who is signed in on every page; unless a test says otherwise nobody is,
    // and the real API never gets asked.
    await page.route('**/api/me', (route) => route.fulfill({ status: 401, json: { error: 'signed_out' } }))
    // A signed in learner's progress syncs on every page; the server has nothing to say unless a test says otherwise.
    await page.route('**/api/sync/**', (route) => {
      let body: { expectUser?: string } = {}
      try {
        body = JSON.parse(route.request().postData() ?? '{}')
      } catch {
        // A body that is not JSON just gets the default answer.
      }
      return route.fulfill({ json: { userId: body.expectUser, applied: 0, skipped: 0, lastSeq: 0, changes: [], more: false } })
    })
    // The live campus ('/' and every window address) asks for the catalogue; serve the sample campus unless a test says otherwise.
    await page.route('**/api/catalogue', (route) => route.fulfill({ json: campusCatalogue }))
    await page.route('**/api/auth/providers', (route) => route.fulfill({ json: PROVIDERS }))
    await use(page)
  },
  baseURL: async ({}, use) => {
    const port = process.env.E2E_PORT
    if (!port) throw new Error('E2E_PORT not set: start the suite with pnpm test:e2e')
    await use(`http://127.0.0.1:${port}`)
  },
  errors: async ({ page }, use) => {
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() !== 'error') return
      // A signed out visitor gets 401 from /api/me by design; the browser logs every 4xx.
      if (m.text().includes('status of 401') && m.location().url.endsWith('/api/me')) return
      errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(String(e)))
    await use(errors)
    expect(errors, 'console and page errors').toEqual([])
  },
})
export { expect }

export const map = (page: Page) => page.getByRole('group', { name: 'Campus map' })
export const crumbs = (page: Page) => page.getByRole('navigation', { name: 'Breadcrumb' })

// Wait until the camera has stopped flying.
export async function settled(page: Page) {
  await expect(map(page)).toHaveAttribute('data-moving', 'false')
}

// Visit a target the way a keyboard user does: focus its button, press Enter.
export async function visit(page: Page, name: string) {
  const b = page.getByRole('button', { name, exact: true })
  await b.focus()
  await page.keyboard.press('Enter')
  await settled(page)
}

// How see-through a part of a building is (0 gone, 1 solid): the SVG group's computed opacity.
export async function fadeOpacity(page: Page, id: string): Promise<number> {
  return page.evaluate((id) => {
    const g = document.querySelector(`g[data-id="${id}"]`)
    return g ? Number(getComputedStyle(g).opacity) : Number.NaN
  }, id)
}

export const LARGE = 'ai-engineering/large-course'

// A window by its accessible name.
export const win = (page: Page, name: string | RegExp) => page.getByRole('dialog', { name })

// The window's box on the page.
export async function boxOf(page: Page, name: string | RegExp) {
  return (await win(page, name).boundingBox())!
}
