import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue } from '../iso/campusFixture'
import { routes } from '../routes'
import { stubMapLayout } from '../test-helpers'
import { NOTES_KEY } from '../notesStore'
import { campusTestBudget } from '../test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

// The Episode window loads its page on demand; the first load (KaTeX through the transform) can outlast
// a find under load, so it is loaded once here, before any test opens the window.
beforeAll(() => import('../episode/EpisodePage'), 60_000)

// The whole app on a memory router: the campus with its floating windows.
let router: ReturnType<typeof createMemoryRouter>
let posts: string[]
let reduce = true

function boot(path: string, width = 1280, api?: (url: string, init: RequestInit) => Response | undefined) {
  posts = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = String(input)
      if (init.method === 'POST') posts.push(url)
      const custom = api?.(url, init)
      if (custom) return custom
      if (url === '/api/catalogue') return new Response(JSON.stringify(campusCatalogue), { status: 200 })
      if (url === '/api/auth/providers') return new Response(JSON.stringify([{ id: 'email', enabled: true }]), { status: 200 })
      return new Response(JSON.stringify({ error: 'signed_out' }), { status: 401 })
    }),
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 760, width, height: 760, toJSON() {} } as DOMRect)
  router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={router} />)
}
const where = () => router.state.location.pathname
const dialog = (name: string | RegExp) => screen.findByRole('dialog', { name })
const posOf = (el: HTMLElement) => /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(el.style.transform)!.slice(1, 3).map(Number) as [number, number]

