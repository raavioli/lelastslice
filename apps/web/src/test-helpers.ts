import { vi } from 'vitest'

// jsdom has no layout: give the map a 1280 x 760 box and a ResizeObserver
// that does nothing, so IsoCampus measures a size and draws. Pair with
// vi.restoreAllMocks() and vi.unstubAllGlobals() in afterEach.
export function stubMapLayout() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 760, width: 1280, height: 760, toJSON() {},
  } as DOMRect)
}

// A fake of the sign in API contract. `state.me` is the signed in account or
// null (401); `state.providers` answers GET /api/auth/providers. Every call is
// recorded in `calls`. Pair with vi.unstubAllGlobals() in afterEach.
export type FakeApi = {
  me: Record<string, unknown> | null
  providers: { id: string; enabled: boolean }[]
  magicLinkStatus: number
  calls: { method: string; url: string; headers: Headers; body: string | null }[]
  onPost?: (url: string, api: FakeApi) => Response | undefined
}

export const ALL_PROVIDERS = [
  { id: 'email', enabled: true },
  { id: 'passkey', enabled: true },
  { id: 'google', enabled: false },
  { id: 'apple', enabled: false },
]

export function stubApi(over: Partial<FakeApi> = {}): FakeApi {
  const api: FakeApi = { me: null, providers: ALL_PROVIDERS, magicLinkStatus: 202, calls: [], ...over }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = String(input)
      const method = init.method ?? 'GET'
      api.calls.push({ method, url, headers: new Headers(init.headers), body: typeof init.body === 'string' ? init.body : null })
      const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
      // Like the server: lls_csrf is set on any /api response when absent.
      if (url.startsWith('/api/') && !document.cookie.includes('lls_csrf=')) document.cookie = 'lls_csrf=server-set; path=/'
      if (method === 'POST') {
        const custom = api.onPost?.(url, api)
        if (custom) return custom
        if (url === '/api/auth/magic-link') {
          const body = { 202: { status: 'sent' }, 400: { error: 'email' }, 429: { error: 'rate' }, 503: { error: 'mail' } }[api.magicLinkStatus]
          return body ? json(body, api.magicLinkStatus) : new Response(null, { status: api.magicLinkStatus })
        }
        if (url === '/api/auth/logout') {
          api.me = null
          return new Response(null, { status: 204 })
        }
        return new Response(null, { status: 404 })
      }
      if (url === '/api/me') return api.me ? json(api.me) : json({ error: 'signed_out' }, 401)
      if (url === '/api/auth/providers') return json(api.providers)
      if (url === '/api/catalogue') return json({ schools: [] })
      return new Response(null, { status: 404 })
    }),
  )
  return api
}
