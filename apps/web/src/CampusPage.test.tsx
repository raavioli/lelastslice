import { act, fireEvent, render as rtlRender, renderHook, screen, waitFor, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DemoCampus, LiveCampus, usePlan } from './CampusPage'
import { campusCatalogue } from './iso/campusFixture'
import * as notesStore from './notesStore'
import { addBookmark, createNotesStore, NOTES_KEY } from './notesStore'
import { WELCOME_KEY } from './product/welcome'
import { stubMapLayout } from './test-helpers'
import { MAX_FLIGHT_MS } from './iso/IsoCampus'
import { campusTestBudget } from './test-campus-budget'

// deskFolders runs once for each notes snapshot the page draws, so its call count shows the page drew again.
vi.mock('./notesStore', async (orig) => {
  const real = await orig<typeof import('./notesStore')>()
  return { ...real, deskFolders: vi.fn(real.deskFolders) }
})

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

// The campus pages navigate (the Registrar's Office opens a route), so they need a router.
const render = (ui: ReactElement) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>)

const okFetch = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }))
const map = () => screen.findByRole('group', { name: 'Campus map' })

beforeEach(stubMapLayout)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('LiveCampus', () => {
  it('shows loading text while fetching', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<LiveCampus />)
    expect(screen.getByText(/loading/i)).toBeInTheDocument()
  })

  it('says what to do when the catalogue cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })))
    render(<LiveCampus />)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^Could not load the campus: Catalogue request failed with status 503\. Check your connection, then reload the page\.$/,
    )
  })

  it('draws the isometric campus from GET /api/catalogue', async () => {
    const f = okFetch(campusCatalogue)
    vi.stubGlobal('fetch', f)
    render(<LiveCampus />)
    await map()
    expect(f).toHaveBeenCalledWith('/api/catalogue', { signal: expect.any(AbortSignal) })
    expect(screen.getByRole('button', { name: 'School: Mathematics', exact: true } as never)).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull() // at the whole campus the trail is one word, so it is not drawn
  })

  it('draws no school that the catalogue marks hidden, and every other school still', async () => {
    const hidden = { ...campusCatalogue.schools[2]!, hidden: true }
    vi.stubGlobal('fetch', okFetch({ schools: campusCatalogue.schools.map((s, i) => (i === 2 ? hidden : s)) }))
    render(<LiveCampus />)
    await map()
    expect(screen.queryByRole('button', { name: `School: ${hidden.title}` })).toBeNull() // rule: hidden-school-not-drawn
    expect(screen.getByRole('button', { name: `School: ${campusCatalogue.schools[0]!.title}` })).toBeInTheDocument()
  })

  it('does not rebuild the campus world when the page draws again: the drawn catalogue keeps its identity', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
    vi.stubGlobal('fetch', okFetch({ schools: campusCatalogue.schools.map((s, i) => (i === 2 ? { ...s, hidden: true } : s)) }))
    render(<LiveCampus />)
    await map()
    const builds = () => window.__iso!.buildMs.length
    const before = builds()
    const draws = () => vi.mocked(notesStore.deskFolders).mock.calls.length
    const drawsBefore = draws()
    // A bookmark written in another tab reaches the page as a storage event, so the page draws again.
    const store = createNotesStore(localStorage)
    store.update((d) => addBookmark(d, 'ai-engineering/large-course', 'A bookmark', 'https://example.com/x'))
    await act(async () => void window.dispatchEvent(new StorageEvent('storage', { key: NOTES_KEY })))
    expect(draws()).toBeGreaterThan(drawsBefore) // the page did draw again, so the next line is not vacuous
    expect(builds()).toBe(before) // rule: drawn-catalogue-is-memoised
  })

  it('draws every planned school with no drawn school as a site, and the open school\'s courses still to come as slabs', async () => {
    vi.stubGlobal('fetch', okFetch(campusCatalogue))
    render(<LiveCampus />)
    await map()
    const names = [...document.querySelectorAll('[role="button"][aria-label]')].map((b) => b.getAttribute('aria-label')!)
    expect(names.filter((n) => n.startsWith('Planned school:'))).toHaveLength(7)
    expect(names).toContain('Mathematics: 9 more courses planned')
  })

  it('says there are no schools yet when every school is hidden', async () => {
    vi.stubGlobal('fetch', okFetch({ schools: campusCatalogue.schools.map((s) => ({ ...s, hidden: true })) }))
    render(<LiveCampus />)
    await waitFor(() => expect(screen.getByText('No schools yet. Check back soon.')).toBeInTheDocument())
  })

  it('shows an alert when the fetch fails or is not 200', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const { unmount } = render(<LiveCampus />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    unmount()

    vi.stubGlobal('fetch', vi.fn(async () => new Response('boom', { status: 500 })))
    render(<LiveCampus />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('shows an empty state when there are no schools', async () => {
    vi.stubGlobal('fetch', okFetch({ schools: [] }))
    render(<LiveCampus />)
    await waitFor(() => expect(screen.getByText(/no schools yet/i)).toBeInTheDocument())
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('LiveCampus, a flight to a page', () => {
  const REG = "Registrar's Office"
  // The Registrar window these tests open is saved with the layout; the tests after them must not restore it.
  afterEach(() => localStorage.clear())
  const start = async (at: string | string[]) => {
    // The Registrar window, once a flight opens it, asks the sign in API things this test does not care about.
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/catalogue' ? new Response(JSON.stringify(campusCatalogue), { status: 200 }) : new Response('{}', { status: 404 }))))
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }))
    const router = createMemoryRouter([{ path: '*', Component: LiveCampus }], { initialEntries: [at].flat(), initialIndex: [at].flat().length - 1 })
    rtlRender(<RouterProvider router={router} />)
    await map()
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    return { router, user: userEvent.setup() }
  }
  const fly = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
  const land = () => fly(MAX_FLIGHT_MS + 17)
  const pick = (name: string) => screen.getByRole('button', { name })

  it('stops without landing on the page when the learner presses Back mid flight', async () => {
    const { router, user } = await start(['/', '/notes'])
    try {
      await user.click(pick(REG))
      fly(100)
      // The router moves at once; React renders the move only when this act ends. The flight must not wait for that render.
      await act(async () => {
        await router.navigate(-1)
        vi.advanceTimersByTime(MAX_FLIGHT_MS + 17)
      })
      expect(router.state.location.pathname).toBe('/')
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('stops without landing on the page when the learner presses Forward mid flight', async () => {
    const { router, user } = await start(['/', '/notes', '/'])
    try {
      await act(async () => {
        await router.navigate(-1)
      })
      expect(router.state.location.pathname).toBe('/notes')
      await user.click(pick(REG))
      fly(100)
      await act(async () => {
        await router.navigate(1)
        vi.advanceTimersByTime(MAX_FLIGHT_MS + 17)
      })
      expect(router.state.location.pathname).toBe('/')
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('lands on the page when a link pushes another address mid flight', async () => {
    const { router, user } = await start('/notes')
    try {
      await user.click(pick(REG))
      fly(100)
      await act(async () => {
        await router.navigate('/')
        vi.advanceTimersByTime(MAX_FLIGHT_MS + 17)
      })
      await waitFor(() => expect(router.state.location.pathname).toBe('/registrar'))
    } finally {
      vi.useRealTimers()
    }
  })

  it('lands on the page when Escape closes the Notes window mid flight', async () => {
    const { router, user } = await start('/notes')
    try {
      await user.click(pick(REG))
      fly(100)
      await user.keyboard('{Escape}')
      await waitFor(() => expect(router.state.location.pathname).toBe('/'))
      land()
      await waitFor(() => expect(router.state.location.pathname).toBe('/registrar'))
    } finally {
      vi.useRealTimers()
    }
  })

  it('goes to the page when the learner stays put', async () => {
    const { router, user } = await start('/notes')
    try {
      await user.click(pick(REG))
      land()
      expect(router.state.location.pathname).toBe('/registrar')
    } finally {
      vi.useRealTimers()
    }
  })

  it('lands a second flight started the moment the first one arrived and navigated', async () => {
    const { router, user } = await start('/')
    try {
      await user.click(pick(REG))
      // The first flight arrives and navigates; the second takes off in the same breath, before React has rendered the move.
      await act(async () => {
        vi.advanceTimersByTime(MAX_FLIGHT_MS + 17)
        fireEvent.click(pick('Library'))
        vi.advanceTimersByTime(32)
        // Let React catch up on /registrar while the second flight is in the air: that is not the learner going elsewhere.
        await new Promise((r) => setTimeout(r, 0))
        vi.advanceTimersByTime(MAX_FLIGHT_MS + 17)
      })
      await waitFor(() => expect(router.state.location.pathname).toBe('/place/library'))
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps flying to a course when the click opens its window and so changes the address', async () => {
    const { router, user } = await start('/')
    try {
      await user.click(pick('Course: Large Course'))
      await waitFor(() => expect(router.state.location.pathname).toBe('/course/ai-engineering/large-course'))
      await act(async () => {})
      // A frame later it is still flying: the address change its own click caused is not the learner going elsewhere.
      fly(32)
      expect(vi.getTimerCount()).toBe(1)
      land()
      await expect(map()).resolves.toHaveAttribute('data-moving', 'false')
    } finally {
      vi.useRealTimers()
    }
  })
})

// The exact shape GET /api/catalogue serves for format version 1: schools in
// campus order, `slot` on every school (campus.json always gives one), and
// `prerequisites` on every course.
const apiCatalogue = {
  schools: [
    {
      slug: 'base-school',
      title: 'Base School',
      slot: { i: -1, j: 0 },
      courses: [
        { slug: 'base', title: 'Base', prerequisites: [], seasons: [{ slug: 's1', title: 'S1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }] },
      ],
    },
    {
      slug: 'upper-school',
      title: 'Upper School',
      slot: { i: 0, j: -1 },
      courses: [
        { slug: 'mid', title: 'Mid', prerequisites: ['base'], seasons: [{ slug: 's1', title: 'S1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }] },
        { slug: 'top', title: 'Top', prerequisites: ['base', 'mid'], seasons: [{ slug: 's1', title: 'S1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }] },
      ],
    },
  ],
}

describe('LiveCampus with the API shape', () => {
  it('draws a prerequisite road for every prerequisite the API serves', async () => {
    vi.stubGlobal('fetch', okFetch(apiCatalogue))
    render(<LiveCampus />)
    await map()
    for (const name of ['Base to Mid', 'Base to Top', 'Mid to Top']) {
      expect(screen.getByRole('button', { name: `Prerequisite road: ${name}` })).toBeInTheDocument()
    }
    expect(screen.getAllByRole('button', { name: /^Prerequisite road:/ })).toHaveLength(3)
  })

  it('draws no road for courses whose prerequisites are empty', async () => {
    const bare = structuredClone(apiCatalogue)
    for (const s of bare.schools) for (const c of s.courses) c.prerequisites = []
    vi.stubGlobal('fetch', okFetch(bare))
    render(<LiveCampus />)
    await map()
    expect(screen.queryAllByRole('button', { name: /^Prerequisite road:/ })).toHaveLength(0)
  })
})

describe('the Start here pop up', () => {
  const note = () => screen.queryByRole('dialog', { name: 'Start here' })
  const withMaths = {
    schools: [
      ...campusCatalogue.schools,
      { slug: 'mathematics', title: 'Mathematics', courses: [{ slug: 'math-101', title: 'MATH 101', seasons: [{ slug: 'season-1', title: 'Season 1', episodes: [{ slug: 'a', title: 'Story a', lesson: 'Lesson a' }] }] }] },
    ],
  }
  beforeEach(() => localStorage.clear())
  afterEach(() => localStorage.clear())

  it('shows on a first visit, with the first lesson as its main link', async () => {
    vi.stubGlobal('fetch', okFetch(withMaths))
    render(<LiveCampus />)
    await map()
    expect(note()).toBeInTheDocument()
    expect(within(note()!).getByRole('link', { name: 'Start the first lesson' })).toHaveAttribute('href', '/course/mathematics/math-101/a/lecture')
  })

  it('does not show when the featured course is absent', async () => {
    vi.stubGlobal('fetch', okFetch(campusCatalogue))
    render(<LiveCampus />)
    await map()
    expect(note()).toBeNull()
  })

  it('does not show once the key is set', async () => {
    localStorage.setItem(WELCOME_KEY, 'seen')
    vi.stubGlobal('fetch', okFetch(withMaths))
    render(<LiveCampus />)
    await map()
    expect(note()).toBeNull()
  })

  it('Close sets the key and closes it', async () => {
    vi.stubGlobal('fetch', okFetch(withMaths))
    render(<LiveCampus />)
    await map()
    await userEvent.click(within(note()!).getByRole('button', { name: 'Close' }))
    expect(localStorage.getItem(WELCOME_KEY)).toBe('seen')
    expect(note()).toBeNull()
  })

  it('Close moves focus to the campus map, not to the page behind', async () => {
    vi.stubGlobal('fetch', okFetch(withMaths))
    render(<LiveCampus />)
    const campus = await map()
    await userEvent.click(within(note()!).getByRole('button', { name: 'Close' }))
    expect(campus).toHaveFocus()
  })

  it('keeps the map\'s focus right while the map stays the active element, and gives it up when focus moves on', async () => {
    vi.stubGlobal('fetch', okFetch(withMaths))
    render(<LiveCampus />)
    const campus = await map()
    await userEvent.click(within(note()!).getByRole('button', { name: 'Close' }))
    expect(campus).toHaveAttribute('tabindex', '-1')
    // The browser window loses focus (an app switch): blur fires, the map is still document.activeElement.
    fireEvent.blur(campus)
    expect(campus).toHaveFocus()
    expect(campus).toHaveAttribute('tabindex', '-1')
    // Focus moves to another element: the right goes.
    screen.getByRole('button', { name: 'Whole campus' }).focus()
    expect(campus).not.toHaveAttribute('tabindex')
  })

  it('never shows on the demo campus', async () => {
    render(<DemoCampus />)
    await map()
    expect(note()).toBeNull()
  })
})

describe('DemoCampus', () => {
  it('draws the 7 planned schools as sites and the courses of Mathematics still to come as slabs', async () => {
    render(<DemoCampus />)
    await map()
    const names = [...document.querySelectorAll('[role="button"][aria-label]')].map((b) => b.getAttribute('aria-label')!)
    expect(names.filter((n) => n.startsWith('Planned school:'))).toHaveLength(7)
    expect(names).toContain('Mathematics: 9 more courses planned')
  })

  it('draws the sample campus without fetching', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    render(<DemoCampus />)
    await map()
    expect(f).not.toHaveBeenCalled()
    for (const s of campusCatalogue.schools) {
      expect(screen.getByRole('button', { name: `School: ${s.title}` })).toBeInTheDocument()
    }
  })

  it('stays on the map for the whiteboard or a desk folder: the sample campus has no episode pages', async () => {
    vi.stubGlobal('fetch', vi.fn())
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }))
    const router = createMemoryRouter([{ path: '/demo', Component: DemoCampus }, { path: '*', Component: () => <p>Left the map</p> }], { initialEntries: ['/demo'] })
    rtlRender(<RouterProvider router={router} />)
    await map()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Course: Large Course' }))
    await user.click(screen.getByRole('button', { name: 'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked' }))
    await user.click(screen.getByRole('button', { name: "Whiteboard: today's lesson, 1.4, Maths of S1 E4, Open lesson, Large Course" }))
    expect(router.state.location.pathname).toBe('/demo')
    // The Registrar's Office still opens its page (negative control: visits still work).
    await user.click(screen.getByRole('button', { name: "Registrar's Office" }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/registrar'))
  })
})

describe('usePlan', () => {
  it('keeps its plan while the catalogue and the roadmaps say the same, though the roadmaps object is a new one', () => {
    const { result, rerender } = renderHook(({ roadmaps }) => usePlan(campusCatalogue, roadmaps), { initialProps: { roadmaps: {} } })
    const first = result.current
    expect(first).toBeDefined()
    rerender({ roadmaps: {} })
    expect(result.current).toBe(first)
  })

  it('gives a new plan when what it says changes', () => {
    const { result, rerender } = renderHook(({ drawn }) => usePlan(drawn, {}), { initialProps: { drawn: campusCatalogue } })
    const first = result.current!
    rerender({ drawn: { schools: [] } })
    expect(result.current).not.toBe(first)
    expect(result.current!.sites).toHaveLength(8)
    expect(first.sites).toHaveLength(7)
  })
})

describe('the Mathematics card on the demo', () => {
  it('lists the live courses of the school the plan has no code for', async () => {
    const user = userEvent.setup()
    render(<DemoCampus />)
    await map()
    await user.click(screen.getByRole('button', { name: 'Mathematics: 9 more courses planned' }))
    const dialog = await screen.findByRole('dialog', { name: 'Mathematics' })
    expect(within(dialog).getByText('Algebra')).toBeInTheDocument()
    expect(within(dialog).getByText('Geometry')).toBeInTheDocument()
  })
})
