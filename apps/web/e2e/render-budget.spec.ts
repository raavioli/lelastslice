import { PLACES } from '../src/iso/placeSpecs'
import { expect, map, test } from './fixtures'

// The render budget (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Render budget"; LLS-45 AC4, which absorbs LLS-23's node ceiling).
// What is counted: DOM nodes, every element inside the SVG named "Campus map", on /demo at 1280 by 800 with reduced
// motion, once the map is visible. The first render is in the far zoom band, so near detail is not in the count:
// it is not drawn.
const SELECTOR = '[aria-label="Campus map"] *'
// Measured on 2026-11-13 on the lane's build: 3097 elements. The ceiling leaves under 2 in 100 of room: a new school
// adds its yard, its halls and their classrooms, and that is a reason to measure again and move the ceiling, with the count.
// Measured again on 2026-11-17, after the look pass: 3054 elements. The ceiling did not move.
// Measured on 2026-12-24 on the peninsula (LLS-171 slice 1): 2994 elements, with the islands, their shores and the bridges gone and about
// 100 trees in. The ceiling is the count plus 2 in 100 (3054), rounded up to the next 10.
// Measured on 2026-12-24 with the life layer in (LLS-171 slice 2): the same mount in jsdom counts 3012 elements before it and 3091 after, so +79 as the spec
// predicts, and the browser count should be 2994 + 79 = 3073 (inference: the hosted run logs the true count; correct this if it differs). The ceiling is
// that count plus 2 in 100 (3134.5), rounded up to the next 10.
// Measured on 2026-12-25 with the ground slice (LLS-171 slice 3: the pond, the shadow sheet and the flags' pattern), in the browser: 3084 elements, as the spec
// predicted (3073 + 11). The ceiling did not move.
// Measured on 2026-12-26 with the campus catalogue (LLS-181: 5 annex sites, the slabs, the names and the card's site buttons): 3114 elements at 1280 by 800 and 3106 at 390 by 844, in the browser (3115 and 3108 after the planned names were ranked first, which writes more names),
// against 3115 and at most 3111 expected. The ceiling did not move.
// Measured on 2026-12-26 with the Stadium at 20 by 14 and its bowl at 24 points (LLS-184, doc-19 section 6): 3095 elements at 1280 by 800 on the drawn path,
// 19 fewer than before. With a picture it is about 96 fewer again (4 elements in place of about 100; doc-19 section 2). The ceiling did not move.
const CEILING = 3140

test.use({ viewport: { width: 1280, height: 800 } })

test('first render stays under the SVG element ceiling', async ({ page, errors }) => {
  void errors
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  await expect(map(page)).toHaveAttribute('data-band', 'far')
  await expect(map(page)).toHaveAttribute('data-art', 'drawn') // the count is of the drawn path: the preview holds no art
  const count = await page.locator(SELECTOR).count()
  console.log(`render budget: ${count} elements match ${SELECTOR} on /demo, the ceiling is ${CEILING}`)
  expect(count, 'elements inside the campus SVG').toBeLessThanOrEqual(CEILING)
  // Near detail is left out of the far band, not hidden in it.
  expect(await page.locator('[aria-label="Campus map"] [data-id$="/kit"]').count()).toBe(0)
  // Course names are near detail; the civic names (the Registrar and the places) show in the far band too (LLS-163).
  const civic = ["Registrar's Office", ...PLACES.map((p) => p.title)]
  const courseNames = (await page.locator('[aria-label="Campus map"] .lbl-course').allTextContents()).filter((t) => !civic.includes(t))
  expect(courseNames).toEqual([])
})

// The instrument, checked: one more element in the map is one more in the count, and the near band, which draws
// the door kits and the course and place names, counts more than the far band.
test('control: the count sees an added element, and the near band counts more than the far band', async ({ page, errors }) => {
  void errors
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
  const far = await page.locator(SELECTOR).count()
  await page.evaluate(() => document.querySelector('[aria-label="Campus map"]')!.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g')))
  expect(await page.locator(SELECTOR).count()).toBe(far + 1)
  const b = (await map(page).boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  // Founder ruling of 2026-12-24: the first frame is smaller on the peninsula, so it takes two wheel steps to reach the near band.
  await page.mouse.wheel(0, -200)
  await page.mouse.wheel(0, -200)
  await expect(map(page)).toHaveAttribute('data-band', 'near')
  const near = await page.locator(SELECTOR).count()
  expect(await page.locator('[aria-label="Campus map"] [data-id$="/kit"]').count()).toBe(5)
  expect(near).toBeGreaterThan(far + 1)
})
