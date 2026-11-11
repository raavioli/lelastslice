import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth, type Auth } from './AuthContext'

let auth: Auth
function Grab() {
  auth = useAuth()
  return null
}

const me = { id: 'u1', email: 'a@example.com', displayName: 'A', roles: ['learner'], identities: [] }
let calls: string[]

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  calls = []
  document.cookie = 'lls_csrf=tok; path=/'
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      calls.push(url)
      if (url === '/api/auth/logout') return new Response(null, { status: 204 })
      return new Response(JSON.stringify(me), { status: 200 })
    }),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.cookie = 'lls_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
})

describe('signOut hooks', () => {
  it('run before the session ends, and their after step runs once it has', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    const order: string[] = []
    auth.onSignOut({ before: async () => void order.push('before'), after: () => void order.push('after') })
    await act(() => auth.signOut())
    expect(order).toEqual(['before', 'after'])
    expect(calls).toContain('/api/auth/logout')
  })

  it('a hook that hangs cannot block sign out for more than about five seconds, and its after step still runs', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    let after = 0
    let signal: AbortSignal | undefined
    auth.onSignOut({
      before: (sig) => {
        signal = sig
        return new Promise<void>(() => {})
      },
      after: () => void after++,
    })
    let done = false
    // Not inside its own act: an act left open while the next one starts is what React warns about.
    const p = auth.signOut().then(() => void (done = true))
    await act(() => vi.advanceTimersByTimeAsync(4000))
    expect(done).toBe(false)
    expect(calls).not.toContain('/api/auth/logout')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500)
      await p
    })
    expect(done).toBe(true)
    expect(calls).toContain('/api/auth/logout')
    expect(after).toBe(1)
    expect(signal?.aborted).toBe(true) // the hook is told to stand down
  })

  it('the signal stays unaborted while the hook finishes in time', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    let signal: AbortSignal | undefined
    auth.onSignOut({ before: async (sig) => void (signal = sig), after: () => {} })
    await act(() => auth.signOut())
    expect(signal?.aborted).toBe(false)
  })

  it('a second sign out while one is in flight shares it: one run of the hooks, one logout', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    let before = 0
    let release!: () => void
    auth.onSignOut({
      before: () => {
        before++
        return new Promise<void>((r) => (release = r))
      },
      after: () => {},
    })
    let first!: Promise<void>
    let second!: Promise<void>
    await act(async () => {
      first = auth.signOut()
      second = auth.signOut()
      await Promise.resolve()
    })
    release()
    await act(async () => {
      await Promise.all([first, second])
    })
    expect(before).toBe(1)
    expect(calls.filter((c) => c === '/api/auth/logout')).toHaveLength(1)
  })
})

describe('the first /api/me answer', () => {
  it('never overwrites an account the learner has signed in with since (a slow 401 lands late)', async () => {
    let answer!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => (answer = r))))
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    act(() => auth.signIn(me))
    expect(auth.state).toEqual({ status: 'in', me })
    await act(async () => answer(new Response('{"error":"signed_out"}', { status: 401 })))
    expect(auth.state).toEqual({ status: 'in', me })
  })

  it('still settles to out when nobody signed in meanwhile (negative control)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"signed_out"}', { status: 401 })))
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    await act(async () => {})
    expect(auth.state).toEqual({ status: 'out' })
  })
})
