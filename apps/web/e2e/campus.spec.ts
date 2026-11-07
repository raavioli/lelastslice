import { campusCatalogue } from '../src/iso/campusFixture'
import { crumbs, expect, fadeOpacity, map, settled, test, visit } from './fixtures'

test.beforeEach(async ({ page, errors }) => {
  void errors
  await page.goto('/demo')
  await expect(map(page)).toBeVisible()
})

test('the campus loads with every district and building', async ({ page }) => {
  for (const s of campusCatalogue.schools) {
    await expect(page.getByRole('button', { name: `School: ${s.title}`, exact: true })).toBeVisible()
    for (const c of s.courses) await expect(page.getByRole('button', { name: `Course: ${c.title}`, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('button', { name: 'Prerequisite road: Algebra to Large Course' })).toBeAttached()
  await expect(crumbs(page)).toHaveText('Campus')
})

test('clicking a building flies to the course and lifts its roof', async ({ page }) => {
  await page.getByRole('button', { name: 'Course: Large Course', exact: true }).click()
  await settled(page)
  await expect(crumbs(page)).toHaveText('Campus / AI Engineering / Large Course')
  await expect.poll(() => fadeOpacity(page, 'ai-engineering/large-course/roof')).toBeLessThan(0.05)
  await expect(page.getByRole('button', { name: /^Roadmap: \d+ stops, \d+ done, Large Course$/ })).toBeVisible()
  await expect(page.getByRole('button', { name: "Teacher's desk: tests, Large Course" })).toBeVisible()
})

test('the course button stays reachable after its roof lifts', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await expect(page.getByRole('button', { name: 'Course: Large Course', exact: true })).toBeAttached()
})

test('the classroom shows the Season 1 test until a season is picked in the Roadmap window, and the bookmarked folders on the desk', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await expect(page.getByRole('button', { name: /^Roadmap: \d+ stops, \d+ done, Large Course$/ })).toBeAttached()
  await expect(page.getByRole('button', { name: 'Season test: Season 1, Large Course', exact: true })).toBeAttached()
  await expect(page.getByRole('button', { name: 'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked' })).toBeAttached()
  await expect(page.getByRole('group', { name: 'Seasons remote' })).toHaveCount(0)
})

test('a click on a desk folder flies to it, and the sample campus stays put: it has no episode pages', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked', exact: true }).click()
  await settled(page)
  await expect(map(page)).toHaveAttribute('data-focus', 'ai-engineering/large-course/desks/s1/s1-e4/sheet')
  await expect(crumbs(page)).toHaveText('Campus / AI Engineering / Large Course / Your desk / S1 E4')
  await expect(page).toHaveURL(/\/demo$/)
})

test("the season test and the final exam open from the teacher's desk", async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'Season test: Season 1, Large Course', exact: true }).click()
  await settled(page)
  await expect(crumbs(page)).toHaveText("Campus / AI Engineering / Large Course / Teacher's desk / Season test")
  await page.getByRole('button', { name: 'Final exam: Large Course', exact: true }).click()
  await settled(page)
  await expect(map(page)).toHaveAttribute('data-focus', 'ai-engineering/large-course/teacher/final')
  await expect(crumbs(page)).toHaveText("Campus / AI Engineering / Large Course / Teacher's desk / Final exam")
})

test('the TA cubicle says it is coming soon', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'TA: opening soon, Large Course' }).click()
  await expect(page.getByRole('status', { name: 'Announcements' })).toContainText('coming soon')
})

test('the breadcrumb follows the camera after a drag', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await expect(crumbs(page)).toHaveText('Campus / AI Engineering / Large Course')
  const box = (await map(page).boundingBox())!
  await page.mouse.move(box.x + 640, box.y + 380)
  await page.mouse.down()
  for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + 640 - i * 60, box.y + 380 + i * 30)
  await page.mouse.up()
  await expect(crumbs(page)).not.toContainText('Large Course')
  await expect(crumbs(page)).toHaveText(/^Campus/)
})
