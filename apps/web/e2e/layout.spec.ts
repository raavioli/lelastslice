import type { Page } from '@playwright/test'
import { expect, map, test, visit } from './fixtures'

// The campus fills the space between the header and the footer, and nothing
// of it (toolbar, remote) slides under either.
const boxOf = async (page: Page, sel: string) => (await page.locator(sel).boundingBox())!

for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  test(`${w}x${h}: the map fills main; toolbar and remote stay clear of header and footer`, async ({ page, errors }) => {
    void errors
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/demo')
    await expect(map(page)).toBeVisible()
    await visit(page, 'Course: Large Course')

    const header = await boxOf(page, '.site-header')
    const main = await boxOf(page, '.site-main')
    const footer = await boxOf(page, '.site-footer')
    const iso = await boxOf(page, '.iso')
    const stage = await boxOf(page, '.iso .stage')
    expect(main.y).toBeGreaterThanOrEqual(header.y + header.height - 1)
    expect(footer.y).toBeGreaterThanOrEqual(main.y + main.height - 1)
    expect(footer.y + footer.height).toBeLessThanOrEqual(h + 1)
    // The map takes all of main, and the page itself does not scroll.
    expect(iso.height).toBeGreaterThanOrEqual(main.height - 1)
    expect(stage.width).toBeGreaterThanOrEqual(w - 1)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(h)

    // The toolbar buttons stay on one line.
    for (const name of ['Back out', 'Whole campus']) {
      const b = (await page.getByRole('button', { name, exact: true }).boundingBox())!
      expect(b.height, name).toBeLessThan(48)
      expect(b.y).toBeGreaterThanOrEqual(main.y)
    }
    // Open on a desktop, folded to one button on a phone.
    const remote = (await page.locator('.iso .remote, .iso .remote-unfold').boundingBox())!
    expect(remote.y).toBeGreaterThanOrEqual(main.y)
    expect(remote.y + remote.height).toBeLessThanOrEqual(footer.y + 1)
  })
}
