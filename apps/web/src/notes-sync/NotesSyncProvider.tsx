// Holds the device's notes store for the whole app (the layout wraps every route, the demo and the 404 page too) and,
// while a learner is signed in, keeps it level with the server: on sign in, after a local change, when the tab
// regains focus or the network returns, and every minute. An explicit sign out does a last push and then wipes the
// device copy (decision-10). See backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md. Same shape as progress/ProgressProvider.tsx.
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { createNotesStore, LEGACY_NOTES_KEY, NOTES_KEY, type NotesStore } from '../notesStore'
import { useProgressStore, type AuthView } from '../progress/ProgressProvider'
import { createSyncRunner } from '../progress/sync'
import { StaleSessionError } from '../progress/store'
import { safeLocalStorage } from '../storage'
import { afterSignOut, clearNotesForSignOut, lastSync } from './signOut'
import { DeviceClearedError, syncNotes } from './sync'

const Ctx = createContext<NotesStore | null>(null)
// Outside a provider (a window tested alone) there is no account, so the notes are open.
const ReadyCtx = createContext<{ ready: boolean; owner: string | null }>({ ready: true, owner: null })

const EVERY_MS = 60_000
const AFTER_CHANGE_MS = 300

/** The store from the nearest provider (outside one, a private one, as the windows are tested alone). */
export function useNotesStore(): NotesStore | null {
  return useContext(Ctx)
}

/**
 * Whether the device's notes may be shown and added to (doc-7 section 5). Signed out they are open, whoever owns the
 * device (decision-10). A device nobody owns is open too, signed in or still loading (unlike progressReady): its notes
 * go up to the account that signs in and no wipe follows a null owner. A device with an owner is open only to that
 * account: while the session is loading, or another account is signed in and its sync has not yet passed the owner
 * check and wiped them, the notes may be another account's, and a note written then would be wiped too.
 */
export function notesReady(auth: AuthView, owner: string | null): boolean {
  if (auth.status === 'out') return true // rule: notes-open-signed-out
  if (owner === null) return true // rule: unowned-notes-are-open
  if (auth.status !== 'in' || owner !== auth.userId) return false // rule: owned-notes-need-their-account
  return true
}

/** False while the notes store holds, or may hold, another account's notes; see notesReady. */
export function useNotesReady(): boolean {
  return useContext(ReadyCtx).ready
}

/** The account the device's notes belong to now (null: nobody); the Notes window empties its unsent words when that account goes. */
export function useNotesOwner(): string | null {
  return useContext(ReadyCtx).owner
}

export function NotesSyncProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createNotesStore(safeLocalStorage()))
  const { state, refresh, onSignOut } = useAuth()
  // One device id for notes and progress: a device is one install.
  const progress = useProgressStore()
  const userId = state.status === 'in' ? state.me.id : null
  const owner = useSyncExternalStore(store.subscribeOwner, () => store.meta().owner)
  const ready = notesReady(state.status === 'in' ? { status: 'in', userId: state.me.id } : { status: state.status }, owner)
  const gate = useMemo(() => ({ ready, owner }), [ready, owner])

  // Another tab saved or wiped its notes: take that, so nothing here writes over it. The campus windows listen too;
  // the demo and the 404 page have no windows, and a wipe must reach them.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === NOTES_KEY || e.key === LEGACY_NOTES_KEY || e.key === null) store.reload()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [store])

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
          return syncNotes(store, u, (id) => progress.deviceId(id), undefined, { alive: () => mounted.current && generation.current === started })
        },
        (e) => {
          // The cookie and our idea of who is signed in disagree: ask again. Any other failure (offline, a refused
          // push) leaves the notes pending for the next run, as the progress provider does.
          // A run ended because another tab cleared the device (its sign out) means the same: this tab's account is stale.
          if (e instanceof StaleSessionError || e instanceof DeviceClearedError) void refresh() // rule: cleared-device-refreshes-session
        },
      ),
    [store, progress, refresh],
  )

  useEffect(() => {
    if (userId === null) return
    const run = () => void runner.request(userId)
    run()
    let timer: ReturnType<typeof setTimeout> | undefined
    const off = store.subscribe(() => {
      clearTimeout(timer)
      timer = setTimeout(run, AFTER_CHANGE_MS)
    })
    const interval = setInterval(run, EVERY_MS)
    window.addEventListener('focus', run)
    window.addEventListener('online', run)
    return () => {
      runner.cancel()
      off()
      clearTimeout(timer)
      clearInterval(interval)
      window.removeEventListener('focus', run)
      window.removeEventListener('online', run)
    }
  }, [store, runner, userId])

  // An explicit sign out, here and not in the campus, so it runs on every route.
  useEffect(
    () =>
      onSignOut({
        before: (signal) =>
          lastSync({
            userId,
            signal,
            pause: () => runner.pause(),
            sync: (u) => syncNotes(store, u, (id) => progress.deviceId(id), undefined, { alive: () => !signal.aborted }),
          }),
        after: (signedOut) => {
          if (signedOut) generation.current++
          return afterSignOut(signedOut, { userId, clear: async (u) => clearNotesForSignOut(store, u), resume: () => runner.resume() })
        },
      }),
    [store, progress, runner, userId, onSignOut],
  )

  return (
    <Ctx.Provider value={store}>
      <ReadyCtx.Provider value={gate}>{children}</ReadyCtx.Provider>
    </Ctx.Provider>
  )
}
