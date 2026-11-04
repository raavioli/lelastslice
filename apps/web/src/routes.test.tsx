import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fixture } from './fixture'
import { makeRoutes, routes } from './routes'

afterEach(() => vi.unstubAllGlobals())

function at(path: string, r = routes) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(fixture), { status: 200 })))
  render(<RouterProvider router={createMemoryRouter(r, { initialEntries: [path] })} />)
}

describe('root layout', () => {
  it('shows the wordmark linking home and the footer on /', async () => {
    at('/')
    const home = screen.getByRole('link', { name: /le last slice/i })
    expect(home).toHaveAttribute('href', '/')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: 'Campus map' })).toBeInTheDocument()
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
