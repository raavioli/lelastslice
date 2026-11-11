import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getMe, logout, type Me } from './client'

// loading: /api/me has not answered yet. out: 401, or an answer we could not
// read (the header then offers Sign in). in: the account.
export type AuthState = { status: 'loading' } | { status: 'out' } | { status: 'in'; me: Me }
/**
 * `before` runs ahead of an explicit sign out ending the session; sign out
 * waits for it for at most SIGN_OUT_WAIT_MS, so a hung request cannot trap
 * the learner signed in. When the wait runs out the `signal` is aborted: the
 * hook must then do nothing more that changes state. `after` runs once the logout request is over,
 * whatever happened; `signedOut` is true only if the server ended the session,
 * so a hook clears local state only then. Sign out waits for every `after` (again for at most
 * SIGN_OUT_WAIT_MS) before it reports the learner as signed out, so normally the old
 * account's rows are gone by then. Two exceptions: a hook may keep rows it cannot yet
 * push (an offline sign out), and a clear slower than the wait is not waited for.
 */
export type SignOutHook = { before: (signal: AbortSignal) => Promise<void>; after: (signedOut: boolean) => Promise<void> }
export const SIGN_OUT_WAIT_MS = 5000
export type Auth = {
  state: AuthState
  refresh: () => Promise<void>
  signIn: (me: Me) => void
  signOut: () => Promise<void>
  /** True from the start of an explicit sign out until its attempt is over. */
  signingOut: boolean
  /** Run `hook` before an explicit sign out ends the session (never on a mere failed /api/me); returns its unregister. */
  onSignOut: (hook: SignOutHook) => () => void
}

// Without a provider (the root error page) nobody is known to be signed in.
const Ctx = createContext<Auth>({ state: { status: 'out' }, refresh: async () => {}, signIn: () => {}, signOut: async () => {}, signingOut: false, onSignOut: () => () => {} })

export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const [signingOut, setSigningOut] = useState(false)

  // Counts the account changes made here; a /api/me answer is stale once one
  // has happened since it was asked for, however late it lands.
  const changes = useRef(0)
  const refresh = useCallback(async () => {
    const seen = changes.current
    const fresh = () => changes.current === seen
    try {
      const me = await getMe()
      if (fresh()) setState(me ? { status: 'in', me } : { status: 'out' })
    } catch {
      if (fresh()) setState({ status: 'out' })
    }
  }, [])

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
      let signedOut = false
      setSigningOut(true)
      let failure: { error: unknown } | null = null
      try {
        const timeout = new Promise<void>((r) => {
          timer = setTimeout(() => {
            stop.abort()
            r()
          }, SIGN_OUT_WAIT_MS)
        })
        await Promise.race([Promise.all(run.map((h) => h.before(stop.signal).catch(() => {}))), timeout])
        await logout()
        signedOut = true
        changes.current++ // any /api/me asked for before this is stale from now on, even while the after phase runs
      } catch (error) {
        failure = { error }
      }
      try {
        clearTimeout(timer)
        let afterTimer: ReturnType<typeof setTimeout> | undefined
        const afterTimeout = new Promise<void>((r) => (afterTimer = setTimeout(r, SIGN_OUT_WAIT_MS)))
        await Promise.race([Promise.all(run.map((h) => Promise.resolve().then(() => h.after(signedOut)).catch(() => {}))), afterTimeout])
        clearTimeout(afterTimer)
        if (signedOut) {
          setState({ status: 'out' })
        }
      } finally {
        setSigningOut(false)
        inFlight.current = null
      }
      if (failure) throw failure.error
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

  const value = useMemo(() => ({ state, refresh, signIn, signOut, signingOut, onSignOut }), [state, refresh, signIn, signOut, signingOut, onSignOut])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
