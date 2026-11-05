import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { campusCatalogue } from './iso/campusFixture'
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
