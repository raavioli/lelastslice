import type { BrowserContext, Page } from '@playwright/test'
import { expect, stubApi, test, watchErrors, win } from './fixtures'

const NOTES = 'Notes with the TA'

async function addNote(page: Page, text: string) {
  const w = win(page, NOTES)
  await w.getByLabel('New note').fill(text)
  await w.getByRole('region', { name: 'Notes', exact: true }).getByRole('button', { name: 'Add' }).click()
  await expect(w.getByText(text, { exact: true })).toBeVisible()
}

// Two tabs of one browser profile: one context shares localStorage, as two tabs do.
async function twoTabs(context: BrowserContext, a: Page, bErrors: string[], deaf = false) {
  const b = await context.newPage()
  await stubApi(b)
  watchErrors(b, bErrors) // the errors fixture watches page A only
  // A deaf tab never hears of another tab's save: the page's storage listeners are dropped before the app starts. This is
  // the race made certain, as when the other tab's storage event is still on its way.
  if (deaf) await b.addInitScript(() => {
    const add = window.addEventListener.bind(window)
    window.addEventListener = ((type: string, ...rest: unknown[]) => (type === 'storage' ? undefined : (add as (...a: unknown[]) => void)(type, ...rest))) as typeof window.addEventListener
  })
  await a.goto('/notes')
  await b.goto('/notes')
  await expect(win(a, NOTES)).toBeVisible()
  await expect(win(b, NOTES)).toBeVisible()
  return b
}

test.describe('notes in two tabs', () => {
  test('a note added in each tab, the second before its storage event came, is in both after a reload', async ({ page: a, context, errors }) => {
    void errors
    const bErrors: string[] = []
    const b = await twoTabs(context, a, bErrors, true)
    await addNote(a, 'from tab A')
    await addNote(b, 'from tab B')
    for (const p of [a, b]) {
      await p.reload()
      await expect(win(p, NOTES).getByText('from tab A', { exact: true })).toBeVisible()
      await expect(win(p, NOTES).getByText('from tab B', { exact: true })).toBeVisible()
    }
    expect(bErrors, 'console and page errors in tab B').toEqual([])
  })

  // This waiting variant is a regression guard only: it passes whether or not the second tab merges, because it
  // waits for the storage event; the deaf variant above is the one that fails without the merge.
  test('a note added in each tab, the second after it saw the first, is in both after a reload', async ({ page: a, context, errors }) => {
    void errors
    const bErrors: string[] = []
    const b = await twoTabs(context, a, bErrors)
    await addNote(a, 'from tab A')
    await expect(win(b, NOTES).getByText('from tab A', { exact: true })).toBeVisible() // the storage event came
    await addNote(b, 'from tab B')
    for (const p of [a, b]) {
      await p.reload()
      await expect(win(p, NOTES).getByText('from tab A', { exact: true })).toBeVisible()
      await expect(win(p, NOTES).getByText('from tab B', { exact: true })).toBeVisible()
    }
    expect(bErrors, 'console and page errors in tab B').toEqual([])
  })
})

test.describe('storage the browser will not give out', () => {
  test('the campus renders with no page errors when reading localStorage throws, and a note lasts the visit', async ({ page, errors }) => {
    void errors
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('The operation is insecure.', 'SecurityError')
        },
      })
    })
    await page.goto('/notes')
    await expect(win(page, NOTES)).toBeVisible()
    // The override really is in force: reading it throws.
    expect(await page.evaluate(() => { try { void window.localStorage; return 'readable' } catch (e) { return (e as Error).name } })).toBe('SecurityError')
    await addNote(page, 'kept for the visit')
  })
})
