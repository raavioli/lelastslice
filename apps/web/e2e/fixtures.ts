import { expect, test as base, type Page } from '@playwright/test'

// Every test runs against the server the config started, and fails on any
// console error or uncaught page error.
export type Renderer = 'svg' | 'canvas'

// The suite runs once per renderer (playwright.config.ts projects set `renderer`).
export const test = base.extend<{ errors: string[]; renderer: Renderer }>({
  renderer: ['svg', { option: true }] as never,
  page: async ({ page, renderer }, use) => {
    const go = page.goto.bind(page)
    page.goto = (url, options) => go(`${url}${url.includes('?') ? '&' : '?'}renderer=${renderer}`, options)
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
      if (m.type() === 'error') errors.push(m.text())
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

// How see-through a part of a building is (0 gone, 1 solid), whichever renderer
// draws it: the SVG group's computed opacity, or the CSS variable the canvas
// renderer's button for that part points at.
export async function fadeOpacity(page: Page, id: string): Promise<number> {
  return page.evaluate((id) => {
    const g = document.querySelector(`g[data-id="${id}"]`)
    if (g) return Number(getComputedStyle(g).opacity)
    const b = document.querySelector(`button[data-id="${id}"]`)
    const [part, building] = (b?.getAttribute('data-fade') ?? '').split(':')
    const root = b?.closest('[role="group"]')
    const v = root ? getComputedStyle(root).getPropertyValue(`--${part === 'roof' ? 'roof' : 'wall'}-${building}`) : ''
    return v === '' ? Number.NaN : Number(v)
  }, id)
}
