import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getMe, logout, type Me } from './client'

// loading: /api/me has not answered yet. out: 401, or an answer we could not
// read (the header then offers Sign in). in: the account.
export type AuthState = { status: 'loading' } | { status: 'out' } | { status: 'in'; me: Me }
/**
 * `before` runs ahead of an explicit sign out ending the session; sign out
 * waits for it for at most SIGN_OUT_WAIT_MS, so a hung request cannot trap
 * the learner signed in. When the wait runs out the `signal` is aborted: the
 * hook must then do nothing more that changes state. `after` runs once the attempt to sign out is over,
 * whatever happened.
 */
export type SignOutHook = { before: (signal: AbortSignal) => Promise<void>; after: () => void }
export const SIGN_OUT_WAIT_MS = 5000
export type Auth = {
  state: AuthState
  refresh: () => Promise<void>
  signIn: (me: Me) => void
  signOut: () => Promise<void>
  /** Run `hook` before an explicit sign out ends the session (never on a mere failed /api/me); returns its unregister. */
  onSignOut: (hook: SignOutHook) => () => void
}

// Without a provider (the root error page) nobody is known to be signed in.
const Ctx = createContext<Auth>({ state: { status: 'out' }, refresh: async () => {}, signIn: () => {}, signOut: async () => {}, onSignOut: () => () => {} })

export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  const refresh = useCallback(async () => {
    try {
      const me = await getMe()
      setState(me ? { status: 'in', me } : { status: 'out' })
    } catch {
      setState({ status: 'out' })
    }
  }, [])

  // Counts the account changes made here; the page-load /api/me answer is
  // stale once one has happened, however late it lands.
  const changes = useRef(0)
  const signIn = useCallback((me: Me) => {
    changes.current++
    setState({ status: 'in', me })
  }, [])

  const hooks = useRef(new Set<SignOutHook>())
  const onSignOut = useCallback((hook: SignOutHook) => {
    hooks.current.add(hook)
    return () => void hooks.current.delete(hook)
  }, [])

  const inFlight = useRef<Promise<void> | null>(null)
  const signOut = useCallback(() => {
    // A second request while one is running joins it: the hooks and the logout run once.
    inFlight.current ??= (async () => {
      const run = [...hooks.current]
      const stop = new AbortController()
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const timeout = new Promise<void>((r) => {
          timer = setTimeout(() => {
            stop.abort()
            r()
          }, SIGN_OUT_WAIT_MS)
        })
        await Promise.race([Promise.all(run.map((h) => h.before(stop.signal).catch(() => {}))), timeout])
        await logout()
        changes.current++
        setState({ status: 'out' })
      } finally {
        clearTimeout(timer)
        run.forEach((h) => h.after())
        inFlight.current = null
      }
    })()
    return inFlight.current
  }, [])

  useEffect(() => {
    let live = true
    const seen = changes.current
    const fresh = () => live && changes.current === seen
    getMe().then(
      (me) => fresh() && setState(me ? { status: 'in', me } : { status: 'out' }),
      () => fresh() && setState({ status: 'out' }),
    )
    return () => {
      live = false
    }
  }, [])

  const value = useMemo(() => ({ state, refresh, signIn, signOut, onSignOut }), [state, refresh, signIn, signOut, onSignOut])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
