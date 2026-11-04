import { execFileSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'

const MAIL = 'http://localhost:8025'
const SERVER = 'lelastslice-server-1'
const DB = 'lelastslice-db-1'

// A fresh address per call, so no test depends on another or on an earlier run.
let n = 0
const unique = () => `stack-${Date.now().toString(36)}-${process.pid}-${n++}@example.com`

type Summary = { ID: string; To: { Address: string }[] }

/** Wait for the email to `to` in Mailpit and return its text body. */
async function mailFor(to: string): Promise<string> {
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
function linkIn(text: string): string {
  const m = text.match(/https?:\/\/\S*\/registrar\/confirm\S*/)
  if (!m) throw new Error(`no confirm link in email:\n${text}`)
  return m[0]
}

async function requestLink(page: Page, email: string): Promise<string> {
  await page.goto('/')
  await page.getByRole('button', { name: "Registrar's Office", exact: true }).click()
  await expect(page).toHaveURL(/\/registrar$/)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Email me a sign in link' }).click()
  await expect(page.getByRole('dialog', { name: 'Registration' }).getByRole('status')).toContainText('Check your email')
  return linkIn(await mailFor(email))
}

async function signIn(page: Page, email: string) {
  const link = await requestLink(page, email)
  await page.goto(link)
  await page.getByRole('button', { name: 'Confirm sign in' }).click()
  await expect(page.getByRole('region', { name: 'Your account' })).toContainText(email)
}

test('magic link: request, confirm only on click, stay signed in, sign out', async ({ page }) => {
  const email = unique()
  const link = await requestLink(page, email)
  expect(link).toMatch(/^http:\/\/localhost:8081\/registrar\/confirm#token=[^&\s]+$/)
  expect(link).not.toContain('?token=')

  const posts: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST') posts.push(r.url())
  })
  await page.goto(link)
  const confirm = page.getByRole('button', { name: 'Confirm sign in' })
  await expect(confirm).toBeVisible()
  await page.waitForTimeout(500)
  expect(posts, 'no POST before the click').toEqual([])

  await confirm.click()
  const card = page.getByRole('region', { name: 'Your account' })
  await expect(card).toContainText(email)
  expect(posts.some((u) => u.endsWith('/api/auth/magic-link/verify'))).toBe(true)

  await page.reload()
  await expect(card).toContainText(email)

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in or create an account' })).toBeVisible()
  await expect(card).toHaveCount(0)
})

test('reuse: the same link a second time is expired or used', async ({ page, context }) => {
  const email = unique()
  const link = await requestLink(page, email)
  await page.goto(link)
  await page.getByRole('button', { name: 'Confirm sign in' }).click()
  await expect(page.getByRole('region', { name: 'Your account' })).toContainText(email)

  await context.clearCookies()
  await page.goto(link)
  await page.getByRole('button', { name: 'Confirm sign in' }).click()
  await expect(page.getByRole('dialog', { name: 'Registration' }).getByRole('alert')).toContainText('expired or was already used')
})

test('passkey: add one with a virtual authenticator, sign out, sign in with it', async ({ page, context }) => {
  const email = unique()
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  })

  await signIn(page, email)
  await page.getByRole('button', { name: 'Add a passkey' }).click()
  await expect(page.getByText('Passkey added.')).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in or create an account' })).toBeVisible()

  await page.getByRole('button', { name: 'Use a passkey' }).click()
  await expect(page.getByRole('region', { name: 'Your account' })).toContainText(email)
  expect((await (await page.request.get('/api/me')).json()).email).toBe(email)
})

test('CSRF: a POST from the page without X-CSRF-Token is refused with 403', async ({ page }) => {
  await page.goto('/')
  const status = await page.evaluate(async () => {
    const res = await fetch('/api/auth/magic-link', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'csrf@example.com' }),
    })
    return res.status
  })
  expect(status).toBe(403)
})

// The first admin can be made once per database, so this test removes its own
// grant afterwards (podman exec psql on the stack's own db container) and the
// stack stays free for the real first admin.
test('admin: the CLI makes the first admin, /api/me shows it, a second run refuses', async ({ page }) => {
  const email = unique()
  const create = (addr: string) => execFileSync('podman', ['exec', SERVER, 'lelastslice-server', 'admin', 'create', '--email', addr], { encoding: 'utf8', stdio: 'pipe' })
  const sql = (q: string) => execFileSync('podman', ['exec', DB, 'psql', '-U', 'lelastslice', '-tA', '-c', q], { encoding: 'utf8' }).trim()
  const admins = sql("select count(*) from user_role where granted_by is null or (role='admin' and revoked_at is null)")
  test.skip(admins !== '0', 'the stack already has an admin (the one time grant is spent); nothing to create')

  try {
    create(email)
    await signIn(page, email)
    const me = (await (await page.request.get('/api/me')).json()) as { email: string; roles: string[] }
    expect(me.email).toBe(email)
    expect(me.roles).toContain('admin')
    await expect(page.getByRole('region', { name: 'Your account' })).toContainText('admin')

    let refused = ''
    try {
      create(unique())
    } catch (e) {
      refused = String((e as { stderr?: string }).stderr ?? e)
    }
    expect(refused).toContain('an admin already exists')
  } finally {
    sql(`delete from user_role where user_id in (select id from app_user where email='${email}')`)
  }
})