beforeEach(async () => {
  localStorage.clear()
  await Dexie.delete('lls-progress')
  reduce = true
  stubMapLayout()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? reduce : false, media: q, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const LARGE = 'ai-engineering/large-course'
const btn = (name: string) => screen.findByRole('button', { name })
const folders = (s: number) => screen.queryAllByRole('button', { name: new RegExp(`^(Cheat sheet|Flash cards): Ep \\d+, lesson [^,]+, Season ${s}, Large Course`) }).length

describe('the Course window', () => {
  it('lists the course title, every season with its episode count, and the selected season\'s episodes with their parts', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Course: Large Course')
    const seasons = within(w).getByRole('list', { name: 'Seasons' })
    expect(within(seasons).getAllByRole('button')).toHaveLength(20)
    expect(within(seasons).getByRole('button', { name: 'Season 1, 9 episodes' })).toHaveAttribute('aria-pressed', 'true')
    const eps = within(w).getByRole('list', { name: 'Episodes of Season 1' })
    expect(within(eps).getAllByRole('listitem').filter((li) => li.hasAttribute('data-episode'))).toHaveLength(9)
    expect(within(eps).getByText('Ep 4: S1 E4')).toBeInTheDocument()
    // The lesson sits on a quieter line of its own under the story title.
    expect(within(eps).getByText('Lesson: Maths of S1 E4')).toBeInTheDocument()
    expect(within(eps).getAllByText(/^Lesson: /)).toHaveLength(9)
    for (const m of ['Mark lecture finished', 'Mark handout seen', 'Mark deck done']) expect(within(eps).getAllByRole('button', { name: new RegExp(`^${m}, Ep \\d+$`) })).toHaveLength(9)
    for (const part of ['Lecture', 'Cheat sheet', 'Flash cards']) expect(within(eps).getAllByText(part)).toHaveLength(9)
  })

  it('links each episode\'s lecture, cheat sheet and flash cards to their pages', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Course: Large Course')
    const ep4 = within(w).getByRole('list', { name: 'Episodes of Season 1' }).querySelector<HTMLElement>('[data-episode="s1-e4"]')!
    expect(within(ep4).getByRole('link', { name: 'Lecture, Ep 4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/lecture`)
    expect(within(ep4).getByRole('link', { name: 'Cheat sheet, Ep 4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/handout`)
    expect(within(ep4).getByRole('link', { name: 'Flash cards, Ep 4' })).toHaveAttribute('href', `/course/${LARGE}/s1-e4/deck`)
  })

  it('picking Season 2 sets the shared season: the window shows its episodes and the classroom desks change', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Course: Large Course')
    await screen.findByRole('group', { name: 'Campus map' })
    expect(folders(1)).toBe(18)
    expect(folders(2)).toBe(0)
    await userEvent.setup().click(within(w).getByRole('button', { name: 'Season 2, 9 episodes' }))
    expect(within(w).getByRole('button', { name: 'Season 2, 9 episodes' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(w).getByRole('list', { name: 'Episodes of Season 2' })).toBeInTheDocument()
    expect([folders(1), folders(2)]).toEqual([0, 18])
  })

  it('keeps the picked season when the window is closed and opened again', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Course: Large Course')
    const user = userEvent.setup()
    await user.click(within(w).getByRole('button', { name: 'Season 3, 9 episodes' }))
    await user.click(within(w).getByRole('button', { name: 'Close Course: Large Course' }))
    await act(() => router.navigate(`/course/${LARGE}`))
    const again = await dialog('Course: Large Course')
    expect(within(again).getByRole('button', { name: 'Season 3, 9 episodes' })).toHaveAttribute('aria-pressed', 'true')
  })
})

const PULLED = '2026-11-05T23:30:00.000Z'
const localDate = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// A mark button is disabled until the device's progress belongs to the signed in account.
async function enabled(w: HTMLElement, name: string) {
  const b = await within(w).findByRole('button', { name })
  await vi.waitFor(() => expect(b).toBeEnabled())
  return b
}

describe('recording progress in the Course window', () => {
  const me = { id: 'u1', email: 'a@example.com', displayName: null, roles: ['learner'], identities: [] }

  it('signed out: marking works locally, shows the date, and survives closing and reopening the window', async () => {
    boot(`/course/${LARGE}`)
    const w = await dialog('Course: Large Course')
    const user = userEvent.setup()
    await user.click(within(w).getByRole('button', { name: 'Mark lecture finished, Ep 4' }))
    const ep4 = within(w).getByText('Ep 4: S1 E4').closest('li')!
    expect(await within(ep4).findByText(/^Finished \d{4}-\d{2}-\d{2}$/)).toBeInTheDocument()
    expect(within(ep4).queryByRole('button', { name: 'Mark lecture finished, Ep 4' })).toBeNull()
    expect(within(ep4).getByRole('button', { name: 'Mark handout seen, Ep 4' })).toBeInTheDocument()
    await user.click(within(w).getByRole('button', { name: 'Close Course: Large Course' }))
    await act(() => router.navigate(`/course/${LARGE}`))
    const again = await dialog('Course: Large Course')
    expect(await within(within(again).getByText('Ep 4: S1 E4').closest('li')!).findByText(/^Finished /)).toBeInTheDocument()
    expect(posts.filter((u) => u.startsWith('/api/sync'))).toEqual([])
  })

  it('signed in: the mark is pushed to the server with the CSRF header and the account is adopted', async () => {
    document.cookie = 'lls_csrf=tok; path=/'
    const sent: { url: string; csrf: string | null; body: any }[] = []
    boot(`/course/${LARGE}`, 1280, (url, init) => {
      if (url === '/api/me') return new Response(JSON.stringify(me), { status: 200 })
      if (url === '/api/sync/push' || url === '/api/sync/pull') {
        sent.push({ url, csrf: new Headers(init.headers).get('X-CSRF-Token'), body: JSON.parse(String(init.body)) })
        return new Response(JSON.stringify(url.endsWith('push') ? { userId: 'u1', applied: 1, skipped: 0, lastSeq: 1 } : { userId: 'u1', changes: [], lastSeq: 0, more: false }), { status: 200 })
      }
    })
    const w = await dialog('Course: Large Course')
    await userEvent.setup().click(await enabled(w, 'Mark deck done, Ep 2'))
    await vi.waitFor(() => expect(sent.some((c) => c.url === '/api/sync/push' && c.body.changes.length === 1)).toBe(true))
    const push = sent.find((c) => c.url === '/api/sync/push' && c.body.changes.length === 1)!
    expect(push.csrf).toBe('tok')
    expect(push.body.changes[0].key).toEqual({ courseSlug: 'large-course', episodeSlug: 's1-e2' })
    expect(push.body.changes[0].row.deckDoneAt).toMatch(/^\d{4}-/)
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  it('signed in: progress from another device shows up after the pull', async () => {
    boot(`/course/${LARGE}`, 1280, (url) => {
      if (url === '/api/me') return new Response(JSON.stringify(me), { status: 200 })
      if (url === '/api/sync/pull')
        return new Response(
          JSON.stringify({ changes: [{ seq: 1, entity: 'episode_progress', key: { courseSlug: 'large-course', episodeSlug: 's1-e5' }, op: 'upsert', row: { lectureDoneAt: PULLED, handoutSeenAt: null, deckDoneAt: null } }], userId: 'u1', lastSeq: 1, more: false }),
          { status: 200 },
        )
      if (url === '/api/sync/push') return new Response(JSON.stringify({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 1 }), { status: 200 })
    })
    const w = await dialog('Course: Large Course')
    const ep5 = within(w).getByText('Ep 5: S1 E5').closest('li')!
    expect(await within(ep5).findByText(`Finished ${localDate(PULLED)}`, {}, { timeout: 4000 })).toBeInTheDocument()
  })

  it('asks who is signed in again when the server says the cookie belongs to someone else', async () => {
    const other = { ...me, id: 'u2', email: 'b@example.com' }
    let meCalls = 0
    const expects: unknown[] = []
    boot(`/course/${LARGE}`, 1280, (url, init) => {
      if (url === '/api/me') return new Response(JSON.stringify(++meCalls === 1 ? me : other), { status: 200 })
      if (url === '/api/sync/push' || url === '/api/sync/pull') {
        const b = JSON.parse(String(init.body))
        expects.push(b.expectUser)
        if (b.expectUser !== 'u2') return new Response(JSON.stringify({ error: 'wrong_user' }), { status: 409 })
        return new Response(JSON.stringify(url.endsWith('push') ? { userId: 'u2', applied: 0, skipped: 0, lastSeq: 0 } : { userId: 'u2', changes: [], lastSeq: 0, more: false }), { status: 200 })
      }
    })
    await dialog('Course: Large Course')
    await vi.waitFor(() => expect(meCalls).toBeGreaterThanOrEqual(2), { timeout: 4000 })
    await vi.waitFor(() => expect(expects).toContain('u2'), { timeout: 4000 })
    expect(expects).not.toContain('u1') // the stale account is caught before any sync request
  })

  it('sign out waits for the sync in flight to end before the session is ended', async () => {
    document.cookie = 'lls_csrf=tok; path=/'
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    let gated = false
    const seen: string[] = []
    boot(`/course/${LARGE}`, 1280, (url) => {
      if (url === '/api/me') return new Response(JSON.stringify(me), { status: 200 })
      if (url === '/api/sync/push') return new Response(JSON.stringify({ userId: 'u1', applied: 0, skipped: 0, lastSeq: 0 }), { status: 200 })
      if (url === '/api/sync/pull') {
        const answer = () => new Response(JSON.stringify({ userId: 'u1', changes: [], lastSeq: 0, more: false }), { status: 200 })
        if (gated) return answer()
        gated = true
        return gate.then(answer) as never
      }
      if (url === '/api/auth/logout') {
        seen.push(url)
        return new Response(null, { status: 204 })
      }
    })
    await dialog('Course: Large Course')
    await vi.waitFor(() => expect(gated).toBe(true)) // the first sync is now waiting on the server
    await act(() => router.navigate('/registrar'))
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Sign out' }))
    await new Promise((r) => setTimeout(r, 150))
    expect(seen).toEqual([]) // held back by the sync in flight
    release()
    await vi.waitFor(() => expect(seen).toEqual(['/api/auth/logout']))
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })

  it('on an explicit sign out: one last push first, then the progress is cleared from the device', async () => {
    document.cookie = 'lls_csrf=tok; path=/'
    let signedIn = true
    const order: string[] = []
    boot(`/course/${LARGE}`, 1280, (url) => {
      if (url === '/api/me') return signedIn ? new Response(JSON.stringify(me), { status: 200 }) : undefined
      if (url === '/api/sync/push' || url === '/api/sync/pull') {
        order.push(url)
        return new Response(JSON.stringify(url.endsWith('push') ? { userId: 'u1', applied: 1, skipped: 0, lastSeq: 1 } : { userId: 'u1', changes: [], lastSeq: 0, more: false }), { status: 200 })
      }
      if (url === '/api/auth/logout') {
        order.push(url)
        signedIn = false
        return new Response(null, { status: 204 })
      }
    })
    const user = userEvent.setup()
    const w = await dialog('Course: Large Course')
    await user.click(await enabled(w, 'Mark lecture finished, Ep 3'))
    expect(await within(w).findByText(/^Finished /)).toBeInTheDocument()
    await act(() => router.navigate('/registrar'))
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    await vi.waitFor(() => expect(order).toContain('/api/auth/logout'))
    expect(order.lastIndexOf('/api/sync/push')).toBeLessThan(order.indexOf('/api/auth/logout'))
    await act(() => router.navigate(`/course/${LARGE}`))
    const again = await dialog('Course: Large Course')
    expect(await within(again).findByRole('button', { name: 'Mark lecture finished, Ep 3' })).toBeEnabled()
    expect(within(again).queryByText(/^Finished /)).toBeNull()
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })
})

describe('opening windows from the classroom', () => {
  it('a course building opens the Course window, and the address follows', async () => {
    boot('/')
    const user = userEvent.setup()
    await user.click(await btn('Course: Large Course'))
    expect(await dialog('Course: Large Course')).toBeInTheDocument()
    expect(where()).toBe(`/course/${LARGE}`)
  })

  it.each([
    ['Flash cards: Ep 4, lesson Maths of S1 E4, Season 1, Large Course', `/course/${LARGE}/s1-e4/deck`],
    ['Cheat sheet: Ep 6, lesson Maths of S1 E6, Season 1, Large Course', `/course/${LARGE}/s1-e6/handout`],
  ])('the desk folder %s opens its part in the Episode window', async (folder, page) => {
    boot('/')
    const user = userEvent.setup()
    await user.click(await btn('Course: Large Course'))
    await user.click(await btn(folder))
    await vi.waitFor(() => expect(where()).toBe(page))
    // The test server serves no episode, so the window says it could not load it.
    const w = await dialog(new RegExp(`^${folder.split(':')[0]}: `))
    expect(await within(w).findByRole('alert')).toHaveTextContent('Could not load this episode')
  })

  it('the whiteboard opens Notes; the TA cubicle opens Notes with the TA panel focused', async () => {
    boot('/')
    const user = userEvent.setup()
    await user.click(await btn('Course: Large Course'))
    await user.click(await btn('Whiteboard: your notes, bookmarks and reminders, Large Course'))
    const notes = await dialog('Notes with the TA')
    expect(within(notes).getByRole('combobox', { name: 'Course' })).toHaveValue(LARGE)
    expect(notes.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).not.toBe(within(notes).getByRole('region', { name: 'TA chat' }))
    await user.click(await btn('TA: opening soon, Large Course'))
    expect(within(notes).getByRole('region', { name: 'TA chat' })).toHaveFocus()
  })
})

describe('the Notes window', () => {
  it('keeps notes, bookmarks and reminders for the course on this device, and says so', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    expect(within(w).getByText(/kept on this device for now/i)).toBeInTheDocument()
    const user = userEvent.setup()
    await user.type(await within(w).findByLabelText('New note'), 'Base case first')
    await user.click(within(within(w).getByRole('region', { name: 'Notes' })).getByRole('button', { name: 'Add' }))
    await user.type(within(w).getByLabelText('Bookmark title'), 'Proofs')
    await user.type(within(w).getByLabelText('Bookmark address'), 'https://example.com/p')
    await user.click(within(within(w).getByRole('region', { name: 'Bookmarks' })).getByRole('button', { name: 'Add' }))
    await user.type(within(w).getByLabelText('New reminder'), 'Revise Ep 2')
    await user.click(within(within(w).getByRole('region', { name: 'Reminders' })).getByRole('button', { name: 'Add' }))
    expect(within(w).getByText('Base case first')).toBeInTheDocument()
    expect(within(w).getByRole('link', { name: 'Proofs' })).toHaveAttribute('href', 'https://example.com/p')
    expect(within(w).getByText('Revise Ep 2')).toBeInTheDocument()
    const saved = JSON.parse(localStorage.getItem(NOTES_KEY)!)
    const course = Object.keys(saved.courses)[0]!
    expect(saved.courses[course].notes[0].text).toBe('Base case first')
    expect(saved.courses[course].bookmarks).toHaveLength(1)
    expect(saved.courses[course].reminders).toHaveLength(1)
    await user.click(within(w).getByRole('button', { name: 'Remove note: Base case first' }))
    expect(within(w).queryByText('Base case first')).toBeNull()
  })

  it('shows the TA panel as a clear coming soon placeholder with nothing to send to', async () => {
    boot('/notes')
    const w = await dialog('Notes with the TA')
    const ta = within(w).getByRole('region', { name: 'TA chat' })
    expect(within(ta).getByText('TA: coming soon')).toBeInTheDocument()
    expect(within(ta).getByLabelText('Ask the TA')).toBeDisabled()
    expect(within(ta).getByRole('button', { name: 'Send' })).toBeDisabled()
  })
})
