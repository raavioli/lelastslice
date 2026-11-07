import { render as rtlRender, screen, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DemoCampus, LiveCampus } from './CampusPage'
import { campusCatalogue } from './iso/campusFixture'
import { stubMapLayout } from './test-helpers'
import { campusTestBudget } from './test-campus-budget'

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

  it('draws the isometric campus from GET /api/catalogue', async () => {
    const f = okFetch(campusCatalogue)
    vi.stubGlobal('fetch', f)
    render(<LiveCampus />)
    await map()
    expect(f).toHaveBeenCalledWith('/api/catalogue')
    expect(screen.getByRole('button', { name: 'School: Mathematics', exact: true } as never)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Campus')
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

// The exact shape GET /api/catalogue serves for format version 1: schools in
// campus order, `place` on a school when campus.json gives one, and
// `prerequisites` on every course.
const apiCatalogue = {
  schools: [
    {
      slug: 'base-school',
      title: 'Base School',
      place: { column: -3, row: -4, columns: 4, rows: 3 },
      courses: [
        { slug: 'base', title: 'Base', prerequisites: [], seasons: [{ slug: 's1', title: 'S1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }] },
      ],
    },
    {
      slug: 'upper-school',
      title: 'Upper School',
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

describe('DemoCampus', () => {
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
    await user.click(screen.getByRole('button', { name: "Whiteboard: today's lesson, 1.4, Maths of S1 E4, Large Course" }))
    expect(router.state.location.pathname).toBe('/demo')
    // The Registrar's Office still opens its page (negative control: visits still work).
    await user.click(screen.getByRole('button', { name: "Registrar's Office" }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/registrar'))
  })
})
