import { expect, test, type Page } from '@playwright/test'
import { device, signIn, unique } from './helpers'

// Synced progress against the real stack: the web app, the server and the
// database. Each "device" is its own browser context, so it has its own
// cookies and its own IndexedDB.

type Catalogue = { schools: { slug: string; courses: { slug: string; title: string; seasons: { episodes: { slug: string }[] }[] }[] }[] }

/** A course with at least two episodes in its first season. */
async function pickCourse(page: Page) {
  const cat = (await (await page.request.get('/api/catalogue')).json()) as Catalogue
  for (const s of cat.schools) for (const c of s.courses) if ((c.seasons[0]?.episodes.length ?? 0) >= 2) return { path: `/course/${s.slug}/${c.slug}`, title: c.title }
  throw new Error('no course with two episodes in the catalogue')
}

const win = (page: Page) => page.getByRole('dialog', { name: 'Roadmap' })
const pushed = (page: Page) => page.waitForResponse((r) => r.url().endsWith('/api/sync/push') && r.request().method() === 'POST' && r.status() === 200)

test('progress made on one device appears on a second device after signing in as the same user', async ({ browser }) => {
  const email = unique()
  const one = await device(browser)
  const course = await pickCourse(one.page)

  await signIn(one.page, email)
  await one.page.goto(course.path)
  const w1 = win(one.page)
  const done = pushed(one.page)
  await w1.getByRole('button', { name: 'Mark lecture finished, 1.1' }).click()
  await expect(w1.getByText(/^Finished \d{4}-\d{2}-\d{2}$/)).toHaveCount(1)
  await done

  const two = await device(browser)
  await signIn(two.page, email)
  await two.page.goto(course.path)
  const w2 = win(two.page)
  await expect(w2.getByText(/^Finished \d{4}-\d{2}-\d{2}$/)).toHaveCount(1)
  await expect(w2.getByRole('button', { name: 'Mark lecture finished, 1.1' })).toHaveCount(0)
  await expect(w2.getByRole('button', { name: 'Mark lecture finished, 1.2' })).toBeVisible()

  await one.context.close()
  await two.context.close()
})

test('while signed out there is no Mark tick and nothing is saved; after signing in a mark is saved and synced', async ({ browser }) => {
  const email = unique()
  const device1 = await device(browser)
  const course = await pickCourse(device1.page)

  // Signed out: the Course window draws no Mark tick (LLS-163), nothing is shown as done, and no sync endpoint is called.
  const syncCalls: string[] = []
  device1.page.on('request', (r) => {
    if (r.url().includes('/api/sync/')) syncCalls.push(r.url())
  })
  await device1.page.goto(course.path)
  const w = win(device1.page)
  await expect(w.getByRole('button', { name: /^Bookmark / }).first(), 'the window has drawn its parts').toBeVisible()
  await expect(w.getByRole('button', { name: /^Mark / }), 'no Mark tick while signed out').toHaveCount(0)
  await expect(w.getByText(/^Done \d{4}-\d{2}-\d{2}$/)).toHaveCount(0)
  await device1.page.reload()
  await expect(win(device1.page).getByText(/^Done /)).toHaveCount(0)
  expect(syncCalls).toEqual([])

  // Signed in on the same browser: the mark is saved, pushed, and shows on the account's other device.
  await signIn(device1.page, email)
  await device1.page.goto(course.path)
  const signedIn = win(device1.page)
  await expect(signedIn.getByText(/^Done /)).toHaveCount(0) // nothing was kept for this account
  const done = pushed(device1.page)
  await signedIn.getByRole('button', { name: 'Mark flash cards done, 1.2' }).click()
  await expect(signedIn.getByText(/^Done \d{4}-\d{2}-\d{2}$/)).toHaveCount(1)
  await done

  const device2 = await device(browser)
  await signIn(device2.page, email)
  await device2.page.goto(course.path)
  await expect(win(device2.page).getByText(/^Done \d{4}-\d{2}-\d{2}$/)).toHaveCount(1)

  await device1.context.close()
  await device2.context.close()
})

test('two learners share one browser: each syncs under their own device, sign out clears, nothing leaks', async ({ browser }) => {
  const [emailA, emailB] = [unique(), unique()]
  const one = await device(browser)
  const course = await pickCourse(one.page)
  const w = () => win(one.page)
  const signOut = async () => {
    await one.page.goto('/registrar')
    await one.page.getByRole('button', { name: 'Sign out' }).click()
    await expect(one.page.getByRole('heading', { name: 'Sign in or create an account' })).toBeVisible()
  }

  await signIn(one.page, emailA)
  await one.page.goto(course.path)
  const doneA = pushed(one.page)
  await w().getByRole('button', { name: 'Mark lecture finished, 1.1' }).click()
  await doneA

  // A signs out: the device is cleared, so the next person sees none of it.
  await signOut()
  await one.page.goto(course.path)
  await expect(w().getByRole('button', { name: /^Bookmark / }).first(), 'the window has drawn its parts').toBeVisible()
  await expect(w().getByRole('button', { name: /^Mark / }), 'no Mark tick once signed out').toHaveCount(0)
  await expect(w().getByText(/^Finished /)).toHaveCount(0)

  // B, on the same browser, can sync: the push is accepted (200) and the progress round trips.
  await signIn(one.page, emailB)
  await one.page.goto(course.path)
  await expect(w().getByText(/^Finished /)).toHaveCount(0)
  const doneB = pushed(one.page) // waitForResponse only resolves on a 200
  await w().getByRole('button', { name: 'Mark flash cards done, 1.2' }).click()
  await doneB
  const other = await device(browser)
  await signIn(other.page, emailB)
  await other.page.goto(course.path)
  await expect(win(other.page).getByText(/^Done \d{4}-\d{2}-\d{2}$/)).toHaveCount(1)
  await expect(win(other.page).getByText(/^Finished /)).toHaveCount(0)

  // Back to A: A's own progress returns from the server, B's does not appear.
  await signOut()
  await signIn(one.page, emailA)
  await one.page.goto(course.path)
  await expect(w().getByText(/^Finished \d{4}-\d{2}-\d{2}$/)).toHaveCount(1)
  await expect(w().getByText(/^Done /)).toHaveCount(0)
  await one.context.close()
  await other.context.close()
})
