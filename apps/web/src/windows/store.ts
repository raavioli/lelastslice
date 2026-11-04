// The window manager's state: which windows are open, where, and in what
// order. A pure reducer plus the localStorage round trip; no React here.
import { placeById } from '../iso/placeSpecs'
import { clampRect, defaultRect, type Rect, type Size } from './geometry'

export type WinId = 'registration' | 'notes' | 'course' | 'place'
export const WIN_IDS: WinId[] = ['registration', 'notes', 'course', 'place']
export const TITLES: Record<WinId, string> = { registration: 'Registration', notes: 'Notes with the TA', course: 'Course', place: 'Place' }

export type Win = { open: boolean; minimised: boolean; maximised: boolean; rect: Rect | null }
// What the latest open request asked of the window's content (not persisted).
export type Intent = { id: WinId; nonce: number; episode?: string; ta?: boolean }

export type WindowsState = {
  wins: Record<WinId, Win>
  order: WinId[] // back to front
  course: string | null // "school/course" shown in the Course window
  notesCourse: string | null // the course the Notes are for
  place: string | null // the campus amenity the Place window shows
  intent: Intent | null
}

export const STORAGE_KEY = 'lls.windows.v1'

const blank = (): Win => ({ open: false, minimised: false, maximised: false, rect: null })

export function initialState(): WindowsState {
  return { wins: { registration: blank(), notes: blank(), course: blank(), place: blank() }, order: [], course: null, notesCourse: null, place: null, intent: null }
}

export type Action =
  | { type: 'open'; id: WinId; bounds: Size; course?: string; episode?: string; ta?: boolean; place?: string }
  | { type: 'close'; id: WinId }
  | { type: 'focus'; id: WinId }
  | { type: 'minimise'; id: WinId }
  | { type: 'maximise'; id: WinId }
  | { type: 'rect'; id: WinId; rect: Rect; bounds: Size }
  | { type: 'cycle'; dir: 1 | -1 }
  | { type: 'fit'; bounds: Size }
  | { type: 'course'; course: string }
  | { type: 'notesCourse'; course: string }

const openIds = (s: WindowsState) => s.order.filter((id) => s.wins[id].open)

/** The window in front: the topmost one that is open and not minimised. */
export function frontmost(s: WindowsState): WinId | null {
  const live = openIds(s).filter((id) => !s.wins[id].minimised)
  return live[live.length - 1] ?? null
}

const toFront = (order: WinId[], id: WinId) => [...order.filter((x) => x !== id), id]
const patch = (s: WindowsState, id: WinId, w: Partial<Win>): WindowsState => ({ ...s, wins: { ...s.wins, [id]: { ...s.wins[id], ...w } } })
let nonce = 0

export function reduce(s: WindowsState, a: Action): WindowsState {
  switch (a.type) {
    case 'open': {
      const w = s.wins[a.id]
      // A remembered rect stays as it was (the host fits it once the real bounds are measured); a first open gets a default.
      const rect = w.rect ?? defaultRect(openIds(s).length, a.bounds)
      let next = patch(s, a.id, { open: true, minimised: false, rect })
      next = { ...next, order: toFront(s.order, a.id), intent: { id: a.id, nonce: ++nonce, ...(a.episode ? { episode: a.episode } : {}), ...(a.ta ? { ta: true } : {}) } }
      if (a.course) next = a.id === 'notes' ? { ...next, notesCourse: a.course } : a.id === 'course' ? { ...next, course: a.course } : next
      if (a.place && a.id === 'place') next = { ...next, place: a.place }
      return next
    }
    case 'close':
      return s.wins[a.id].open ? { ...patch(s, a.id, { open: false, minimised: false, maximised: false }), order: s.order.filter((x) => x !== a.id) } : s
    case 'focus':
      return s.wins[a.id].open ? { ...patch(s, a.id, { minimised: false }), order: toFront(s.order, a.id) } : s
    case 'minimise':
      return s.wins[a.id].open ? patch(s, a.id, { minimised: true }) : s
    case 'maximise':
      return s.wins[a.id].open ? patch(s, a.id, { maximised: !s.wins[a.id].maximised }) : s
    case 'rect':
      return patch(s, a.id, { rect: clampRect(a.rect, a.bounds) })
    case 'cycle': {
      const ids = openIds(s)
      if (ids.length < 2) return s
      const id = a.dir === 1 ? ids[0]! : ids[ids.length - 1]!
      if (a.dir === 1) return { ...patch(s, id, { minimised: false }), order: toFront(s.order, id) }
      // Backward: the front window goes to the back; the one behind it comes forward.
      const front = frontmost(s) ?? id
      const rest = s.order.filter((x) => x !== front)
      return { ...s, order: [front, ...rest] }
    }
    case 'fit': {
      let next = s
      for (const id of WIN_IDS) {
        const r = s.wins[id].rect
        if (r) next = patch(next, id, { rect: clampRect(r, a.bounds) })
      }
      return next
    }
    case 'course':
      return { ...s, course: a.course }
    case 'notesCourse':
      return { ...s, notesCourse: a.course }
  }
}

