import { expect, map, test } from './fixtures'

// The campus is drawn by SVG only; a leftover ?renderer=canvas link changes nothing.
for (const url of ['/demo', '/demo?renderer=canvas']) {
  test(`${url} draws the SVG campus and no canvas`, async ({ page }) => {
    await page.goto(url)
    await expect(map(page)).toBeVisible()
    await expect(page.locator('.iso svg')).toHaveCount(1)
    await expect(page.locator('.iso canvas')).toHaveCount(0)
  })
}
