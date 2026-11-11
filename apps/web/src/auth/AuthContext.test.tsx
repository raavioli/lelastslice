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
    auth.onSignOut({ before: async () => void order.push('before'), after: async () => void order.push('after') })
    await act(() => auth.signOut())
    expect(order).toEqual(['before', 'after'])
    expect(calls).toContain('/api/auth/logout')
  })

  it('a failed logout leaves the account signed in, and the hooks are told it did not happen', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => (url === '/api/auth/logout' ? new Response(null, { status: 500 }) : new Response(JSON.stringify(me), { status: 200 }))),
    )
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    await act(async () => {})
    expect(auth.state).toEqual({ status: 'in', me })
    const before = vi.fn(async () => {})
    const after = vi.fn()
    auth.onSignOut({ before, after })
    await act(async () => {
      await expect(auth.signOut()).rejects.toThrow()
    })
    expect(before).toHaveBeenCalledTimes(1)
    expect(after).toHaveBeenCalledTimes(1)
    expect(after).toHaveBeenCalledWith(false)
    expect(auth.state).toEqual({ status: 'in', me })
  })

  it('tells the hooks the sign out happened when logout succeeds', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    const after = vi.fn(async () => {})
    auth.onSignOut({ before: async () => {}, after })
    await act(() => auth.signOut())
    expect(after).toHaveBeenCalledWith(true)
  })

  it('waits for every hook\'s after step before the state goes out and signingOut clears', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    await act(async () => {})
    expect(auth.state.status).toBe('in')
    let finish!: () => void
    auth.onSignOut({ before: async () => {}, after: () => new Promise<void>((r) => (finish = r)) })
    let done = false
    await act(async () => {
      void auth.signOut().then(() => (done = true))
      await vi.advanceTimersByTimeAsync(100)
    })
    expect(calls).toContain('/api/auth/logout') // the logout has happened...
    expect(auth.state.status).toBe('in') // ...but the learner is not shown as signed out yet
    expect(auth.signingOut).toBe(true)
    expect(done).toBe(false)
    await act(async () => finish())
    expect(auth.state.status).toBe('out')
    expect(auth.signingOut).toBe(false)
    expect(done).toBe(true)
  })

  it('a /api/me answer that was asked for before the sign out and lands during the after phase does not set the state', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    await act(async () => {})
    expect(auth.state.status).toBe('in')
    let late!: (r: Response) => void
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => (url === '/api/auth/logout' ? Promise.resolve(new Response(null, { status: 204 })) : new Promise<Response>((r) => (late = r)))),
    )
    let finish!: () => void
    auth.onSignOut({ before: async () => {}, after: () => new Promise<void>((r) => (finish = r)) })
    let refreshed!: Promise<void>
    act(() => {
      refreshed = auth.refresh()
    })
    await act(async () => {
      void auth.signOut()
      await vi.advanceTimersByTimeAsync(100) // logout has resolved; the after phase is waiting
    })
    await act(async () => {
      late(new Response('{"error":"signed_out"}', { status: 401 }))
      await refreshed
    })
    expect(auth.state.status).toBe('in') // the stale answer did not pre-empt the clearing
    await act(async () => finish())
    expect(auth.state.status).toBe('out')
  })

  it('does not wait for an after step that hangs for more than about five seconds', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    await act(async () => {})
    auth.onSignOut({ before: async () => {}, after: () => new Promise<void>(() => {}) })
    let done = false
    await act(async () => {
      void auth.signOut().then(() => (done = true))
      await vi.advanceTimersByTimeAsync(4000)
    })
    expect(done).toBe(false)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500)
    })
    expect(done).toBe(true)
    expect(auth.state.status).toBe('out')
    expect(auth.signingOut).toBe(false)
  })

  it('a logout request that hangs counts as a failed logout: still signed in, the hooks told it did not happen', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) =>
        url === '/api/auth/logout'
          ? new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
          : Promise.resolve(new Response(JSON.stringify(me), { status: 200 })),
      ),
    )
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    await act(async () => {})
    const after = vi.fn(async () => {})
    auth.onSignOut({ before: async () => {}, after })
    let failed: unknown
    await act(async () => {
      void auth.signOut().catch((e) => (failed = e))
      await vi.advanceTimersByTimeAsync(5500)
    })
    expect(failed).toBeDefined()
    expect(after).toHaveBeenCalledWith(false)
    expect(auth.state.status).toBe('in')
    expect(auth.signingOut).toBe(false)
  })

  it('a hook that hangs cannot block sign out for more than about five seconds, and its after step still runs', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    let after = 0
    let afterArg: boolean | undefined
    let signal: AbortSignal | undefined
    auth.onSignOut({
      before: (sig) => {
        signal = sig
        return new Promise<void>(() => {})
      },
      after: async (signedOut) => {
        after++
        afterArg = signedOut
      },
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
    expect(afterArg).toBe(true) // the logout itself succeeded
    expect(signal?.aborted).toBe(true) // the hook is told to stand down
  })

  it('the signal stays unaborted while the hook finishes in time', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    let signal: AbortSignal | undefined
    auth.onSignOut({ before: async (sig) => void (signal = sig), after: async () => {} })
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
      after: async () => {},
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

describe('refresh', () => {
  it('does not put an account back after a sign out that happened while /api/me was in flight', async () => {
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    await act(async () => {})
    expect(auth.state).toEqual({ status: 'in', me })
    let answer!: (r: Response) => void
    vi.stubGlobal('fetch', vi.fn((url: string) => (url === '/api/auth/logout' ? Promise.resolve(new Response(null, { status: 204 })) : new Promise<Response>((r) => (answer = r)))))
    let refreshed!: Promise<void>
    act(() => {
      refreshed = auth.refresh()
    })
    await act(() => auth.signOut())
    expect(auth.state).toEqual({ status: 'out' })
    await act(async () => {
      answer(new Response(JSON.stringify(me), { status: 200 }))
      await refreshed
    })
    expect(auth.state).toEqual({ status: 'out' })
  })

  it('still applies its answer when nothing changed meanwhile (negative control)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"signed_out"}', { status: 401 })))
    render(
      <AuthProvider>
        <Grab />
      </AuthProvider>,
    )
    act(() => auth.signIn(me))
    await act(() => auth.refresh())
    expect(auth.state).toEqual({ status: 'out' })
  })
})
