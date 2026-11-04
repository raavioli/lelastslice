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
  await expect(page.getByRole('button', { name: 'Lecture: Season 1, Large Course' })).toBeVisible()
  await expect(page.getByRole('button', { name: "Teacher's desk: tests, Large Course" })).toBeVisible()
})

test('the course button stays reachable after its roof lifts', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await expect(page.getByRole('button', { name: 'Course: Large Course', exact: true })).toBeAttached()
})

test('switching channel with the remote changes what the classroom shows', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  const remote = page.getByRole('group', { name: 'Seasons remote' })
  await expect(remote.getByRole('status')).toHaveText('CH 1: Season 1')
  await expect(page.getByRole('button', { name: 'Cheat sheet: S1 E4, Large Course' })).toBeAttached()
  await remote.getByRole('button', { name: 'Channel up' }).click()
  await expect(remote.getByRole('status')).toHaveText('CH 2: Season 2')
  for (const what of ['Lecture', 'Cheat sheet', 'Flash cards']) {
    await expect(page.getByRole('button', { name: `${what}: S2 E4, Large Course` })).toBeAttached()
  }
  await expect(page.getByRole('button', { name: 'Season test: Season 2, Large Course' })).toBeAttached()
  await expect(page.getByRole('button', { name: 'Final exam: Large Course' })).toBeAttached()
  await expect(page.getByRole('button', { name: 'Cheat sheet: S1 E4, Large Course' })).toHaveCount(0)
  await page.keyboard.press('PageUp')
  await expect(remote.getByRole('status')).toHaveText('CH 3: Season 3')
  await remote.getByRole('button', { name: '1', exact: true }).click()
  await remote.getByRole('button', { name: '5', exact: true }).click()
  await expect(remote.getByRole('status')).toHaveText('CH 15: Season 15')
})

test('the guide lists every season and tunes to the one picked', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'Guide' }).click()
  const guide = page.getByRole('dialog', { name: 'Program guide' })
  await expect(guide.getByRole('button', { name: /^CH \d+: Season \d+, \d+ episodes$/ })).toHaveCount(20)
  await guide.getByRole('button', { name: 'CH 14: Season 14, 8 episodes' }).click()
  await expect(guide).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Seasons remote' }).getByRole('status')).toHaveText('CH 14: Season 14')
  await expect(page.getByRole('button', { name: 'Lecture: S14 E8, Large Course' })).toBeAttached()
})

test('switching channel changes the desks: one per episode of the season', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  const sheets = (s: number) => page.getByRole('button', { name: new RegExp(`^Cheat sheet: S${s} E\\d+, Large Course`) })
  const decks = (s: number) => page.getByRole('button', { name: new RegExp(`^Flash cards: S${s} E\\d+, Large Course`) })
  await expect(sheets(1)).toHaveCount(9)
  await expect(decks(1)).toHaveCount(9)
  await page.getByRole('button', { name: 'Guide' }).click()
  await page.getByRole('dialog', { name: 'Program guide' }).getByRole('button', { name: 'CH 7: Season 7, 8 episodes' }).click()
  await expect(sheets(7)).toHaveCount(8)
  await expect(decks(7)).toHaveCount(8)
  await expect(sheets(1)).toHaveCount(0)
})

test('a click on a desk opens its cheat sheet', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'Cheat sheet: S1 E4, Large Course', exact: true }).click()
  await settled(page)
  await expect(map(page)).toHaveAttribute('data-focus', 'ai-engineering/large-course/desks/s1/s1-e4/sheet')
  await expect(crumbs(page)).toHaveText('Campus / AI Engineering / Large Course / Desks / S1 E4')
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

test('the whiteboard opens its placeholder panel', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'Whiteboard: your notes, bookmarks and reminders, Large Course', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Whiteboard' })
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('arrives with the classroom canvas')
  await expect(panel.getByRole('textbox')).toHaveCount(0)
  await panel.getByRole('button', { name: 'Close' }).click()
  await expect(panel).toHaveCount(0)
})

test('the TA room says it is coming soon', async ({ page }) => {
  await visit(page, 'Course: Large Course')
  await page.getByRole('button', { name: 'TA room, Large Course: coming soon' }).click()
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
