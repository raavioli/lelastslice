// Holds the window manager's state for the campus: which windows are open and
// where, kept in step with the address bar and with localStorage.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Catalogue } from '../catalogue'
import type { WindowRequest } from '../iso/IsoCampus'
import { useSeasonStore, type SeasonStore } from '../seasonStore'
import type { Rect, Size } from './geometry'
import { addressOf, frontmost, loadState, reduce, saveState, WIN_IDS, windowAt, type Action, type WindowsState, type WinId } from './store'

/** Below this width windows become full height sheets switched with tabs. */
export const SHEET_BELOW = 640

export type WindowsApi = {
  state: WindowsState
  bounds: Size
  sheet: boolean
  front: WinId | null
  catalogue: Catalogue | null
  seasons: SeasonStore
  open: (id: WinId, o?: { course?: string; episode?: string; ta?: boolean }) => void
  openFromCampus: (r: WindowRequest) => void
  close: (id: WinId) => void
  focus: (id: WinId) => void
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

// Until the layer is measured: roughly the viewport less the header and footer.
const guessBounds = (): Size => ({ w: window.innerWidth, h: Math.max(200, window.innerHeight - 140) })

export function WindowsProvider({ catalogue, children }: { catalogue: Catalogue | null; children: ReactNode }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const seasons = useSeasonStore()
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
    let s = loadState(localStorage)
    const w = windowAt(pathname)
    if (w) s = reduce(s, { type: 'open', id: w.id, bounds: boundsRef.current, ...(w.course ? { course: w.course } : {}), ...(w.place ? { place: w.place } : {}) })
    initial.current = s
  }
  const [state, setState] = useState<WindowsState>(initial.current)
  const ref = useRef(state)

  const sameAddress = (path: string, next: WindowsState) => {
    const f = frontmost(next)
    if (!f) return path === '/'
    const w = windowAt(path)
    return w?.id === f && (f !== 'course' || w.course === next.course) && (f !== 'place' || w.place === next.place)
  }

  // Every user action goes through here: new state, then the address follows the frontmost window.
  const act = useCallback(
    (a: Action, follow = true) => {
      const next = reduce(ref.current, a)
      if (next === ref.current) return
      ref.current = next
      setState(next)
      if (follow && !sameAddress(pathRef.current, next)) {
        const f = frontmost(next)
        const to = f ? addressOf(f, next) : '/'
        pathRef.current = to // the render that follows may be a moment away
        pending.current.push(to)
        void navigate(to)
      }
    },
    [navigate],
  )

  useEffect(() => {
    saveState(state, localStorage)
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
      if (frontmost(cur) !== w.id || (w.id === 'course' && cur.course !== w.course) || (w.id === 'place' && cur.place !== w.place)) act({ type: 'open', id: w.id, bounds: boundsRef.current, ...(w.course ? { course: w.course } : {}), ...(w.place ? { place: w.place } : {}) }, false)
    } else if (pathname === '/' && prev !== pathname) {
      const p = windowAt(prev)
      if (p && frontmost(cur) === p.id) act({ type: 'close', id: p.id }, false)
    }
  }, [pathname, act])

  const api: WindowsApi = {
    state,
    bounds,
    sheet: bounds.w < SHEET_BELOW,
    front: frontmost(state),
    catalogue,
    seasons,
    open: (id, o = {}) => act({ type: 'open', id, bounds: boundsRef.current, ...o }),
    openFromCampus: (r) => act({ type: 'open', id: r.window, bounds: boundsRef.current, course: r.course, ...(r.ta ? { ta: true } : {}), ...(r.episode ? { episode: r.episode } : {}) }),
    close: (id) => act({ type: 'close', id }),
    focus: (id) => {
      if (frontmost(ref.current) !== id) act({ type: 'focus', id })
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
