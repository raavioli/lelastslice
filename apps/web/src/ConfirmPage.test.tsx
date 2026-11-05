import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from './routes'
import { stubApi, stubMapLayout, type FakeApi } from './test-helpers'
import { campusTestBudget } from './test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

const ana = { id: 'u1', email: 'ana@example.com', displayName: 'Ana', roles: ['learner'], identities: [{ kind: 'email' }] }
const clearCookie = () => (document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/')

beforeEach(() => {
  stubMapLayout()
  document.cookie = 'lls_csrf=tok; path=/'
})
afterEach(() => {
  clearCookie()
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// The browser's own address bar carries the fragment; the router's memory does not.
function openConfirm(hash: string | null, over: Partial<FakeApi> = {}) {
  window.history.replaceState(null, '', hash === null ? '/registrar/confirm' : `/registrar/confirm#${hash}`)
  const api = stubApi(over)
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/registrar/confirm'] })} />)
  return { api, user: userEvent.setup() }
}
const posts = (api: FakeApi) => api.calls.filter((c) => c.method === 'POST')
const verify = (api: FakeApi) => posts(api).filter((c) => c.url === '/api/auth/magic-link/verify')
const settle = () => new Promise((r) => setTimeout(r, 60))
const expired = /this link has expired or was already used/i

describe('/registrar/confirm', () => {
  it('shows Confirm sign in with a button, inside the layout', async () => {
    openConfirm('token=abc')
    expect(await screen.findByRole('heading', { name: 'Confirm sign in' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm sign in' })).toBeEnabled()
    expect(screen.getByRole('banner')).toBeInTheDocument()
  })

  it('never posts on page load: only a click burns the link', async () => {
    const { api } = openConfirm('token=abc')
    await screen.findByRole('button', { name: 'Confirm sign in' })
    await settle()
    expect(posts(api)).toEqual([])
  })

  it('removes the token from the address bar at once', async () => {
    openConfirm('token=secret123')
    await screen.findByRole('button', { name: 'Confirm sign in' })
    expect(window.location.hash).toBe('')
    expect(window.location.href).not.toContain('secret123')
    expect(window.location.pathname).toBe('/registrar/confirm')
  })

  it('posts the token with the CSRF header only on the click, then shows the account', async () => {
    const { api, user } = openConfirm('token=abc', {
      onPost: (url, a) => {
        if (url !== '/api/auth/magic-link/verify') return undefined
        a.me = ana
        return new Response(JSON.stringify(ana), { status: 200 })
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Confirm sign in' }))
    expect(await screen.findByRole('region', { name: 'Your account' })).toHaveTextContent('ana@example.com')
    expect(verify(api)).toHaveLength(1)
    expect(verify(api)[0]!.body).toBe('{"token":"abc"}')
    expect(verify(api)[0]!.headers.get('X-CSRF-Token')).toBe('tok')
    expect(within(screen.getByRole('banner')).getByRole('link', { name: /Account: ana@example.com/ })).toBeInTheDocument()
  })

  it('makes sure the CSRF cookie exists first, and sends it', async () => {
    clearCookie()
    // The fake server must agree the learner is now signed in: the progress sync asks /api/me
    // as soon as the account shows, and a server that still says signed out sends it back to Sign in.
    const { api, user } = openConfirm('token=abc', {
      onPost: (url, a) => {
        if (url !== '/api/auth/magic-link/verify') return undefined
        a.me = ana
        return new Response(JSON.stringify(ana))
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Confirm sign in' }))
    await screen.findByRole('region', { name: 'Your account' })
    expect(api.calls[0]).toMatchObject({ method: 'GET' })
    expect(api.calls.findIndex((c) => c.method === 'POST')).toBeGreaterThan(0)
    expect(verify(api)[0]!.headers.get('X-CSRF-Token')).toBe('server-set')
  })

  it('says the link has expired on 400 link, and offers a new one', async () => {
    const { user } = openConfirm('token=old', { onPost: () => new Response('{"error":"link"}', { status: 400 }) })
    await user.click(await screen.findByRole('button', { name: 'Confirm sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(expired)
    expect(screen.getByRole('link', { name: /request a new link/i })).toHaveAttribute('href', '/registrar')
    expect(screen.queryByRole('button', { name: 'Confirm sign in' })).toBeNull()
  })

  it('says the same, and posts nothing, when the hash has no token', async () => {
    for (const hash of [null, '', 'token=', 'other=1']) {
      const { api } = openConfirm(hash)
      expect(await screen.findByRole('alert'), String(hash)).toHaveTextContent(expired)
      expect(screen.getByRole('link', { name: /request a new link/i })).toHaveAttribute('href', '/registrar')
      expect(screen.queryByRole('button', { name: 'Confirm sign in' })).toBeNull()
      await settle()
      expect(posts(api)).toEqual([])
      document.body.innerHTML = ''
    }
  })

  it('keeps the button and says so on a server error, and a retry sends the same token', async () => {
    let n = 0
    const { api, user } = openConfirm('token=abc', {
      onPost: (url, a) => {
        if (url !== '/api/auth/magic-link/verify') return undefined
        if (++n === 1) return new Response('{"error":"csrf"}', { status: 403 })
        a.me = ana
        return new Response(JSON.stringify(ana))
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Confirm sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not confirm/i)
    expect(screen.queryByText(expired)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Confirm sign in' }))
    await screen.findByRole('region', { name: 'Your account' })
    expect(verify(api).map((c) => c.body)).toEqual(['{"token":"abc"}', '{"token":"abc"}'])
  })

  it('posts once for a double click', async () => {
    let release!: (r: Response) => void
    const { api } = openConfirm('token=abc', { onPost: () => new Promise<Response>((r) => (release = r)) as never })
    const b = await screen.findByRole('button', { name: 'Confirm sign in' })
    // Two clicks in one tick, before React can disable the button.
    await act(async () => {
      b.click()
      b.click()
    })
    expect(verify(api)).toHaveLength(1)
    release(new Response('{"error":"link"}', { status: 400 }))
    await screen.findByRole('alert')
  })
})
