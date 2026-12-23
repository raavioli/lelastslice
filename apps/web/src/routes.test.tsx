import { render, screen } from '@testing-library/react'
import { createMemoryRouter, type RouteObject, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue } from './iso/campusFixture'
import { ROUTE_PATHS } from './routePaths'
import { makeRoutes, routes } from './routes'
import { stubMapLayout } from './test-helpers'
import { campusTestBudget } from './test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

beforeEach(stubMapLayout)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function at(path: string, r = routes) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(campusCatalogue), { status: 200 })))
  render(<RouterProvider router={createMemoryRouter(r, { initialEntries: [path] })} />)
}

describe('root layout', () => {
  it('shows the wordmark linking home and the footer on /', async () => {
    at('/')
    const home = screen.getByRole('link', { name: /le last slice/i })
    expect(home).toHaveAttribute('href', '/')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(await screen.findByRole('group', { name: 'Campus map' })).toBeInTheDocument()
  })

  it('renders the live campus on / and the sample campus on /demo, both inside the layout', async () => {
    at('/demo')
    expect(await screen.findByRole('group', { name: 'Campus map' })).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    // The sample campus needs no catalogue; only the header asks who is signed in.
    expect(vi.mocked(fetch).mock.calls.map((c) => String(c[0]))).not.toContain('/api/catalogue')
  })

  it('renders the 404 page for an unknown path, with a link home', () => {
    at('/nope')
    expect(screen.getByRole('heading', { name: /not on the menu/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to the campus/i })).toHaveAttribute('href', '/')
    expect(screen.getByRole('banner')).toBeInTheDocument()
  })

  it('draws the order ticket on the 404 page, as decoration with no alt text', () => {
    at('/nope')
    const page = screen.getByRole('heading', { name: /not on the menu/i }).closest('.page')!
    const pictures = page.querySelectorAll('img')
    expect(pictures).toHaveLength(1)
    expect(pictures[0]!.getAttribute('alt')).toBe('')
  })

  it('renders the error page when a route throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const Boom = () => {
      throw new Error('kaboom')
    }
    at('/boom', makeRoutes([{ path: 'boom', Component: Boom }]))
    expect(screen.getByRole('heading', { name: /dropped the pizza/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /back to the campus/i })).toHaveAttribute('href', '/')
    expect(screen.getByRole('banner')).toBeInTheDocument()
    spy.mockRestore()
  })
})

// The full addresses at which a route table draws a page, as routePaths.ts writes them: no leading slash,
// and '' for the home page. A route nested under 'admin' is 'admin/...', never its last part alone.
function leafPaths(table: RouteObject[], above = ''): string[] {
  const found = table.flatMap((r) => {
    const here = [above, r.path ?? ''].flatMap((part) => part.split('/')).filter(Boolean).join('/') // rule: full-path
    if (!r.children) return [r.index ? above : r.path === undefined ? '(no path)' : here] // rule: index-is-parent
    // A parent with a path answers that path itself, and draws a page there when it has a component.
    const own = r.path !== undefined && (r.Component || r.element) ? [here] : [] // rule: parent-page
    return [...own, ...leafPaths(r.children, here)]
  })
  return [...new Set(found)]
}

describe('the list of addresses (routePaths.ts)', () => {
  it('holds exactly the addresses of the route table, so the accessibility scan cannot miss a page', () => {
    const table = leafPaths(makeRoutes())
    expect(table.filter((p) => !ROUTE_PATHS.includes(p)), 'in the route table, missing from routePaths.ts').toEqual([])
    expect(ROUTE_PATHS.filter((p) => !table.includes(p)), 'in routePaths.ts, missing from the route table').toEqual([])
    expect(new Set(ROUTE_PATHS).size, 'no address is listed twice').toBe(ROUTE_PATHS.length)
  })

  it('holds the two addresses of the practice tests: a season test and the final exam (docs/specs/practice-tests.md)', () => {
    expect(ROUTE_PATHS).toContain('course/:school/:course/seasons/:season/test')
    expect(ROUTE_PATHS).toContain('course/:school/:course/test')
    const table = leafPaths(makeRoutes())
    expect(table).toContain('course/:school/:course/seasons/:season/test')
    expect(table).toContain('course/:school/:course/test')
  })

  it('holds the six pages of an episode, the Practice page among them (docs/specs/episode-pages.md, "Routes")', () => {
    const pages = ['lecture', 'practice', 'handout', 'deck', 'formulas', 'takeaways'].map((p) => `course/:school/:course/:episode/${p}`)
    expect(ROUTE_PATHS.filter((p) => p.startsWith('course/:school/:course/:episode/'))).toEqual(pages)
    expect(leafPaths(makeRoutes()).filter((p) => p.startsWith('course/:school/:course/:episode/'))).toEqual(pages)
  })

  it('sees a route added to the table that the list does not hold', () => {
    const table = leafPaths(makeRoutes([{ path: 'kitchen', Component: () => null }]))
    expect(table.filter((p) => !ROUTE_PATHS.includes(p))).toEqual(['kitchen'])
  })

  it('sees a nested route whose page is an index child', () => {
    const table = leafPaths(makeRoutes([{ path: 'kitchen', children: [{ index: true, Component: () => null }] }]))
    expect(table.filter((p) => !ROUTE_PATHS.includes(p))).toEqual(['kitchen'])
  })

  it('sees a nested route whose last part is the name of an address the list already holds', () => {
    const table = leafPaths(makeRoutes([{ path: 'admin', children: [{ path: 'notes', Component: () => null }] }]))
    expect(table.filter((p) => !ROUTE_PATHS.includes(p))).toEqual(['admin/notes'])
  })

  it('sees a parent route that draws a page of its own as well as its children', () => {
    const table = leafPaths(makeRoutes([{ path: 'kitchen', Component: () => null, children: [{ path: 'oven', Component: () => null }] }]))
    expect(table.filter((p) => !ROUTE_PATHS.includes(p))).toEqual(['kitchen', 'kitchen/oven'])
  })
})
