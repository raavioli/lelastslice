import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@simplewebauthn/browser', () => ({
  startRegistration: vi.fn(),
  startAuthentication: vi.fn(),
  browserSupportsWebAuthn: vi.fn(() => true),
}))

import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { loginWithPasskey, passkeyFailure, passkeysSupported, registerPasskey } from './webauthn'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const empty = (status: number) => new Response(null, { status })
let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  document.cookie = 'lls_csrf=tok; path=/'
  vi.mocked(startRegistration).mockReset()
  vi.mocked(startAuthentication).mockReset()
})
afterEach(() => {
  document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  vi.unstubAllGlobals()
})

const opts = { challenge: 'abc', rp: { name: 'Le Last Slice' } }
const cred = { id: 'cid', rawId: 'cid', type: 'public-key', response: {}, clientExtensionResults: {} }
const post = (i: number) => {
  const [url, init] = fetchMock.mock.calls[i] as [string, RequestInit]
  return { url, init, headers: new Headers(init.headers) }
}

describe('registerPasskey', () => {
  it('starts, runs the browser ceremony on the options, then finishes with the credential', async () => {
    fetchMock.mockResolvedValueOnce(json(opts)).mockResolvedValueOnce(empty(201))
    vi.mocked(startRegistration).mockResolvedValue(cred as never)
    await registerPasskey()
    expect(post(0).url).toBe('/api/auth/passkey/register/start')
    expect(startRegistration).toHaveBeenCalledWith({ optionsJSON: opts })
    expect(post(1).url).toBe('/api/auth/passkey/register/finish')
    expect(post(1).init.body).toBe(JSON.stringify(cred))
  })
  it('sends the CSRF header on both POSTs', async () => {
    fetchMock.mockResolvedValueOnce(json(opts)).mockResolvedValueOnce(empty(201))
    vi.mocked(startRegistration).mockResolvedValue(cred as never)
    await registerPasskey()
    for (const i of [0, 1]) {
      expect(post(i).init.method).toBe('POST')
      expect(post(i).headers.get('X-CSRF-Token')).toBe('tok')
      expect(post(i).init.credentials).toBe('same-origin')
    }
  })
  it('throws when start is refused, and never opens the ceremony', async () => {
    fetchMock.mockResolvedValueOnce(empty(401))
    await expect(registerPasskey()).rejects.toThrow(/401/)
    expect(startRegistration).not.toHaveBeenCalled()
  })
  it('throws when finish is not a 201', async () => {
    fetchMock.mockResolvedValueOnce(json(opts)).mockResolvedValueOnce(empty(400))
    vi.mocked(startRegistration).mockResolvedValue(cred as never)
    await expect(registerPasskey()).rejects.toThrow(/400/)
  })
  it('does not call finish when the person cancels the ceremony', async () => {
    fetchMock.mockResolvedValueOnce(json(opts))
    vi.mocked(startRegistration).mockRejectedValue(Object.assign(new Error('x'), { name: 'NotAllowedError' }))
    await expect(registerPasskey()).rejects.toThrow()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('loginWithPasskey', () => {
  it('starts with an empty object, runs the ceremony, finishes expecting 200', async () => {
    fetchMock.mockResolvedValueOnce(json(opts)).mockResolvedValueOnce(empty(200))
    vi.mocked(startAuthentication).mockResolvedValue(cred as never)
    await loginWithPasskey()
    expect(post(0).url).toBe('/api/auth/passkey/login/start')
    expect(post(0).init.body).toBe('{}')
    expect(startAuthentication).toHaveBeenCalledWith({ optionsJSON: opts })
    expect(post(1).url).toBe('/api/auth/passkey/login/finish')
    expect(post(1).init.body).toBe(JSON.stringify(cred))
    for (const i of [0, 1]) expect(post(i).headers.get('X-CSRF-Token')).toBe('tok')
  })
  it('throws when finish is refused', async () => {
    fetchMock.mockResolvedValueOnce(json(opts)).mockResolvedValueOnce(empty(401))
    vi.mocked(startAuthentication).mockResolvedValue(cred as never)
    await expect(loginWithPasskey()).rejects.toThrow(/401/)
  })
})

describe('passkeyFailure', () => {
  it('calls a dismissed prompt cancelled, a missing API unsupported, anything else failed', () => {
    expect(passkeyFailure(Object.assign(new Error('x'), { name: 'NotAllowedError' }))).toBe('cancelled')
    expect(passkeyFailure(Object.assign(new Error('x'), { name: 'AbortError' }))).toBe('cancelled')
    expect(passkeyFailure(new Error('WebAuthn is not supported in this browser'))).toBe('unsupported')
    expect(passkeyFailure(new Error('boom'))).toBe('failed')
    expect(passkeyFailure('weird')).toBe('failed')
  })
  it('calls a refused start (429) rate, so the page can say why', async () => {
    fetchMock.mockResolvedValueOnce(empty(429))
    const e = await loginWithPasskey().catch((err: unknown) => err)
    expect(passkeyFailure(e)).toBe('rate')
    fetchMock.mockResolvedValueOnce(empty(500))
    expect(passkeyFailure(await loginWithPasskey().catch((err: unknown) => err))).toBe('failed')
  })
  it('reports support from the browser', () => {
    expect(passkeysSupported()).toBe(true)
    vi.mocked(browserSupportsWebAuthn).mockReturnValueOnce(false)
    expect(passkeysSupported()).toBe(false)
  })
})
