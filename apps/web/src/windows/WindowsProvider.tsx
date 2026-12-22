// Holds the window manager's state for the campus: which windows are open and
// where, kept in step with the address bar and with localStorage.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, type NavigateOptions } from 'react-router'
import type { Catalogue } from '../catalogue'
import type { WindowRequest } from '../iso/IsoCampus'
import { useNotesStore } from '../notes-sync/NotesSyncProvider'
import { createNotesStore, LEGACY_NOTES_KEY, NOTES_KEY, type NotesStore } from '../notesStore'
import { safeLocalStorage } from '../storage'
import { fetchRoadmap, type Roadmap } from '../roadmap'
import { useSeasonStore, type SeasonStore } from '../seasonStore'
import { allCourses } from './courses'
import type { Rect, Size } from './geometry'
import { addressOf, addressShows, frontmost, loadState, reduce, refill, sameEpisode, sameTest, saveState, WIN_IDS, windowAt, type Action, type EpisodeAt, type TestAt, type WindowsState, type WinId } from './store'

/** Below this width windows become full height sheets switched with tabs. */
export const SHEET_BELOW = 640

export type WindowsApi = {
  state: WindowsState
  bounds: Size
  sheet: boolean
  front: WinId | null
  catalogue: Catalogue | null
  // True when the catalogue request failed, so a window can tell a failure from a catalogue still on its way.
  catalogueFailed: boolean
  seasons: SeasonStore
  // The learner's notes, reminders and bookmarks: one copy, shared by the Notes window, the Roadmap window and the desk.
  notes: NotesStore
  // Each course's roadmap by course id, once the server has sent it; until then a course shows every season of the
  // catalogue with its published episodes as its stops (roadmapOf), so a planned season has none.
  roadmaps: Record<string, Roadmap>
  open: (id: WinId, o?: { course?: string; ta?: boolean }) => void
  openFromCampus: (r: WindowRequest) => void
  close: (id: WinId) => void
  focus: (id: WinId) => void
  // Keyboard focus arrived in this window: if it is behind, it comes to the front and the address follows without a new step in history.
  raiseOnFocus: (id: WinId) => void
  minimise: (id: WinId) => void
  toggleMaximise: (id: WinId) => void
  setRect: (id: WinId, r: Rect) => void
  cycle: (dir: 1 | -1) => void
  // The live answers, for key handlers: a key can arrive before the render that follows the last one.
  frontNow: () => WinId | null
  openCount: () => number
  setBounds: (b: Size) => void
  setNotesCourse: (course: string) => void
}

const Ctx = createContext<WindowsApi | null>(null)

export function useWindows(): WindowsApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useWindows needs a WindowsProvider')
  return v
}

// What an address asks the window it opens to show.
const what = (w: { course?: string; place?: string; episode?: EpisodeAt; test?: TestAt }) => ({ ...(w.course ? { course: w.course } : {}), ...(w.place ? { place: w.place } : {}), ...(w.episode ? { episode: w.episode } : {}), ...(w.test ? { test: w.test } : {}) })

// Until the layer is measured: roughly the viewport less the header and footer.
const guessBounds = (): Size => ({ w: window.innerWidth, h: Math.max(200, window.innerHeight - 140) })

