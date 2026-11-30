import { expect, test, type Browser, type Page } from '@playwright/test'
import { signIn, unique } from './helpers'

// Synced desk notes against the real stack (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md): a note written in the web client reaches the
// server and comes back on a second device; sign out wipes the device copy and signing in again restores it.
// Each "device" is its own browser context.

const NOTES = 'Notes with the TA'

async function device(browser: Browser) {
  const context = await browser.newContext()
  return { context, page: await context.newPage() }
}

const win = (page: Page) => page.getByRole('dialog', { name: NOTES })
const pushed = (page: Page) => page.waitForResponse((r) => r.url().endsWith('/api/sync/push') && r.request().method() === 'POST' && r.status() === 200)

test('a note written on one device appears on a second device, is wiped at sign out and comes back at sign in', async ({ browser }) => {
  const email = unique()
  const text = `stack note ${Date.now()}`
  const one = await device(browser)
  await signIn(one.page, email)
  await one.page.goto('/notes')
  const done = pushed(one.page)
  await win(one.page).getByLabel('New note').fill(text)
  await win(one.page).getByRole('region', { name: 'Notes', exact: true }).getByRole('button', { name: 'Add' }).click()
  await expect(win(one.page).getByText(text, { exact: true })).toBeVisible()
  await done

  const two = await device(browser)
  await signIn(two.page, email)
  await two.page.goto('/notes')
  await expect(win(two.page).getByText(text, { exact: true })).toBeVisible()

  // Sign out on device one: the device copy goes; signing in again brings the note back from the server.
  await one.page.goto('/registrar')
  await one.page.getByRole('button', { name: 'Sign out' }).click()
  await expect(one.page.getByRole('button', { name: 'Email me a sign in link' })).toBeVisible()
  await one.page.goto('/notes')
  await expect(win(one.page).getByText(text, { exact: true })).toHaveCount(0)
  await signIn(one.page, email)
  await one.page.goto('/notes')
  await expect(win(one.page).getByText(text, { exact: true })).toBeVisible()

  await one.context.close()
  await two.context.close()
})
