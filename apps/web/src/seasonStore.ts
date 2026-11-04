// The one source of truth for which season each course shows: the Course
// window picks, the classroom desks read. Seasons are 0 based; a course
// nobody has picked for shows Season 1.
import { createContext, useContext, useState, useSyncExternalStore } from 'react'

export type SeasonSnapshot = Readonly<Record<string, number>>

export type SeasonStore = {
  get: (courseId: string) => number
  set: (courseId: string, season: number) => void
  snapshot: () => SeasonSnapshot
  subscribe: (fn: () => void) => () => void
}

export function createSeasonStore(): SeasonStore {
  let snap: SeasonSnapshot = {}
  const subs = new Set<() => void>()
  return {
    get: (id) => snap[id] ?? 0,
    set(id, season) {
      if (!Number.isInteger(season) || season < 0 || (snap[id] ?? 0) === season) return
      snap = { ...snap, [id]: season }
      subs.forEach((f) => f())
    },
    snapshot: () => snap,
    subscribe(fn) {
      subs.add(fn)
      return () => void subs.delete(fn)
    },
  }
}

export const SeasonContext = createContext<SeasonStore | null>(null)

/** The store from the nearest provider, or a private one when there is none (a campus on its own). */
export function useSeasonStore(): SeasonStore {
  const provided = useContext(SeasonContext)
  const [own] = useState(createSeasonStore)
  return provided ?? own
}

/** Re-renders when any course's selected season changes. */
export function useSeasons(store: SeasonStore): SeasonSnapshot {
  return useSyncExternalStore(store.subscribe, store.snapshot)
}
