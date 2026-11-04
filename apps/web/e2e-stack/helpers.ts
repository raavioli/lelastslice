import { expect, type Page } from '@playwright/test'

// Shared by the full stack specs: a fresh address per call, the Mailpit
// lookup, and the magic link sign in through the real page.
const MAIL = process.env.STACK_MAIL ?? 'http://localhost:8025'

let n = 0
export const unique = () => `stack-${Date.now().toString(36)}-${process.pid}-${n++}@example.com`

type Summary = { ID: string; To: { Address: string }[] }

/** Wait for the email to `to` in Mailpit and return its text body. */
export async function mailFor(to: string): Promise<string> {
  let id: string | undefined
  await expect
    .poll(
      async () => {
        const res = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)
        const body = (await res.json()) as { messages: Summary[] }
        id = body.messages[0]?.ID
        return id
      },
      { timeout: 15_000 },
    )
    .toBeTruthy()
  const msg = (await (await fetch(`${MAIL}/api/v1/message/${id}`)).json()) as { Text: string }
  return msg.Text
}

/** The sign in link in the email, as written (unparsed). */
export function linkIn(text: string): string {
  const m = text.match(/https?:\/\/\S*\/registrar\/confirm\S*/)
  if (!m) throw new Error(`no confirm link in email:\n${text}`)
  return m[0]
}

export async function requestLink(page: Page, email: string): Promise<string> {
  await page.goto('/')
  await page.getByRole('button', { name: "Registrar's Office", exact: true }).click()
  await expect(page).toHaveURL(/\/registrar$/)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Email me a sign in link' }).click()
  await expect(page.getByRole('dialog', { name: 'Registration' }).getByRole('status')).toContainText('Check your email')
  return linkIn(await mailFor(email))
}

export async function signIn(page: Page, email: string) {
  const link = await requestLink(page, email)
  await page.goto(link)
  await page.getByRole('button', { name: 'Confirm sign in' }).click()
  await expect(page.getByRole('region', { name: 'Your account' })).toContainText(email)
}