export function WindowsProvider({ catalogue, catalogueFailed = false, children }: { catalogue: Catalogue | null; catalogueFailed?: boolean; children: ReactNode }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const seasons = useSeasonStore()
  // The layout's store when there is one (it is synced and wiped at sign out); a private one when the windows run alone.
  const shared = useNotesStore()
  const [own] = useState(() => (shared ? null : createNotesStore(safeLocalStorage())))
  const notes = shared ?? own!
  // Another tab saved its notes: take them, so a change here does not write over them.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === NOTES_KEY || e.key === LEGACY_NOTES_KEY || e.key === null) notes.reload()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [notes])
  const [roadmaps, setRoadmaps] = useState<Record<string, Roadmap>>({})
  // Every course's roadmap, asked for once the catalogue is known. One that fails or is not found leaves its course on the map of roadmapOf.
  useEffect(() => {
    let live = true
    for (const c of allCourses(catalogue)) {
      fetchRoadmap(c.course.slug).then(
        (map) => live && map && setRoadmaps((r) => ({ ...r, [c.id]: map })),
        () => {},
      )
    }
    return () => {
      live = false
    }
  }, [catalogue])
  const [bounds, setBoundsState] = useState(guessBounds)
  const boundsRef = useRef(bounds)
  boundsRef.current = bounds
  // The address as far as we know it: set when we navigate and when a navigation commits (a render can lag the router).
  const pathRef = useRef(pathname)
  const prevPath = useRef(pathname)
  // Addresses we navigated to that the router has not committed yet, oldest first.
  const pending = useRef<string[]>([])

  // The address that is up when the app starts opens its window at once, so the
  // first render already has it (the confirm page reads its token from the fragment then).
  const initial = useRef<WindowsState | null>(null)
  if (initial.current === null) {
    // A restored Episode window still where it first opened fills today's space, not the one it was saved in.
    let s = refill(loadState(safeLocalStorage()), boundsRef.current)
    const w = windowAt(pathname)
    if (w) s = reduce(s, { type: 'open', id: w.id, bounds: boundsRef.current, ...what(w) })
    initial.current = s
  }
  const [state, setState] = useState<WindowsState>(initial.current)
  const ref = useRef(state)

  // Every user action goes through here: new state, then the address follows the frontmost window. The address
  // follows by a new step in history, except for a raise by keyboard focus, which replaces the step it is on:
  // Tab through three windows is not three steps back (docs/specs/episode-pages.md, "Windows over the campus", Keys).
  const act = useCallback(
    (a: Action, follow = true, replace = false) => {
      const next = reduce(ref.current, a)
      if (next === ref.current) return
      ref.current = next
      setState(next)
      if (follow && !addressShows(pathRef.current, next)) {
        const f = frontmost(next)
        const to = f ? addressOf(f, next) : '/'
        pathRef.current = to // the render that follows may be a moment away
        pending.current.push(to)
        let how: NavigateOptions | undefined
        if (replace) how = { replace: true } // rule: raise-replaces
        void navigate(to, how)
      }
    },
    [navigate],
  )

  useEffect(() => {
    saveState(state, safeLocalStorage())
  }, [state])

  // The address changed (a link, Back, a typed URL): the window follows.
  useEffect(() => {
    const prev = prevPath.current
    prevPath.current = pathname
    // One of our own navigations committing while a newer one is still on its way: the windows already show the newer
    // state (a key pressed in between may even have closed this window), so this address must not reopen anything.
    const at = pending.current.indexOf(pathname)
    if (at >= 0) {
      pending.current.splice(0, at + 1)
      if (pending.current.length > 0) return
    } else pending.current = []
    pathRef.current = pathname
    const cur = ref.current
    const w = windowAt(pathname)
    if (w) {
      if (frontmost(cur) !== w.id || (w.id === 'course' && cur.course !== w.course) || (w.id === 'place' && cur.place !== w.place) || (w.id === 'episode' && !sameEpisode(cur.episode, w.episode)) || (w.id === 'test' && !sameTest(cur.test, w.test))) act({ type: 'open', id: w.id, bounds: boundsRef.current, ...what(w) }, false)
    } else if (pathname === '/' && prev !== pathname) {
      const p = windowAt(prev)
      if (p && frontmost(cur) === p.id) act({ type: 'close', id: p.id }, false)
    }
  }, [pathname, act])

  // Once the catalogue is known, a restored Episode window showing an episode it no longer lists goes, rather than
  // standing empty. Not the one the address opened: that one says the episode is not on the menu.
  useEffect(() => {
    if (!catalogue) return
    const at = windowAt(pathRef.current)?.episode
    const e = ref.current.episode
    if (at && e && at.school === e.school && at.course === e.course && at.episode === e.episode) return
    act({ type: 'catalogue', catalogue }, false)
  }, [catalogue, act])

  const api: WindowsApi = {
    state,
    bounds,
    sheet: bounds.w < SHEET_BELOW,
    front: frontmost(state),
    catalogue,
    catalogueFailed,
    seasons,
    notes,
    roadmaps,
    open: (id, o = {}) => act({ type: 'open', id, bounds: boundsRef.current, ...o }),
    openFromCampus: (r) => act({ type: 'open', id: r.window, bounds: boundsRef.current, course: r.course, ...(r.ta ? { ta: true } : {}) }),
    close: (id) => act({ type: 'close', id }),
    focus: (id) => {
      if (frontmost(ref.current) !== id) act({ type: 'focus', id })
    },
    raiseOnFocus: (id) => {
      if (frontmost(ref.current) !== id) act({ type: 'raise', id }, true, true)
    },
    minimise: (id) => act({ type: 'minimise', id }),
    toggleMaximise: (id) => act({ type: 'maximise', id }, false),
    setRect: (id, rect) => act({ type: 'rect', id, rect, bounds: boundsRef.current }, false),
    cycle: (dir) => act({ type: 'cycle', dir }),
    frontNow: () => frontmost(ref.current),
    openCount: () => WIN_IDS.filter((id) => ref.current.wins[id].open).length,
    setBounds: (b) => {
      if (b.w === boundsRef.current.w && b.h === boundsRef.current.h) return
      boundsRef.current = b
      setBoundsState(b)
      act({ type: 'fit', bounds: b }, false)
    },
    setNotesCourse: (course) => act({ type: 'notesCourse', course }, false),
  }
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}
