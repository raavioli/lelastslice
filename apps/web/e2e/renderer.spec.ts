import { expect, map, test } from './fixtures'

test('the page is drawn by the renderer the project asked for', async ({ page, renderer }) => {
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await expect(page.locator('.iso')).toHaveAttribute('data-renderer', renderer)
  await expect(page.locator('svg')).toHaveCount(renderer === 'svg' ? 1 : 0)
  await expect(page.locator('canvas')).toHaveCount(renderer === 'canvas' ? 1 : 0)
})

test('the canvas is painted, not blank, and sized to the device pixels', async ({ page, renderer }) => {
  test.skip(renderer !== 'canvas')
  await page.goto('/')
  await expect(map(page)).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const c = document.querySelector('canvas')!
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        const seen = new Set<number>()
        for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!)
        return seen.size
      }),
    )
    .toBeGreaterThan(8)
  const dims = await page.evaluate(() => {
    const c = document.querySelector('canvas')!
    return { w: c.width, cssW: c.getBoundingClientRect().width, dpr: devicePixelRatio }
  })
  expect(dims.w).toBe(Math.round(dims.cssW * dims.dpr))
})

// The same mouse click must pick the same target under both renderers.
test('clicking the same pixel picks the same target under both renderers', async ({ browser, renderer, baseURL }) => {
  test.skip(renderer !== 'svg', 'compares the two renderers itself; runs once')
  test.setTimeout(180_000)
  const open = async (r: string) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await page.goto(`${baseURL}/?renderer=${r}`)
    await expect(map(page)).toBeVisible()
    return { ctx, page }
  }
  const a = await open('svg')
  const b = await open('canvas')
  const grid: [number, number][] = []
  for (let x = 90; x < 1280; x += 130) for (let y = 90; y < 760; y += 110) grid.push([x, y])
  const scenes = { campus: async () => {}, course: async (p: typeof a.page) => {
    const btn = p.getByRole('button', { name: 'Course: Large Course', exact: true })
    await btn.focus()
    await p.keyboard.press('Enter')
  } }
  for (const [name, setup] of Object.entries(scenes)) {
    const results: string[][] = []
    for (const s of [a, b]) {
      await s.page.getByRole('button', { name: 'Whole campus' }).click()
      await setup(s.page)
      const box = (await map(s.page).boundingBox())!
      const out: string[] = []
      for (const [x, y] of grid) {
        await s.page.getByRole('button', { name: 'Whole campus' }).click()
        await setup(s.page)
        await s.page.mouse.click(box.x + x, box.y + y)
        out.push((await map(s.page).getAttribute('data-focus')) ?? '')
      }
      results.push(out)
    }
    expect(new Set(results[0]).size, `${name}: the grid must hit several targets`).toBeGreaterThan(3)
    expect(results[1], name).toEqual(results[0])
  }
  await a.ctx.close()
  await b.ctx.close()
})
