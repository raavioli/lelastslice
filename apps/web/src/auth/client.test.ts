import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { csrfToken, ensureCsrf, getMe, getProviders, logout, LOGOUT_TIMEOUT_MS, REQUEST_TIMEOUT_MS, oauthHref, postJson, requestMagicLink, verifyMagicLink, type Provider } from './client'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const empty = (status: number) => new Response(null, { status })

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  document.cookie = 'lls_csrf=tok%2B123; path=/'
})
afterEach(() => {
  document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  vi.unstubAllGlobals()
})

const callOf = (i = 0) => {
  const [url, init] = fetchMock.mock.calls[i] as [string, RequestInit]
  return { url, init, headers: new Headers(init.headers) }
}

describe('csrfToken', () => {
  it('reads the lls_csrf cookie, decoded', () => {
    expect(csrfToken()).toBe('tok+123')
  })
  it('is null without the cookie, and ignores a cookie with a similar name', () => {
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
    document.cookie = 'not_lls_csrf=zzz; path=/'
    expect(csrfToken()).toBeNull()
    document.cookie = 'not_lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  })
})

describe('postJson', () => {
  it('sends X-CSRF-Token from the cookie and same-origin credentials', async () => {
    fetchMock.mockResolvedValue(empty(204))
    await postJson('/api/auth/logout')
    const c = callOf()
    expect(c.init.method).toBe('POST')
    expect(c.headers.get('X-CSRF-Token')).toBe('tok+123')
    expect(c.init.credentials).toBe('same-origin')
  })

  it('sends a JSON body with its content type, and none when there is no body', async () => {
    fetchMock.mockResolvedValue(empty(204))
    await postJson('/api/x', { a: 1 })
    expect(callOf(0).init.body).toBe('{"a":1}')
    expect(callOf(0).headers.get('Content-Type')).toBe('application/json')
    await postJson('/api/y')
    expect(callOf(1).init.body).toBeUndefined()
  })

  it('omits the header rather than sending the string "null" when there is no cookie', async () => {
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
    fetchMock.mockResolvedValue(empty(204))
    await postJson('/api/auth/logout')
    expect(callOf().headers.has('X-CSRF-Token')).toBe(false)
  })
})

describe('every POST in the client carries the CSRF header', () => {
  it('magic link, verify and logout', async () => {
    fetchMock.mockResolvedValueOnce(json({ status: 'sent' }, 202))
    await requestMagicLink('a@b.co')
    fetchMock.mockResolvedValueOnce(json(me))
    await verifyMagicLink('t')
    fetchMock.mockResolvedValueOnce(empty(204))
    await logout()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    for (let i = 0; i < 3; i++) {
      const c = callOf(i)
      expect(c.init.method).toBe('POST')
      expect(c.headers.get('X-CSRF-Token'), c.url).toBe('tok+123')
      expect(c.init.credentials, c.url).toBe('same-origin')
    }
  })
})

describe('requestMagicLink', () => {
  it('posts the email as JSON to the magic link endpoint', async () => {
    fetchMock.mockResolvedValue(json({ status: 'sent' }, 202))
    await requestMagicLink('a@b.co')
    expect(callOf().url).toBe('/api/auth/magic-link')
    expect(callOf().init.body).toBe('{"email":"a@b.co"}')
  })
  it('answers "sent" for 202 only', async () => {
    fetchMock.mockResolvedValue(json({ status: 'sent' }, 202))
    await expect(requestMagicLink('a@b.co')).resolves.toBe('sent')
  })
  it('names the failures: 400 email, 429 rate, 503 and the rest unavailable', async () => {
    const cases: [Response, string][] = [
      [json({ error: 'email' }, 400), 'email'],
      [json({ error: 'rate' }, 429), 'rate'],
      [json({ error: 'mail' }, 503), 'unavailable'],
      [empty(500), 'unavailable'],
      [json({ error: 'csrf' }, 403), 'unavailable'],
      [empty(200), 'unavailable'],
    ]
    for (const [res, want] of cases) {
      fetchMock.mockResolvedValueOnce(res)
      await expect(requestMagicLink('a@b.co'), want).resolves.toBe(want)
    }
  })
  it('answers unavailable, not a throw, when the network fails', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('network down'))
    await expect(requestMagicLink('a@b.co')).resolves.toBe('unavailable')
  })
})

const me = { id: 'u1', email: 'ana@example.com', displayName: 'Ana', roles: ['learner'], identities: [{ kind: 'email' }, { kind: 'passkey', label: 'Laptop' }] }