// ---------------------------------------------------------------- addresses

export function addressOf(id: WinId, s: WindowsState): string {
  if (id === 'registration') return '/registrar'
  if (id === 'notes') return '/notes'
  if (id === 'place') return s.place ? `/place/${s.place}` : '/'
  return s.course ? `/course/${s.course}` : '/'
}

// A bad percent escape ("%E0") makes decodeURIComponent throw; an address like that opens nothing.
function decode(part: string): string | null {
  try {
    return decodeURIComponent(part)
  } catch {
    return null
  }
}

/** The window an address opens, or null. */
export function windowAt(address: string): { id: WinId; course?: string; place?: string } | null {
  // The router matches /place/library/ as it does /place/library; so does this.
  const path = address.length > 1 && address.endsWith('/') ? address.slice(0, -1) : address
  if (path === '/registrar' || path === '/registrar/confirm') return { id: 'registration' }
  if (path === '/notes') return { id: 'notes' }
  const pl = /^\/place\/([^/]+)$/.exec(path)
  if (pl) {
    const place = decode(pl[1]!)
    return place !== null && placeById(place) ? { id: 'place', place } : null // an unknown place is a page that is not found
  }
  const m = /^\/course\/([^/]+)\/([^/]+)$/.exec(path)
  if (m) {
    const school = decode(m[1]!)
    const course = decode(m[2]!)
    if (school !== null && course !== null) return { id: 'course', course: `${school}/${course}` }
  }
  return null
}

// -------------------------------------------------------------- persistence

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const rectOf = (v: unknown): Rect | null => {
  const r = v as Record<string, unknown> | null
  return r && num(r.x) && num(r.y) && num(r.w) && num(r.h) ? { x: r.x, y: r.y, w: r.w, h: r.h } : null
}
const strOrNull = (v: unknown) => (typeof v === 'string' ? v : null)

export function loadState(storage: Storage): WindowsState {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return initialState()
    const j = JSON.parse(raw) as Record<string, unknown> | null
    if (!j || j.v !== 1 || typeof j.wins !== 'object' || j.wins === null || !Array.isArray(j.order)) return initialState()
    const s = initialState()
    const wins = j.wins as Record<string, Record<string, unknown> | undefined>
    for (const id of WIN_IDS) {
      const w = wins[id]
      if (w) s.wins[id] = { open: w.open === true, minimised: w.minimised === true, maximised: w.maximised === true, rect: rectOf(w.rect) }
    }
    const order = (j.order as unknown[]).filter((x): x is WinId => WIN_IDS.includes(x as WinId))
    s.order = [...new Set(order)].filter((id) => s.wins[id].open)
    for (const id of WIN_IDS) if (s.wins[id].open && !s.order.includes(id)) s.order.unshift(id)
    s.course = strOrNull(j.course)
    s.notesCourse = strOrNull(j.notesCourse)
    // A place that was removed or renamed since it was saved would restore as an empty window for good.
    s.place = placeById(strOrNull(j.place)) ? strOrNull(j.place) : null
    if (s.place === null && s.wins.place.open) {
      s.wins.place = blank()
      s.order = s.order.filter((id) => id !== 'place')
    }
    return s
  } catch {
    return initialState()
  }
}

export function saveState(s: WindowsState, storage: Storage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, wins: s.wins, order: s.order, course: s.course, notesCourse: s.notesCourse, place: s.place }))
  } catch {
    // Private mode or a full disk: the layout simply is not remembered.
  }
}
