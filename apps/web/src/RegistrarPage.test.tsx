import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@simplewebauthn/browser', () => ({
  startRegistration: vi.fn(async () => ({ id: 'new', type: 'public-key' })),
  startAuthentication: vi.fn(async () => ({ id: 'old', type: 'public-key' })),
  browserSupportsWebAuthn: vi.fn(() => true),
}))

import { startAuthentication, startRegistration, browserSupportsWebAuthn } from '@simplewebauthn/browser'
import { routes } from './routes'
import { ALL_PROVIDERS, stubApi, stubMapLayout, type FakeApi } from './test-helpers'
import { campusTestBudget } from './test-campus-budget'

// Mounting the campus in jsdom is about 200 ms idle and several times slower under load.
campusTestBudget()

const ana = { id: 'u1', email: 'ana@example.com', displayName: 'Ana', roles: ['learner', 'author'], identities: [{ kind: 'email' }, { kind: 'passkey', label: 'Laptop' }] }

beforeEach(() => {
  stubMapLayout()
  document.cookie = 'lls_csrf=tok; path=/'
})
afterEach(() => {
  document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function open(path: string, over: Partial<FakeApi> = {}) {
  const api = stubApi(over)
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
  return { api, user: userEvent.setup() }
}
const posts = (api: FakeApi) => api.calls.filter((c) => c.method === 'POST')

describe('/registrar signed out', () => {
  it('asks to sign in or create an account, inside the layout', async () => {
    open('/registrar')
    expect(await screen.findByRole('heading', { name: 'Sign in or create an account' })).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use a passkey' })).toBeEnabled())
  })

  it('says before the form that sign in is not open to friends yet and what still works', async () => {
    open('/registrar')
    const note = await screen.findByText(/^Sign in is not open to friends yet\./)
    expect(note).toHaveTextContent(
      'Sign in is not open to friends yet. Every lesson, cheat sheet and test opens without it. Marking a part done needs an account, so that waits too.',
    )
    const form = screen.getByLabelText('Email').closest('form')!
    expect(note.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy() // rule: sign-in-note-before-the-form
  })

  it('posts the email for a magic link with the CSRF header and says Check your email', async () => {
    const { api, user } = open('/registrar')
    await user.type(await screen.findByLabelText('Email'), 'ana@example.com')
    await user.click(screen.getByRole('button', { name: /email me a sign in link/i }))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    const p = posts(api).find((c) => c.url === '/api/auth/magic-link')!
    expect(p.body).toBe('{"email":"ana@example.com"}')
    expect(p.headers.get('X-CSRF-Token')).toBe('tok')
  })

  it('says Check your email for a 202, and nothing alarming', async () => {
    const { user } = open('/registrar', { magicLinkStatus: 202 })
    await user.type(await screen.findByLabelText('Email'), 'new@example.com')
    await user.click(screen.getByRole('button', { name: /email me a sign in link/i }))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('names each failure and keeps the form, never saying Check your email', async () => {
    const cases: [number, RegExp][] = [
      [400, /enter a valid email/i],
      [429, /too many requests, try again later/i],
      [503, /we could not send the email, try again/i],
      [500, /we could not send the email, try again/i],
    ]
    for (const [status, text] of cases) {
      const { user } = open('/registrar', { magicLinkStatus: status })
      await user.type(await screen.findByLabelText('Email'), 'a@example.com')
      await user.click(screen.getByRole('button', { name: /email me a sign in link/i }))
      expect(await screen.findByRole('alert'), String(status)).toHaveTextContent(text)
      expect(screen.queryByText('Check your email'), String(status)).toBeNull()
      expect(screen.getByLabelText('Email')).toHaveValue('a@example.com')
      expect(screen.getByRole('button', { name: /email me a sign in link/i })).toBeEnabled()
      cleanup()
    }
  })

  it('says we could not send the email when the network fails', async () => {
    const { user } = open('/registrar')
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input) === '/api/me') return new Response('{}', { status: 401 })
      if (String(input) === '/api/auth/providers') return new Response(JSON.stringify(ALL_PROVIDERS), { status: 200 })
      throw new TypeError('offline')
    })
    await user.type(await screen.findByLabelText('Email'), 'a@b.co')
    await user.click(screen.getByRole('button', { name: /email me a sign in link/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not send the email/i)
    expect(screen.queryByText('Check your email')).toBeNull()
  })

  it('clears an earlier error when the next try is sent', async () => {
    const { api, user } = open('/registrar', { magicLinkStatus: 429 })
    await user.type(await screen.findByLabelText('Email'), 'a@example.com')
    await user.click(screen.getByRole('button', { name: /email me a sign in link/i }))
    await screen.findByRole('alert')
    api.magicLinkStatus = 202
    await user.click(screen.getByRole('button', { name: /email me a sign in link/i }))
    expect(await screen.findByText('Check your email')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('does not post an empty email', async () => {
    const { api, user } = open('/registrar')
    await screen.findByLabelText('Email')
    await user.click(screen.getByRole('button', { name: /email me a sign in link/i }))
    expect(posts(api)).toHaveLength(0)
    expect(screen.queryByText('Check your email')).toBeNull()
  })

  it('shows a friendly message for ?error=link and keeps the form', async () => {
    open('/registrar?error=link')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/sign in link/i)
    expect(alert).toHaveTextContent(/expired|already been used|did not work/i)
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
  })

  it('shows a friendly message for ?error=rate (too many OAuth starts) and keeps the form', async () => {
    open('/registrar?error=rate')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Too many sign in attempts from this network. Try again in a few minutes.')
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
  })

  it('says the same for a passkey start refused with 429', async () => {
    const { user } = open('/registrar', { onPost: (url) => (url === '/api/auth/passkey/login/start' ? new Response('{"error":"rate_limited"}', { status: 429 }) : undefined) })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use a passkey' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Use a passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many sign in attempts from this network. Try again in a few minutes.')
  })

  it('shows no error without ?error=link', async () => {
    open('/registrar')
    await screen.findByLabelText('Email')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows Google and Apple disabled with "coming soon" and no live link when providers say so', async () => {
    open('/registrar')
    await screen.findByLabelText('Email')
    for (const name of ['Google', 'Apple']) {
      const b = await screen.findByRole('button', { name: new RegExp(name) })
      expect(b).toBeDisabled()
      expect(b.parentElement).toHaveTextContent(/coming soon/i)
      expect(screen.queryByRole('link', { name: new RegExp(name) })).toBeNull()
    }
    expect(document.querySelector('a[href*="/api/auth/oauth/"]')).toBeNull()
  })

  it('links to the provider start page only for an enabled provider', async () => {
    open('/registrar', { providers: [{ id: 'email', enabled: true }, { id: 'passkey', enabled: true }, { id: 'google', enabled: true }, { id: 'apple', enabled: false }] })
    const g = await screen.findByRole('link', { name: /Google/ })
    expect(g).toHaveAttribute('href', '/api/auth/oauth/google/start')
    expect(screen.getByRole('button', { name: /Apple/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Google/ })).toBeNull()
  })

  it('disables the passkey button when the providers list says passkeys are off', async () => {
    open('/registrar', { providers: [{ id: 'email', enabled: true }, { id: 'passkey', enabled: false }] })
    await screen.findByLabelText('Email')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use a passkey' })).toBeDisabled())
  })

  it('disables the passkey button when the browser cannot do WebAuthn', async () => {
    vi.mocked(browserSupportsWebAuthn).mockReturnValue(false)
    open('/registrar')
    await screen.findByLabelText('Email')
    expect(screen.getByRole('button', { name: 'Use a passkey' })).toBeDisabled()
    vi.mocked(browserSupportsWebAuthn).mockReturnValue(true)
  })

  it('signs in with a passkey and then shows the account', async () => {
    const { api, user } = open('/registrar', {
      onPost: (url, a) => {
        if (url === '/api/auth/passkey/login/start') return new Response('{"challenge":"c"}', { status: 200 })
        if (url === '/api/auth/passkey/login/finish') {
          a.me = ana
          return new Response(null, { status: 200 })
        }
        return undefined
      },
    })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use a passkey' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Use a passkey' }))
    expect(await screen.findByText('ana@example.com', { selector: 'dd, p, span, strong' })).toBeInTheDocument()
    expect(startAuthentication).toHaveBeenCalled()
    expect(posts(api).map((c) => c.url)).toEqual(['/api/auth/passkey/login/start', '/api/auth/passkey/login/finish'])
  })

  it('says so, and stays signed out, when the passkey prompt is cancelled', async () => {
    vi.mocked(startAuthentication).mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotAllowedError' }))
    const { user } = open('/registrar', { onPost: (url) => (url === '/api/auth/passkey/login/start' ? new Response('{"challenge":"c"}') : undefined) })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use a passkey' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Use a passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/cancelled/i)
    expect(screen.getByRole('heading', { name: 'Sign in or create an account' })).toBeInTheDocument()
  })
})

describe('/registrar signed in', () => {
  it('shows no sign in note once signed in', async () => {
    open('/registrar', { me: ana })
    await screen.findByRole('region', { name: 'Your account' })
    expect(screen.queryByText(/Sign in is not open to friends yet/)).toBeNull()
  })

  it('shows the account card: email, roles and sign in methods', async () => {
    open('/registrar', { me: ana })
    const card = await screen.findByRole('region', { name: 'Your account' })
    expect(within(card).getByText('ana@example.com')).toBeInTheDocument()
    expect(within(card).getByText('learner')).toBeInTheDocument()
    expect(within(card).getByText('author')).toBeInTheDocument()
    const methods = within(within(card).getByText('Ways to sign in').nextElementSibling as HTMLElement).getAllByRole('listitem')
    expect(methods.map((m) => m.textContent)).toEqual(['Email', 'Passkey: Laptop'])
    expect(screen.getByRole('button', { name: 'Add a passkey' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled()
    expect(screen.queryByLabelText('Email')).toBeNull()
  })

  it('adds a passkey, then lists it', async () => {
    const { api, user } = open('/registrar', {
      me: { ...ana, identities: [{ kind: 'email' }] },
      onPost: (url, a) => {
        if (url === '/api/auth/passkey/register/start') return new Response('{"challenge":"c"}')
        if (url === '/api/auth/passkey/register/finish') {
          a.me = ana
          return new Response(null, { status: 201 })
        }
        return undefined
      },
    })
    const card = await screen.findByRole('region', { name: 'Your account' })
    expect(within(card).queryByText(/Passkey/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Add a passkey' }))
    expect(await within(card).findByText(/Passkey: Laptop/)).toBeInTheDocument()
    expect(startRegistration).toHaveBeenCalledWith({ optionsJSON: { challenge: 'c' } })
    for (const p of posts(api)) expect(p.headers.get('X-CSRF-Token')).toBe('tok')
  })

  it('shows an error when adding a passkey fails', async () => {
    const { user } = open('/registrar', { me: ana, onPost: () => new Response(null, { status: 500 }) })
    await user.click(await screen.findByRole('button', { name: 'Add a passkey' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/passkey/i)
  })

  it('signs out with the CSRF header and goes back to the sign in form, header included', async () => {
    const { api, user } = open('/registrar', { me: ana })
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in or create an account' })).toBeInTheDocument()
    const out = posts(api).find((c) => c.url === '/api/auth/logout')!
    expect(out.headers.get('X-CSRF-Token')).toBe('tok')
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/registrar')
  })

  it('stays signed in and says so when sign out fails', async () => {
    const { user } = open('/registrar', { me: ana, onPost: (url) => (url === '/api/auth/logout' ? new Response(null, { status: 500 }) : undefined) })
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/sign out/i)
    expect(screen.getByRole('region', { name: 'Your account' })).toBeInTheDocument()
  })
})

describe('the header', () => {
  it('offers Sign in linking to /registrar when signed out, on any page', async () => {
    open('/demo')
    const header = screen.getByRole('banner')
    expect(await within(header).findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/registrar')
  })

  it('shows the email initial in a badge linking to /registrar when signed in', async () => {
    open('/demo', { me: ana })
    const header = screen.getByRole('banner')
    const badge = await within(header).findByRole('link', { name: /Account: ana@example.com/ })
    expect(badge).toHaveAttribute('href', '/registrar')
    expect(badge).toHaveTextContent(/^A$/)
    expect(within(header).queryByRole('link', { name: 'Sign in' })).toBeNull()
  })

  it('offers Sign in when /api/me fails with a server error', async () => {
    const api = stubApi()
    vi.mocked(fetch).mockImplementation(async (input) => (String(input) === '/api/me' ? new Response(null, { status: 500 }) : new Response('{"schools":[]}')))
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/demo'] })} />)
    expect(await within(screen.getByRole('banner')).findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    void api
  })

  it('shows nothing in the auth slot while the account is loading, not a flash of Sign in', async () => {
    stubApi()
    let release!: (r: Response) => void
    vi.mocked(fetch).mockImplementation((input) => (String(input) === '/api/me' ? new Promise<Response>((r) => (release = r)) : Promise.resolve(new Response('[]'))))
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/demo'] })} />)
    expect(within(screen.getByRole('banner')).queryByRole('link', { name: 'Sign in' })).toBeNull()
    release(new Response('{}', { status: 401 }))
    expect(await within(screen.getByRole('banner')).findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
  })
})
