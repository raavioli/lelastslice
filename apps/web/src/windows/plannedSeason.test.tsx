// The season the Roadmap window shows as picked is the season the teacher's desk shows, whatever index the
// season store holds (docs/specs/classroom.md, "A planned course"): an index that is not published shows the
// last published season. The whole app runs here on a season store this file can reach.
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TWO_OPEN, twoOpenCatalogue } from '../iso/plannedFixture'
import { routes } from '../routes'
import type { SeasonStore } from '../seasonStore'
import { stubMapLayout } from '../test-helpers'

// The app makes its own season store (LiveCampus in CampusPage.tsx) and provides it; that is the store the Roadmap
// window and the campus read. The mock below replaces createSeasonStore only for other modules that import it, so
// the stores LiveCampus makes are kept here for a test to set and watch: two of them, since tests render in
// StrictMode and it runs the making twice, keeping one. The spare stores useSeasonStore makes inside seasonStore.ts
// call the original and are not kept; none is used once a store is provided. A test sets every kept store, checks
// through held() that they hold what it set, and checks through the page that the app reads it.
const made = vi.hoisted(() => ({ stores: [] as SeasonStore[] }))
vi.mock(import('../seasonStore'), async (importOriginal) => {
  const mod = await importOriginal()
  return {
    ...mod,
    createSeasonStore: () => {
      const store = mod.createSeasonStore()
      made.stores.push(store)
      return store
    },
  }
})

let reduce = true
beforeEach(() => {
  localStorage.clear()
  made.stores.length = 0
  reduce = true
  stubMapLayout()
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? reduce : false, media: q, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === '/api/catalogue') return new Response(JSON.stringify(twoOpenCatalogue), { status: 200 })
      if (url === '/api/auth/providers') return new Response(JSON.stringify([{ id: 'email', enabled: true }]), { status: 200 })
      return new Response(JSON.stringify({ error: 'signed_out' }), { status: 401 })
    }),
  )
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// The app with the Roadmap window of the two open course up, and the season store it runs on.
async function open() {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/course/${TWO_OPEN}`] })} />)
  const w = await screen.findByRole('dialog', { name: 'Roadmap: Two Open Course' })
  await screen.findByRole('group', { name: 'Campus map' })
  const picks = () => within(within(w).getByRole('list', { name: 'Seasons' })).getAllByRole('button')
  const pressed = () => picks().filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent)
  // The campus items are <g role="button" aria-label>; reading the attribute is the same lookup without the cost of computing every name.
  const deskTests = () => [...document.querySelectorAll('[role="button"][aria-label]')].map((b) => b.getAttribute('aria-label')!).filter((n) => /^Season test: .*Two Open Course$/.test(n))
  const hold = (season: number) => act(() => made.stores.forEach((s) => s.set(TWO_OPEN, season)))
  const held = () => [...new Set(made.stores.map((s) => s.get(TWO_OPEN)))]
  return { hold, held, picks, pressed, deskTests }
}

describe('the season picked in the Roadmap window, when the store holds a season that is not published', () => {
  for (const [what, index] of [['a later, planned season', 2], ['a stale index past the last season', 7]] as const) {
    it(`presses exactly one season, the last published one, which is the season the desk shows (${what})`, async () => {
      const { hold, held, picks, pressed, deskTests } = await open()
      expect(pressed()).toEqual(['Open Room, 2 episodes'])
      hold(index)
      expect(held()).toEqual([index])
      expect(picks().map((b) => b.textContent)).toEqual(['Open Room, 2 episodes', 'Next Room, 1 episode'])
      expect(pressed()).toEqual(['Next Room, 1 episode'])
      expect(deskTests()).toEqual(['Season test: Next Room, Two Open Course'])
    })
  }

  it('leaves the classroom alone when the pressed season is clicked: the season shown does not change, so nothing flickers', async () => {
    const { hold, picks, pressed, deskTests } = await open()
    hold(2)
    const changes = vi.fn()
    made.stores.forEach((s) => s.subscribe(changes))
    reduce = false
    const map = screen.getByRole('group', { name: 'Campus map' })
    const user = userEvent.setup()
    await user.click(picks()[1]!)
    expect(pressed()).toEqual(['Next Room, 1 episode'])
    expect(deskTests()).toEqual(['Season test: Next Room, Two Open Course'])
    expect(changes).not.toHaveBeenCalled()
    expect(map.getAttribute('data-switch')).toBeNull()
    // A click on the other season is a change, and it does reach the classroom (the control for the lines above).
    await user.click(picks()[0]!)
    expect(pressed()).toEqual(['Open Room, 2 episodes'])
    expect(deskTests()).toEqual(['Season test: Open Room, Two Open Course'])
    expect(changes).toHaveBeenCalledTimes(1)
    expect(map.getAttribute('data-switch')).toBe(TWO_OPEN)
  })
})
