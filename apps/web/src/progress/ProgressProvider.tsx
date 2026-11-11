// Holds the device's progress store for the app and, while a learner is signed
// in, keeps it level with the server: on sign in, after a local mark, when the
// tab regains focus or the network returns, and every minute. Signed out, no mark
// is saved (the store refuses it; decision-7). See docs/specs/synced-progress.md.
//
// Only an explicit sign out clears the device: AuthContext also says "out"
// when /api/me fails for a moment or the session expires, and neither may
// wipe unpushed progress.
import { createContext, useContext, useEffect, useRef, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { createProgressStore, type ProgressStore, type Snapshot } from './store'
import { afterSignOut, lastSync } from './signOut'
import { createSyncRunner, StaleSessionError, syncForUser } from './sync'

type Value = { store: ProgressStore; ready: boolean }
const Ctx = createContext<Value | null>(null)

const EVERY_MS = 60_000
const AFTER_MARK_MS = 300

export type AuthView = { status: 'loading' } | { status: 'out' } | { status: 'in'; userId: string }

/**
 * Whether the device's progress may be shown and added to. Signed out there
 * is nothing to show and a mark is refused by the store, so the buttons stay
 * usable to show the sign in prompt. Signed in it must first belong to that account: until the
 * store has adopted the signed in user it may still hold another account's
 * rows, and a mark made then would be lost or sent to the wrong account.
 */
export function progressReady(auth: AuthView, owner: string | null, loaded: boolean): boolean {
  if (auth.status === 'out') return true
  if (auth.status === 'loading') return false
  return loaded && owner === auth.userId
}

/** The store from the nearest provider (outside one, a private one). */
export function useProgressStore(): ProgressStore {
  const provided = useContext(Ctx)
  const [own] = useState(() => (provided ? null : createProgressStore()))
  return provided?.store ?? own!
}

/** False while the store may hold another account's rows; see progressReady. */
export function useProgressReady(): boolean {
  return useContext(Ctx)?.ready ?? true
}

/** Re-renders when any episode's progress changes. Empty until the store is ready. */
export function useProgress(store: ProgressStore): Snapshot {
  const snap = useSyncExternalStore(store.subscribe, store.snapshot)
  return useProgressReady() ? snap : EMPTY
}
const EMPTY: Snapshot = {}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createProgressStore())
  const { state, refresh, onSignOut } = useAuth()
  const userId = state.status === 'in' ? state.me.id : null
  const owner = useSyncExternalStore(store.subscribe, store.ownerNow)
  const loaded = useSyncExternalStore(store.subscribe, store.isLoaded)
  const ready = progressReady(state.status === 'in' ? { status: 'in', userId: state.me.id } : { status: state.status }, owner, loaded)

  // False once the provider is unmounted: a sync still in flight then sends nothing more.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // Bumped when a sign out has ended the session and is about to clear the device.
  const generation = useRef(0)

  const runner = useMemo(
    () =>
      createSyncRunner(
        (u) => {
          const started = generation.current
          // A run that began before a sign out cleared the device is dead for good, however late its answers land.
          return syncForUser(store, u, undefined, { alive: () => mounted.current && generation.current === started })
        },
        (e) => {
          // The cookie and our idea of who is signed in disagree: ask again.
          if (e instanceof StaleSessionError) void refresh()
        },
      ),
    [store, refresh],
  )

  useEffect(() => {
    if (userId === null) return
    // Adopt at once, so the window is usable as soon as the store is this account's.
    store.adoptUser(userId).catch(() => {})
    const run = () => void runner.request(userId)
    run()
    let timer: ReturnType<typeof setTimeout> | undefined
    const offLocal = store.subscribeLocal(() => {
      clearTimeout(timer)
      timer = setTimeout(run, AFTER_MARK_MS)
    })
    const interval = setInterval(run, EVERY_MS)
    window.addEventListener('focus', run)
    window.addEventListener('online', run)
    return () => {
      runner.cancel()
      offLocal()
      clearTimeout(timer)
      clearInterval(interval)
      window.removeEventListener('focus', run)
      window.removeEventListener('online', run)
    }
  }, [store, runner, userId])

  // An explicit sign out: one last push while the session still exists; the
  // clearing waits for the logout to succeed (after(true)). The runner is
  // paused first, so the last sync and the clearing are the only things touching the store.
  useEffect(
    () =>
      onSignOut({
        before: (signal) =>
          lastSync({
            userId,
            signal,
            pause: () => runner.pause(),
            sync: (u) => syncForUser(store, u, undefined, { alive: () => !signal.aborted }),
          }),
        after: (signedOut) => {
          if (signedOut) generation.current++
          return afterSignOut(signedOut, { userId, clear: (u) => store.clearForSignOut(u), resume: () => runner.resume() })
        },
      }),
    [store, runner, userId, onSignOut],
  )

  const value = useMemo(() => ({ store, ready }), [store, ready])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
