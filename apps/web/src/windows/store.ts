// The window manager's state: which windows are open, where, and in what
// order. A pure reducer plus the localStorage round trip; no React here.
import type { Catalogue } from '../catalogue'
import { pageUrl } from '../episode/api'
import { pageInfo, type PageId } from '../episode/pageList'
import { placeById } from '../iso/placeSpecs'
import { testUrl, type TestAt } from '../testpage/api'
import { findCourse } from './courses'
import { besideRect, clampRect, defaultRect, readingRect, type Rect, type Size } from './geometry'

export type WinId = 'registration' | 'notes' | 'course' | 'place' | 'episode' | 'test'
export const WIN_IDS: WinId[] = ['registration', 'notes', 'course', 'place', 'episode', 'test']
export const TITLES: Record<WinId, string> = { registration: 'Sign in', notes: 'Notes with the TA', course: 'Roadmap', place: 'Place', episode: 'Episode', test: 'Test' }

/** The episode and the page of it the Episode window shows (docs/specs/episode-pages.md). `part` names the page, the Practice page too: the saved name, kept so saved state loads as it was. */
export type EpisodeAt = { school: string; course: string; episode: string; part: PageId }
export const sameEpisode = (a: EpisodeAt | null | undefined, b: EpisodeAt | null | undefined) =>
  !!a && !!b && a.school === b.school && a.course === b.course && a.episode === b.episode && a.part === b.part

/** The test the Test window shows: a season test, or with a null season the final exam (docs/specs/practice-tests.md). */
export type { TestAt }
export const sameTest = (a: TestAt | null | undefined, b: TestAt | null | undefined) => !!a && !!b && a.school === b.school && a.course === b.course && a.season === b.season

// `auto`: a reading window (the Episode window or the Test window) is still where it first opened, so it refills the space when the space changes, even after a reload.
export type Win = { open: boolean; minimised: boolean; maximised: boolean; rect: Rect | null; auto?: boolean }
// What the latest open request asked of the window's content (not persisted).
export type Intent = { id: WinId; nonce: number; ta?: boolean }

export type WindowsState = {
  wins: Record<WinId, Win>
  order: WinId[] // back to front
  course: string | null // "school/course" shown in the Course window
  notesCourse: string | null // the course the Notes are for
  place: string | null // the campus amenity the Place window shows
  episode: EpisodeAt | null // what the Episode window shows
  test: TestAt | null // what the Test window shows
  intent: Intent | null
}

export const STORAGE_KEY = 'lls.windows.v1'

const blank = (): Win => ({ open: false, minimised: false, maximised: false, rect: null })

export function initialState(): WindowsState {
  return { wins: { registration: blank(), notes: blank(), course: blank(), place: blank(), episode: blank(), test: blank() }, order: [], course: null, notesCourse: null, place: null, episode: null, test: null, intent: null }
}

export type Action =
  | { type: 'open'; id: WinId; bounds: Size; course?: string; ta?: boolean; place?: string; episode?: EpisodeAt; test?: TestAt }
  | { type: 'close'; id: WinId }
  | { type: 'focus'; id: WinId }
  // Keyboard focus arrived in a window behind: the same change as 'focus', but the address follows by a replace (WindowsProvider).
  | { type: 'raise'; id: WinId }
  | { type: 'minimise'; id: WinId }
  | { type: 'maximise'; id: WinId }
  | { type: 'rect'; id: WinId; rect: Rect; bounds: Size }
  | { type: 'cycle'; dir: 1 | -1 }
  | { type: 'fit'; bounds: Size }
  | { type: 'course'; course: string }
  | { type: 'notesCourse'; course: string }
  | { type: 'catalogue'; catalogue: Catalogue }

// The windows made for long reading: they open large, at the left.
const READING: WinId[] = ['episode', 'test']
/** The places and the sign in desk hold a whole page, so they ask for a taller window than the rest (LLS-163). */
const DESK_WINDOWS: WinId[] = ['place', 'registration']
const TALL: Size = { w: 560, h: 600 }

const openIds = (s: WindowsState) => s.order.filter((id) => s.wins[id].open)

/** The window in front: the topmost one that is open and not minimised. */
export function frontmost(s: WindowsState): WinId | null {
  const live = openIds(s).filter((id) => !s.wins[id].minimised)
  return live[live.length - 1] ?? null
}

/**
 * Where a window opens the first time: the Episode window and the Test window large, at the left; another one beside
 * whichever of those two shows as a window (open, not minimised, not maximised), the one in front where both do.
 */