describe('ensureCsrf', () => {
  const clear = () => (document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/')
  it('asks nothing when the cookie is there', async () => {
    await ensureCsrf()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('makes one GET to /api/me when the cookie is missing, and the server sets it', async () => {
    clear()
    fetchMock.mockImplementation(async () => {
      document.cookie = 'lls_csrf=fresh; path=/'
      return json({ error: 'signed_out' }, 401)
    })
    await ensureCsrf()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(callOf().url).toBe('/api/me')
    expect(callOf().init.method ?? 'GET').toBe('GET')
    expect(csrfToken()).toBe('fresh')
  })
  it('does not throw when that GET fails', async () => {
    clear()
    fetchMock.mockRejectedValue(new TypeError('offline'))
    await expect(ensureCsrf()).resolves.toBeUndefined()
  })
})

describe('verifyMagicLink', () => {
  it('posts the token as JSON to /api/auth/magic-link/verify', async () => {
    fetchMock.mockResolvedValue(json(me))
    await verifyMagicLink('abc')
    expect(callOf().url).toBe('/api/auth/magic-link/verify')
    expect(callOf().init.body).toBe('{"token":"abc"}')
  })
  it('returns the account on 200', async () => {
    fetchMock.mockResolvedValue(json(me))
    await expect(verifyMagicLink('abc')).resolves.toEqual({ kind: 'ok', me })
  })
  it('says the link is bad on 400 {"error":"link"}', async () => {
    fetchMock.mockResolvedValue(json({ error: 'link' }, 400))
    await expect(verifyMagicLink('abc')).resolves.toEqual({ kind: 'link' })
  })
  it('throws on any other failure, so a 403 or an outage is not called an expired link', async () => {
    for (const r of [json({ error: 'csrf' }, 403), empty(500), json({ error: 'other' }, 400)]) {
      fetchMock.mockResolvedValueOnce(r)
      await expect(verifyMagicLink('abc')).rejects.toThrow()
    }
  })
  it('throws on a 200 that is not an account', async () => {
    fetchMock.mockResolvedValue(json({ schools: [] }))
    await expect(verifyMagicLink('abc')).rejects.toThrow()
  })
  it('makes sure the CSRF cookie exists before posting', async () => {
    document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
    fetchMock.mockImplementation(async (url: string) => {
      document.cookie = 'lls_csrf=fresh; path=/'
      return url === '/api/me' ? json({ error: 'signed_out' }, 401) : json(me)
    })
    await verifyMagicLink('abc')
    expect(callOf(0).url).toBe('/api/me')
    expect(callOf(1).headers.get('X-CSRF-Token')).toBe('fresh')
  })
})

describe('getMe', () => {
  const me = { id: 'u1', email: 'ana@example.com', displayName: 'Ana', roles: ['learner'], identities: [{ kind: 'email' }, { kind: 'passkey', label: 'Laptop' }] }
  it('returns the account on 200, asking with same-origin credentials', async () => {
    fetchMock.mockResolvedValue(json(me))
    await expect(getMe()).resolves.toEqual(me)
    expect(callOf().url).toBe('/api/me')
    expect(callOf().init.credentials).toBe('same-origin')
  })
  it('means signed out on 401', async () => {
    fetchMock.mockResolvedValue(json({ error: 'nope' }, 401))
    await expect(getMe()).resolves.toBeNull()
  })
  it('throws on a server error, so an outage is not mistaken for a sign out', async () => {
    fetchMock.mockResolvedValue(empty(500))
    await expect(getMe()).rejects.toThrow(/500/)
  })
  it('treats a 200 that is not an account as signed out', async () => {
    fetchMock.mockResolvedValue(json({ schools: [] }))
    await expect(getMe()).resolves.toBeNull()
  })
})

describe('getProviders and oauthHref', () => {
  const list: Provider[] = [
    { id: 'email', enabled: true },
    { id: 'passkey', enabled: true },
    { id: 'google', enabled: false },
    { id: 'apple', enabled: true },
  ]
  it('reads the provider list', async () => {
    fetchMock.mockResolvedValue(json(list))
    await expect(getProviders()).resolves.toEqual(list)
    expect(callOf().url).toBe('/api/auth/providers')
  })
  it('throws on a non 200', async () => {
    fetchMock.mockResolvedValue(empty(503))
    await expect(getProviders()).rejects.toThrow(/503/)
  })
  it('gives a live link only for an enabled provider', () => {
    expect(oauthHref(list, 'apple')).toBe('/api/auth/oauth/apple/start')
    expect(oauthHref(list, 'google')).toBeNull()
  })
  it('gives no link for a provider the list leaves out', () => {
    expect(oauthHref([], 'google')).toBeNull()
    expect(oauthHref([{ id: 'email', enabled: true }], 'apple')).toBeNull()
  })
})

describe('logout', () => {
  it('posts to /api/auth/logout and resolves on 204', async () => {
    fetchMock.mockResolvedValue(empty(204))
    await expect(logout()).resolves.toBeUndefined()
    expect(callOf().url).toBe('/api/auth/logout')
  })
  it('throws when the server refuses', async () => {
    fetchMock.mockResolvedValue(empty(403))
    await expect(logout()).rejects.toThrow(/403/)
  })
  it('gives up on a request that hangs, so a stuck network cannot hold the sign out for ever', async () => {
    vi.useFakeTimers()
    try {
      fetchMock.mockImplementation((_url: string, init: RequestInit) => new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))))
      const result = logout().then(
        () => 'resolved',
        () => 'rejected',
      )
      await vi.advanceTimersByTimeAsync(LOGOUT_TIMEOUT_MS + 100)
      expect(await result).toBe('rejected')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('getMe on a hung network', () => {
  it('gives up after REQUEST_TIMEOUT_MS instead of waiting for ever', async () => {
    vi.useFakeTimers()
    try {
      fetchMock.mockImplementation((_url: string, init: RequestInit) => new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))))
      const result = getMe().then(
        () => 'resolved',
        () => 'rejected',
      )
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 100)
      expect(await result).toBe('rejected')
    } finally {
      vi.useRealTimers()
    }
  })
  it('stops waiting for a body that never finishes', async () => {
    vi.useFakeTimers()
    try {
      fetchMock.mockImplementation(
        async (_url: string, init: RequestInit) =>
          new Response(
            new ReadableStream({
              start(c) {
                c.enqueue(new TextEncoder().encode('{"id":'))
                init.signal?.addEventListener('abort', () => c.error(new DOMException('aborted', 'AbortError')))
              },
            }),
            { status: 200 },
          ),
      )
      let settled = false
      const result = getMe().then(
        (v) => ((settled = true), v),
        () => ((settled = true), 'rejected'),
      )
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 100)
      expect(settled).toBe(true)
      expect(await result).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
