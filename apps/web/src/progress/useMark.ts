// The one way a button marks progress: as the signed in account (so the store can refuse a
// mark the device no longer belongs to), asking /api/me again when it does refuse, and off
// while a sign out is under way (a mark then would stop the clearing).
import { useAuth } from '../auth/AuthContext'
import type { Part } from './merge'
import { useProgressReady, useProgressStore } from './ProgressProvider'
import { StaleSessionError } from './store'

export function useMark() {
  const store = useProgressStore()
  const ready = useProgressReady()
  const { state, refresh, signingOut } = useAuth()
  const userId = state.status === 'in' ? state.me.id : undefined
  return {
    /** False while the store may hold another account's rows or a sign out is running. */
    canMark: ready && !signingOut,
    mark: (course: string, episode: string, part: Part) =>
      store.mark(course, episode, part, new Date(), userId).catch((e) => {
        // This tab's idea of who is signed in is out of date: find out now.
        if (e instanceof StaleSessionError) void refresh()
        throw e
      }),
  }
}