function firstRect(s: WindowsState, id: WinId, bounds: Size): Rect {
  if (READING.includes(id)) return readingRect(bounds) // rule: test-opens-in-the-reading-place
  const want = DESK_WINDOWS.includes(id) ? TALL : undefined // rule: desk-windows-open-tall
  const showing = (x: WinId) => READING.includes(x) && s.wins[x].open && !s.wins[x].minimised && !s.wins[x].maximised && s.wins[x].rect
  const read = [...s.order].reverse().find(showing) // rule: opens-beside-the-reading-window
  const left = read && s.wins[read].rect
  if (left) {
    const beside = besideRect(left, openIds(s).filter((x) => !READING.includes(x)).length, bounds, want)
    if (beside) return beside
  }
  return defaultRect(openIds(s).length, bounds, want)
}

const toFront = (order: WinId[], id: WinId) => [...order.filter((x) => x !== id), id]
const patch = (s: WindowsState, id: WinId, w: Partial<Win>): WindowsState => ({ ...s, wins: { ...s.wins, [id]: { ...s.wins[id], ...w } } })
let nonce = 0

export function reduce(s: WindowsState, a: Action): WindowsState {
  switch (a.type) {
    case 'open': {
      const w = s.wins[a.id]
      // A remembered rect stays as it was (the host fits it once the real bounds are measured); a first open gets a default.
      const rect = w.rect ?? firstRect(s, a.id, a.bounds)
      let next = patch(s, a.id, { open: true, minimised: false, rect, ...(!w.rect && READING.includes(a.id) ? { auto: true } : {}) })
      next = { ...next, order: toFront(s.order, a.id), intent: { id: a.id, nonce: ++nonce, ...(a.ta ? { ta: true } : {}) } }
      if (a.course) next = a.id === 'notes' ? { ...next, notesCourse: a.course } : a.id === 'course' ? { ...next, course: a.course } : next
      if (a.place && a.id === 'place') next = { ...next, place: a.place }
      if (a.episode && a.id === 'episode') next = { ...next, episode: a.episode }
      if (a.test && a.id === 'test') next = { ...next, test: a.test }
      return next
    }
    case 'close':
      return s.wins[a.id].open ? { ...patch(s, a.id, { open: false, minimised: false, maximised: false }), order: s.order.filter((x) => x !== a.id) } : s
    case 'raise': // rule: raise-reduces-as-focus
    case 'focus':
      return s.wins[a.id].open ? { ...patch(s, a.id, { minimised: false }), order: toFront(s.order, a.id) } : s
    case 'minimise':
      return s.wins[a.id].open ? patch(s, a.id, { minimised: true }) : s
    case 'maximise':
      return s.wins[a.id].open ? patch(s, a.id, { maximised: !s.wins[a.id].maximised }) : s
    case 'rect': {
      // Moved or resized by the learner: it keeps that place from now on. A click that moved nothing changes nothing.
      const rect = clampRect(a.rect, a.bounds)
      const was = s.wins[a.id].rect
      const moved = !was || rect.x !== was.x || rect.y !== was.y || rect.w !== was.w || rect.h !== was.h
      return patch(s, a.id, { rect, ...(s.wins[a.id].auto && moved ? { auto: false } : {}) })
    }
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
      return refill(next, a.bounds)
    }
    case 'course':
      return { ...s, course: a.course }
    case 'notesCourse':
      return { ...s, notesCourse: a.course }
    case 'catalogue':
      return dropUnlistedEpisode(s, a.catalogue)
  }
}

// ---------------------------------------------------------------- addresses

export function addressOf(id: WinId, s: WindowsState): string {
  if (id === 'registration') return '/registrar'
  if (id === 'notes') return '/notes'
  if (id === 'place') return s.place ? `/place/${s.place}` : '/'
  if (id === 'episode') return s.episode ? pageUrl(s.episode.school, s.episode.course, s.episode.episode, s.episode.part) : '/'
  if (id === 'test') return s.test ? testUrl(s.test.school, s.test.course, s.test.season) : '/'
  return s.course ? `/course/${s.course}` : '/'
}

