import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@simplewebauthn/browser', () => ({
  startRegistration: vi.fn(),
  startAuthentication: vi.fn(),
  browserSupportsWebAuthn: vi.fn(() => true),
}))

import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { REQUEST_TIMEOUT_MS } from './client'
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

describe('the passkey requests on a hung network', () => {
  const hang = (_url: string, init?: RequestInit) => new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)))
  const hungBody = async (_url: string, init?: RequestInit) =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode('{"challenge":'))
          init?.signal?.addEventListener('abort', () => c.error(init.signal!.reason))
        },
      }),
      { status: 200 },
    )
  const track = <T,>(p: Promise<T>) => {
    const state: { settled: boolean; error?: { name: string } } = { settled: false }
    p.then(
      () => (state.settled = true),
      (e) => ((state.settled = true), (state.error = e as { name: string })),
    )
    return state
  }
  const withClock = async (run: () => Promise<void>) => {
    vi.useFakeTimers()
    try {
      await run()
    } finally {
      vi.useRealTimers()
    }
  }
  const pendingThenTimedOut = async (s: { settled: boolean; error?: { name: string } }) => {
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 100)
    expect(s.settled).toBe(false)
    await vi.advanceTimersByTimeAsync(200)
    expect(s.settled).toBe(true)
    expect(s.error?.name).toBe('TimeoutError')
  }

  const ceremonies = [
    { name: 'registerPasskey', run: registerPasskey, prompt: startRegistration, finish: 201, tag: 'register' },
    { name: 'loginWithPasskey', run: loginWithPasskey, prompt: startAuthentication, finish: 200, tag: 'login' },
  ] as const

  for (const c of ceremonies) {
    it(`${c.name} gives up on a hung start, and never opens the prompt`, () =>
      withClock(async () => {
        fetchMock.mockImplementation(hang)
        const s = track(c.run())
        await pendingThenTimedOut(s)
        expect(c.prompt).not.toHaveBeenCalled() // rule: passkey-register-start-times-out, passkey-login-start-times-out
      }))
    it(`${c.name} gives up on a start body that never finishes`, () =>
      withClock(async () => {
        fetchMock.mockImplementation(hungBody)
        const s = track(c.run())
        await pendingThenTimedOut(s)
        expect(c.prompt).not.toHaveBeenCalled()
      }))
    it(`${c.name} gives up on a hung finish`, () =>
      withClock(async () => {
        fetchMock.mockResolvedValueOnce(json(opts)).mockImplementation(hang)
        vi.mocked(c.prompt).mockResolvedValue(cred as never)
        const s = track(c.run())
        await pendingThenTimedOut(s)
        expect(post(1).url).toBe(`/api/auth/passkey/${c.tag}/finish`) // rule: passkey-register-finish-times-out, passkey-login-finish-times-out
      }))
    it(`${c.name} waits for the person as long as it takes`, () =>
      withClock(async () => {
        // Like a real fetch: a request made on a signal that has already given up rejects.
        const finish = (_url: string, init?: RequestInit) => (init?.signal?.aborted ? Promise.reject(init.signal.reason) : Promise.resolve(empty(c.finish)))
        fetchMock.mockResolvedValueOnce(json(opts)).mockImplementationOnce(finish)
        vi.mocked(c.prompt).mockImplementation((() => new Promise((resolve) => setTimeout(() => resolve(cred), 3_600_000))) as never)
        const s = track(c.run())
        await vi.advanceTimersByTimeAsync(3_600_100)
        expect(s.settled).toBe(true)
        expect(s.error).toBeUndefined() // rule: passkey-register-prompt-is-never-timed, passkey-login-prompt-is-never-timed
        expect((post(0).init.signal as AbortSignal).aborted).toBe(false)
        expect(post(1).init.body).toBe(JSON.stringify(cred))
        expect(vi.getTimerCount()).toBe(0)
      }))
  }
})
