import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe, logout, type Me } from './client'

// loading: /api/me has not answered yet. out: 401, or an answer we could not
// read (the header then offers Sign in). in: the account.
export type AuthState = { status: 'loading' } | { status: 'out' } | { status: 'in'; me: Me }
export type Auth = { state: AuthState; refresh: () => Promise<void>; signIn: (me: Me) => void; signOut: () => Promise<void> }

// Without a provider (the root error page) nobody is known to be signed in.
const Ctx = createContext<Auth>({ state: { status: 'out' }, refresh: async () => {}, signIn: () => {}, signOut: async () => {} })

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

  const signIn = useCallback((me: Me) => setState({ status: 'in', me }), [])

  const signOut = useCallback(async () => {
    await logout()
    setState({ status: 'out' })
  }, [])

  useEffect(() => {
    let live = true
    getMe().then(
      (me) => live && setState(me ? { status: 'in', me } : { status: 'out' }),
      () => live && setState({ status: 'out' }),
    )
    return () => {
      live = false
    }
  }, [])

  const value = useMemo(() => ({ state, refresh, signIn, signOut }), [state, refresh, signIn, signOut])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