/** Whether the address already shows the front window as it is: that window, with its course, place, test or episode and part. */
export function addressShows(path: string, s: WindowsState): boolean {
  const f = frontmost(s)
  if (!f) return path === '/'
  const w = windowAt(path)
  return w?.id === f && (f !== 'course' || w.course === s.course) && (f !== 'place' || w.place === s.place) && (f !== 'episode' || sameEpisode(w.episode, s.episode)) && (f !== 'test' || sameTest(w.test, s.test))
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
export function windowAt(address: string): { id: WinId; course?: string; place?: string; episode?: EpisodeAt; test?: TestAt } | null {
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
  // A practice test: a season's, or the course's final exam (docs/specs/practice-tests.md, "Addresses and the Test window").
  const t = /^\/course\/([^/]+)\/([^/]+)(?:\/seasons\/([^/]+))?\/test$/.exec(path) // rule: test-addresses
  if (t) {
    const [school, course, season] = [decode(t[1]!), decode(t[2]!), t[3] === undefined ? null : decode(t[3])]
    // A season that does not decode is no test; it then falls to the rules below, which do not know it either.
    if (school !== null && course !== null && (t[3] === undefined || season !== null)) return { id: 'test', test: { school, course, season } }
  }
  const e = /^\/course\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(path)
  if (e) {
    const [school, course, episode] = [decode(e[1]!), decode(e[2]!), decode(e[3]!)]
    const part = pageInfo(e[4])?.page
    // Any other fourth part is a page that is not found.
    if (school !== null && course !== null && episode !== null && part) return { id: 'episode', episode: { school, course, episode, part } }
  }
  return null
}

/** A reading window still where it first opened fills the space it is given: as the space is measured or changes, and after a reload. */
export function refill(s: WindowsState, bounds: Size): WindowsState {
  let next = s
  for (const id of READING) if (s.wins[id].auto && s.wins[id].rect) next = patch(next, id, { rect: readingRect(bounds) }) // rule: reading-windows-follow-the-space
  return next
}

/** Once the catalogue is known: an open Episode window showing an episode it does not list is closed, not left empty. */
export function dropUnlistedEpisode(s: WindowsState, cat: Catalogue): WindowsState {
  const e = s.episode
  if (!s.wins.episode.open || !e) return s
  const found = findCourse(cat, `${e.school}/${e.course}`)
  if (found?.course.seasons.some((season) => season.episodes.some((x) => x.slug === e.episode))) return s
  return { ...patch(s, 'episode', { open: false, minimised: false, maximised: false }), order: s.order.filter((x) => x !== 'episode'), episode: null }
}

// -------------------------------------------------------------- persistence

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const rectOf = (v: unknown): Rect | null => {
  const r = v as Record<string, unknown> | null
  return r && num(r.x) && num(r.y) && num(r.w) && num(r.h) ? { x: r.x, y: r.y, w: r.w, h: r.h } : null
}
const strOrNull = (v: unknown) => (typeof v === 'string' ? v : null)
const slug = (v: unknown): v is string => typeof v === 'string' && v.length > 0
function episodeOf(v: unknown): EpisodeAt | null {
  const e = v as Record<string, unknown> | null
  if (!e || typeof e !== 'object' || !slug(e.school) || !slug(e.course) || !slug(e.episode)) return null
  const part = pageInfo(typeof e.part === 'string' ? e.part : undefined)?.page
  return part ? { school: e.school, course: e.course, episode: e.episode, part } : null
}

function testOf(v: unknown): TestAt | null {
  const t = v as Record<string, unknown> | null
  if (!t || typeof t !== 'object' || !slug(t.school) || !slug(t.course) || !(t.season === null || slug(t.season))) return null
  return { school: t.school, course: t.course, season: t.season }
}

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
      if (w) s.wins[id] = { open: w.open === true, minimised: w.minimised === true, maximised: w.maximised === true, rect: rectOf(w.rect), ...(w.auto === true ? { auto: true } : {}) }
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
    // Likewise an episode that is not well formed; one the catalogue no longer lists goes once it loads (dropUnlistedEpisode).
    s.episode = episodeOf(j.episode)
    if (s.episode === null && s.wins.episode.open) {
      s.wins.episode = blank()
      s.order = s.order.filter((id) => id !== 'episode')
    }
    // And a test that is not well formed. State saved before the Test window existed holds none, and no window for it.
    s.test = testOf(j.test)
    if (s.test === null && s.wins.test.open) {
      s.wins.test = blank()
      s.order = s.order.filter((id) => id !== 'test')
    }
    return s
  } catch {
    return initialState()
  }
}

export function saveState(s: WindowsState, storage: Storage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, wins: s.wins, order: s.order, course: s.course, notesCourse: s.notesCourse, place: s.place, episode: s.episode, test: s.test }))
  } catch {
    // Private mode or a full disk: the layout simply is not remembered.
  }
}
