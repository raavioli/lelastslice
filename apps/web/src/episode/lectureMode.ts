// How the learner reads a lecture: as pages, one beat at a time, or by scrolling the whole lecture
// (docs/specs/episode-pages.md, "Lecture page"). One choice per device, for every lecture, kept in
// localStorage under a versioned key like the windows' (lls.windows.v1). The choice is a small store so the
// switch in the Episode page and the lecture itself, and the Roadmap's video panel, all see a change at once.
import { useSyncExternalStore } from 'react'
import { safeLocalStorage } from '../storage'

export type LectureMode = 'pages' | 'scroll'

export const LECTURE_KEY = 'lls.lecture.v1'

/** A first visit opens in Scroll (founder 2026-12-22). */
export const DEFAULT_MODE: LectureMode = 'scroll'

/** The stored choice; anything missing or unreadable gives the default. */
export function loadMode(storage: Storage): LectureMode {
  try {
    const v = JSON.parse(storage.getItem(LECTURE_KEY) ?? 'null') as { v?: unknown; mode?: unknown } | null
    if (v && typeof v === 'object' && v.v === 1 && (v.mode === 'pages' || v.mode === 'scroll')) return v.mode
  } catch {
    // unreadable: the default below
  }
  return DEFAULT_MODE // rule: bad-mode-is-default
}

// The choice of a visit whose storage would not take it: it lasts until the page goes.
let visit: LectureMode | null = null
const listeners = new Set<() => void>()

/** Keeps the choice. A write that throws (storage full or refused) is swallowed and the choice lasts the visit. */
export function saveMode(mode: LectureMode, storage: Storage): void {
  try {
    storage.setItem(LECTURE_KEY, JSON.stringify({ v: 1, mode }))
    visit = null
  } catch {
    visit = mode // rule: mode-survives-full-storage
  }
  for (const l of [...listeners]) l()
}

/** For tests: forgets a choice held only for the visit. */
export function resetLectureMode(): void {
  visit = null
}

const read = (): LectureMode => visit ?? loadMode(safeLocalStorage())
const subscribe = (l: () => void) => {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === LECTURE_KEY || e.key === null) l()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

const setMode = (m: LectureMode) => saveMode(m, safeLocalStorage()) // one function for every render

/** The mode now, and a way to change it. */
export function useLectureMode(): [LectureMode, (m: LectureMode) => void] {
  const mode = useSyncExternalStore(subscribe, read, () => DEFAULT_MODE)
  return [mode, setMode]
}
