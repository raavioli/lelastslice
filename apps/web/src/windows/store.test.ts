import { beforeEach, describe, expect, it } from 'vitest'
import { BAR_H, besideRect, defaultRect, readingRect } from './geometry'
import { addressOf, addressShows, dropUnlistedEpisode, frontmost, initialState, loadState, reduce, refill, saveState, STORAGE_KEY, windowAt, type WindowsState } from './store'

const B = { w: 1000, h: 600 }
let s: WindowsState
beforeEach(() => {
  localStorage.clear()
  s = initialState()
})

describe('window state', () => {
  it('starts with nothing open', () => {
    expect(frontmost(s)).toBeNull()
  })

  it('opening gives the window a rect inside the viewport and makes it frontmost', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    expect(s.wins.notes.open).toBe(true)
    expect(s.wins.notes.rect).not.toBeNull()
    expect(frontmost(s)).toBe('notes')
  })

  it('opening a second window puts it in front, staggered from the first', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'open', id: 'course', bounds: B })
    expect(frontmost(s)).toBe('course')
    expect(s.wins.course.rect).not.toEqual(s.wins.notes.rect)
  })

  it('focusing brings an open window to the front', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'open', id: 'course', bounds: B })
    s = reduce(s, { type: 'focus', id: 'notes' })
    expect(frontmost(s)).toBe('notes')
  })

  it('a raise (keyboard focus arriving in a window behind) changes what focusing changes: that window is in front', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'open', id: 'course', bounds: B })
    const raised = reduce(s, { type: 'raise', id: 'notes' })
    expect(frontmost(raised)).toBe('notes')
    expect(raised).toEqual(reduce(s, { type: 'focus', id: 'notes' }))
    // A window that is not open is not raised.
    expect(reduce(s, { type: 'raise', id: 'registration' })).toBe(s)
  })

  it('closing removes it from the front; the next one is frontmost', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'open', id: 'course', bounds: B })
    s = reduce(s, { type: 'close', id: 'course' })
    expect(s.wins.course.open).toBe(false)
    expect(frontmost(s)).toBe('notes')
  })

  it('a minimised window is not frontmost; focusing restores it', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'open', id: 'course', bounds: B })
    s = reduce(s, { type: 'minimise', id: 'course' })
    expect(frontmost(s)).toBe('notes')
    expect(s.wins.course.open).toBe(true)
    s = reduce(s, { type: 'focus', id: 'course' })
    expect(s.wins.course.minimised).toBe(false)
    expect(frontmost(s)).toBe('course')
  })

  it('opening a minimised window restores it', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'minimise', id: 'notes' })
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    expect(s.wins.notes.minimised).toBe(false)
  })

  it('maximise toggles and keeps the old rect to come back to', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    const rect = s.wins.notes.rect
    s = reduce(s, { type: 'maximise', id: 'notes' })
    expect(s.wins.notes.maximised).toBe(true)
    expect(s.wins.notes.rect).toEqual(rect)
    s = reduce(s, { type: 'maximise', id: 'notes' })
    expect(s.wins.notes.maximised).toBe(false)
  })

  it('sets a rect clamped to the viewport', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'rect', id: 'notes', rect: { x: 5000, y: -5, w: 400, h: 300 }, bounds: B })
    expect(s.wins.notes.rect).toEqual({ x: 600, y: 0, w: 400, h: 300 })
  })

  it('cycles: forward brings the backmost to the front, backward sends the front to the back', () => {
    for (const id of ['registration', 'notes', 'course'] as const) s = reduce(s, { type: 'open', id, bounds: B })
    s = reduce(s, { type: 'cycle', dir: 1 })
    expect(frontmost(s)).toBe('registration')
    s = reduce(s, { type: 'cycle', dir: -1 })
    expect(frontmost(s)).toBe('course')
  })

  it('cycling with fewer than two windows changes nothing', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    expect(reduce(s, { type: 'cycle', dir: 1 })).toEqual(s)
  })

  it('remembers the course for the course window and for the notes', () => {
    s = reduce(s, { type: 'open', id: 'course', bounds: B, course: 'maths/algebra' })
    expect(s.course).toBe('maths/algebra')
    s = reduce(s, { type: 'open', id: 'notes', bounds: B, course: 'maths/geometry' })
    expect(s.notesCourse).toBe('maths/geometry')
    expect(s.course).toBe('maths/algebra')
  })

  it('an open request carries an intent (TA focus) with a fresh nonce each time', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B, course: 'a/b', ta: true })
    const first = s.intent
    expect(first).toEqual({ id: 'notes', nonce: first!.nonce, ta: true })
    s = reduce(s, { type: 'open', id: 'course', bounds: B, course: 'a/b' })
    expect(s.intent).toEqual({ id: 'course', nonce: s.intent!.nonce })
    expect(s.intent!.nonce).not.toBe(first!.nonce)
  })

  it('changes the course the Notes are for without opening anything', () => {
    s = reduce(s, { type: 'notesCourse', course: 'a/b' })
    expect(s.notesCourse).toBe('a/b')
    expect(frontmost(s)).toBeNull()
  })

  it('clamps every open window when the viewport shrinks', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'rect', id: 'notes', rect: { x: 500, y: 200, w: 450, h: 380 }, bounds: B })
    s = reduce(s, { type: 'fit', bounds: { w: 600, h: 400 } })
    const r = s.wins.notes.rect!
    expect(r.x + r.w).toBeLessThanOrEqual(600)
    expect(r.y + r.h).toBeLessThanOrEqual(400)
  })
})

describe('addresses', () => {
  it('each window has one', () => {
    expect(addressOf('registration', s)).toBe('/registrar')
    expect(addressOf('notes', s)).toBe('/notes')
    expect(addressOf('course', { ...s, course: 'maths/algebra' })).toBe('/course/maths/algebra')
  })
  it('the course window with no course has no address of its own', () => {
    expect(addressOf('course', s)).toBe('/')
  })
  it('maps a path back to a window', () => {
    expect(windowAt('/registrar')).toEqual({ id: 'registration' })
    expect(windowAt('/registrar/confirm')).toEqual({ id: 'registration' })
    expect(windowAt('/notes')).toEqual({ id: 'notes' })
    expect(windowAt('/course/maths/algebra')).toEqual({ id: 'course', course: 'maths/algebra' })
    expect(windowAt('/')).toBeNull()
    expect(windowAt('/demo')).toBeNull()
    expect(windowAt('/registrar/nope')).toBeNull()
  })
})

describe('persistence', () => {
  it('round trips layout and open state through localStorage under a versioned key', () => {
    expect(STORAGE_KEY).toMatch(/v1$/)
    s = reduce(s, { type: 'open', id: 'notes', bounds: B })
    s = reduce(s, { type: 'rect', id: 'notes', rect: { x: 11, y: 22, w: 333, h: 244 }, bounds: B })
    s = reduce(s, { type: 'open', id: 'course', bounds: B, course: 'a/b' })
    s = reduce(s, { type: 'minimise', id: 'course' })
    saveState(s, localStorage)
    const back = loadState(localStorage)
    expect(back.wins.notes.rect).toEqual({ x: 11, y: 22, w: 333, h: 244 })
    expect(back.wins.course.minimised).toBe(true)
    expect(back.course).toBe('a/b')
    expect(frontmost(back)).toBe('notes')
    expect(back.intent).toBeNull()
  })

  it('falls back to nothing open on bad JSON, a wrong version or a wrong shape', () => {
    for (const bad of ['{nope', JSON.stringify({ v: 2, wins: {} }), JSON.stringify({ v: 1, wins: { notes: { open: 'yes', rect: 7 } }, order: 'x' }), 'null']) {
      localStorage.setItem(STORAGE_KEY, bad)
      expect(loadState(localStorage), bad).toEqual(initialState())
    }
  })

  it('drops a garbage rect but keeps the rest', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, wins: { notes: { open: true, minimised: false, maximised: false, rect: { x: 'a' } } }, order: ['notes'] }))
    const back = loadState(localStorage)
    expect(back.wins.notes.open).toBe(true)
    expect(back.wins.notes.rect).toBeNull()
  })

  it('survives a storage that throws', () => {
    const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('full') } } as unknown as Storage
    expect(loadState(broken)).toEqual(initialState())
    expect(() => saveState(s, broken)).not.toThrow()
  })
})

describe('the place window', () => {
  it('is one window that shows whichever place was asked for, and remembers it', () => {
    s = reduce(s, { type: 'open', id: 'place', bounds: B, place: 'library' })
    expect(s.wins.place.open).toBe(true)
    expect(s.place).toBe('library')
    expect(frontmost(s)).toBe('place')
    s = reduce(s, { type: 'open', id: 'place', bounds: B, place: 'pool' })
    expect(s.place).toBe('pool')
    expect(s.order.filter((id) => id === 'place')).toHaveLength(1)
  })

  it('has an address of its own, and the address maps back to it', () => {
    expect(addressOf('place', { ...s, place: 'coffee' })).toBe('/place/coffee')
    expect(addressOf('place', s)).toBe('/')
    expect(windowAt('/place/coffee')).toEqual({ id: 'place', place: 'coffee' })
    expect(windowAt('/place/')).toBeNull()
    expect(windowAt('/place/a/b')).toBeNull()
  })

  it('has no address for a place that is not on the campus, so /place/nope is not found', () => {
    expect(windowAt('/place/nope')).toBeNull()
    expect(windowAt('/place/library')).toEqual({ id: 'place', place: 'library' })
  })

  it('drops a stored place that no longer exists: the window is closed, not restored empty', () => {
    s = reduce(s, { type: 'open', id: 'place', bounds: B, place: 'stadium' })
    saveState(s, localStorage)
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...raw, place: 'removed-place' }))
    const back = loadState(localStorage)
    expect(back.place).toBeNull()
    expect(back.wins.place.open).toBe(false)
    expect(back.order).not.toContain('place')
  })

  it('tolerates a trailing slash, as the router does, for places and courses', () => {
    expect(windowAt('/place/library/')).toEqual({ id: 'place', place: 'library' })
    expect(windowAt('/course/maths/algebra/')).toEqual({ id: 'course', course: 'maths/algebra' })
    expect(windowAt('/notes/')).toEqual({ id: 'notes' })
    expect(windowAt('/place/nope/')).toBeNull()
    expect(windowAt('/place/library//')).toBeNull()
    expect(windowAt('/')).toBeNull()
  })

  it('does not throw on a malformed address (a bad percent escape): no window, for places and for courses', () => {
    expect(windowAt('/place/%E0')).toBeNull()
    expect(windowAt('/course/%E0/algebra')).toBeNull()
    expect(windowAt('/course/maths/%E0')).toBeNull()
    expect(windowAt('/course/maths/alg%20ebra')).toEqual({ id: 'course', course: 'maths/alg ebra' })
  })

  it('round trips through localStorage', () => {
    s = reduce(s, { type: 'open', id: 'place', bounds: B, place: 'stadium' })
    saveState(s, localStorage)
    const back = loadState(localStorage)
    expect(back.place).toBe('stadium')
    expect(back.wins.place.open).toBe(true)
  })
})

describe('the episode window', () => {
  const EP = { school: 'mathematics', course: 'essential-maths', episode: 'logs-turn-products-into-sums', part: 'lecture' } as const
  const LAPTOP = { w: 1280, h: 660 }

  it('maps the three part addresses to the Episode window, and back', () => {
    for (const part of ['lecture', 'handout', 'deck'] as const) {
      const at = `/course/mathematics/essential-maths/logs-turn-products-into-sums/${part}`
      expect(windowAt(at)).toEqual({ id: 'episode', episode: { ...EP, part } })
      expect(windowAt(`${at}/`)).toEqual({ id: 'episode', episode: { ...EP, part } })
      expect(addressOf('episode', { ...s, episode: { ...EP, part } })).toBe(at)
    }
    expect(addressOf('episode', s)).toBe('/')
  })

  it('maps the Practice page to the Episode window too, and back (docs/specs/episode-pages.md, "Practice page")', () => {
    const at = '/course/mathematics/essential-maths/logs-turn-products-into-sums/practice'
    expect(windowAt(at)).toEqual({ id: 'episode', episode: { ...EP, part: 'practice' } })
    expect(windowAt(`${at}/`)).toEqual({ id: 'episode', episode: { ...EP, part: 'practice' } })
    expect(addressOf('episode', { ...s, episode: { ...EP, part: 'practice' } })).toBe(at)
  })

  it('restores the Practice page after a reload, and still loads state saved before it existed', () => {
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: { ...EP, part: 'practice' } })
    saveState(s, localStorage)
    expect(loadState(localStorage).episode).toEqual({ ...EP, part: 'practice' })
    // Saved by a build with three pages: the same shape, so it loads as it was.
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, wins: { episode: { open: true, minimised: false, maximised: false, rect: { x: 0, y: 0, w: 800, h: 600 } } }, order: ['episode'], course: null, notesCourse: null, place: null, episode: { ...EP, part: 'deck' } }))
    const old = loadState(localStorage)
    expect(old.episode).toEqual({ ...EP, part: 'deck' })
    expect(old.wins.episode.open).toBe(true)
  })

  it('maps the Formulas and Takeaways pages to the Episode window too, and back', () => {
    for (const part of ['formulas', 'takeaways'] as const) {
      const at = `/course/mathematics/essential-maths/logs-turn-products-into-sums/${part}`
      expect(windowAt(at)).toEqual({ id: 'episode', episode: { ...EP, part } })
      expect(windowAt(`${at}/`)).toEqual({ id: 'episode', episode: { ...EP, part } })
      expect(addressOf('episode', { ...s, episode: { ...EP, part } })).toBe(at)
    }
  })

  it('restores the Formulas and Takeaways pages after a reload', () => {
    for (const part of ['formulas', 'takeaways'] as const) {
      s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: { ...EP, part } })
      saveState(s, localStorage)
      expect(loadState(localStorage).episode).toEqual({ ...EP, part })
    }
  })

  it('maps no other fourth part, and no address with more or fewer parts', () => {
    expect(windowAt('/course/mathematics/essential-maths/logs-turn-products-into-sums/quiz')).toBeNull()
    expect(windowAt('/course/mathematics/essential-maths/logs-turn-products-into-sums')).toBeNull()
    expect(windowAt('/course/mathematics/essential-maths/logs-turn-products-into-sums/lecture/x')).toBeNull()
    expect(windowAt('/course/%E0/essential-maths/logs-turn-products-into-sums/lecture')).toBeNull()
    expect(windowAt('/course/a%20b/c/d/deck')).toEqual({ id: 'episode', episode: { school: 'a b', course: 'c', episode: 'd', part: 'deck' } })
    expect(addressOf('episode', { ...s, episode: { school: 'a b', course: 'c', episode: 'd', part: 'deck' } })).toBe('/course/a%20b/c/d/deck')
  })

  it('the address shows the front window only with its episode and part, so an action that changes them moves the address (negative control: other parts, episodes and windows)', () => {
    const at = (e: typeof EP | { school: string; course: string; episode: string; part: 'lecture' | 'handout' | 'deck' }) => `/course/${e.school}/${e.course}/${e.episode}/${e.part}`
    expect(addressShows('/', s)).toBe(true)
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    expect(addressShows(at(EP), s)).toBe(true)
    expect(addressShows(at({ ...EP, part: 'handout' }), s)).toBe(false)
    expect(addressShows(at({ ...EP, episode: 'floating-point-and-quantization' }), s)).toBe(false)
    expect(addressShows('/notes', s)).toBe(false)
    expect(addressShows('/', s)).toBe(false)
    s = reduce(s, { type: 'open', id: 'course', bounds: LAPTOP, course: 'a/b' })
    expect(addressShows('/course/a/b', s)).toBe(true)
    expect(addressShows('/course/a/c', s)).toBe(false)
  })

  it('is one window: another part or another episode shows in it, in front', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: LAPTOP })
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    expect(frontmost(s)).toBe('episode')
    expect(s.episode).toEqual(EP)
    s = reduce(s, { type: 'focus', id: 'notes' })
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: { ...EP, part: 'deck' } })
    expect(frontmost(s)).toBe('episode')
    expect(s.episode).toEqual({ ...EP, part: 'deck' })
    expect(s.order.filter((id) => id === 'episode')).toHaveLength(1)
  })

  it('opens large enough to read, at the left', () => {
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    expect(s.wins.episode.rect).toEqual(readingRect(LAPTOP))
  })

  it('follows the space while it is still where it opened (the space is measured after the first open); once moved it stays (negative control)', () => {
    const guess = { w: 1024, h: 628 }
    s = reduce(s, { type: 'open', id: 'episode', bounds: guess, episode: EP })
    s = reduce(s, { type: 'fit', bounds: LAPTOP })
    expect(s.wins.episode.rect).toEqual(readingRect(LAPTOP))
    s = reduce(s, { type: 'rect', id: 'episode', rect: { x: 100, y: 30, w: 700, h: 500 }, bounds: LAPTOP })
    s = reduce(s, { type: 'fit', bounds: { w: 1440, h: 800 } })
    expect(s.wins.episode.rect).toEqual({ x: 100, y: 30, w: 700, h: 500 })
  })

  it('still where it opened, it refills the space after a reload at another width; once moved it keeps its place (negative control)', () => {
    const WIDE = { w: 1600, h: 800 }
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    saveState(s, localStorage)
    expect(reduce(loadState(localStorage), { type: 'fit', bounds: WIDE }).wins.episode.rect).toEqual(readingRect(WIDE))
    s = reduce(s, { type: 'rect', id: 'episode', rect: { x: 100, y: 30, w: 700, h: 500 }, bounds: LAPTOP })
    saveState(s, localStorage)
    expect(reduce(loadState(localStorage), { type: 'fit', bounds: WIDE }).wins.episode.rect).toEqual({ x: 100, y: 30, w: 700, h: 500 })
    // A click on the title bar ends a drag that moved nothing: the window is still where it opened.
    s = reduce(initialState(), { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    s = reduce(s, { type: 'rect', id: 'episode', rect: { ...s.wins.episode.rect! }, bounds: LAPTOP })
    expect(reduce(s, { type: 'fit', bounds: WIDE }).wins.episode.rect).toEqual(readingRect(WIDE))
    // A window that was never the Episode window's default never refills.
    s = reduce(initialState(), { type: 'open', id: 'notes', bounds: LAPTOP })
    expect(reduce(s, { type: 'fit', bounds: WIDE }).wins.notes.rect).toEqual(s.wins.notes.rect)
  })

  it('a window opened for the first time while it is open goes beside it; a remembered one stays where it was', () => {
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    const ep = s.wins.episode.rect!
    s = reduce(s, { type: 'open', id: 'notes', bounds: LAPTOP })
    expect(s.wins.notes.rect).toEqual(besideRect(ep, 0, LAPTOP))
    s = reduce(s, { type: 'open', id: 'course', bounds: LAPTOP, course: 'a/b' })
    expect(s.wins.course.rect).toEqual(besideRect(ep, 1, LAPTOP))
    s = reduce(s, { type: 'rect', id: 'notes', rect: { x: 40, y: 40, w: 300, h: 200 }, bounds: LAPTOP })
    s = reduce(s, { type: 'close', id: 'notes' })
    s = reduce(s, { type: 'open', id: 'notes', bounds: LAPTOP })
    expect(s.wins.notes.rect).toEqual({ x: 40, y: 40, w: 300, h: 200 })
  })

  it('opens the place and the registration windows 600 tall where two fit the bounds, shorter where they do not, the others at the usual height', () => {
    const TALLER = { w: 1280, h: 700 }
    const rectOf = (id: 'place' | 'registration' | 'notes' | 'course', bounds = TALLER) => reduce(s, { type: 'open', id, bounds, ...(id === 'place' ? { place: 'meditation' } : {}) }).wins[id].rect!
    expect(rectOf('place').h).toBe(600)
    expect(rectOf('registration').h).toBe(600)
    expect(rectOf('notes').h).toBeLessThan(600)
    expect(rectOf('course').h).toBeLessThan(600)
    // On a laptop layer (660 tall) two 600 tall windows would hide a title bar: they open 576 tall, so two stack whole.
    expect(rectOf('place', LAPTOP).h).toBe(660 - 20 - BAR_H)
    // Where the bounds are short, the window fits them.
    const short = { w: 1000, h: 500 }
    expect(reduce(s, { type: 'open', id: 'registration', bounds: short }).wins.registration.rect!.h).toBeLessThanOrEqual(500)
  })

  // LLS-163 round 2, f1: a desk window opened third took slot 0 of its own two slot stack, exactly over Notes.
  const openFour = (st: WindowsState, bounds: { w: number; h: number }) => {
    st = reduce(st, { type: 'open', id: 'notes', bounds })
    st = reduce(st, { type: 'open', id: 'course', bounds, course: 'a/b' })
    st = reduce(st, { type: 'open', id: 'place', bounds, place: 'meditation' })
    st = reduce(st, { type: 'open', id: 'registration', bounds })
    return (['notes', 'course', 'place', 'registration'] as const).map((id) => st.wins[id].rect!)
  }

  it('a desk window opened third keeps both title bars behind it whole (rule: stagger-clears-the-title-bar)', () => {
    for (const bounds of [LAPTOP, { w: 1280, h: 700 }]) {
      const rects = openFour(s, bounds)
      rects.forEach((later, l) => {
        expect(later.y + later.h, `window ${l} inside the bounds at ${bounds.h}`).toBeLessThanOrEqual(bounds.h)
        for (let e = 0; e < l; e++) expect(later.y - rects[e]!.y, `window ${l} below window ${e} at ${bounds.h}`).toBeGreaterThanOrEqual(BAR_H)
      })
    }
    expect(openFour(s, LAPTOP)[2]).toEqual({ x: 568, y: 148, w: 560, h: 512 })
  })

  it('a desk window opened third beside the reading window keeps both title bars behind it whole', () => {
    const rects = openFour(reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP }), LAPTOP)
    expect(rects.map((r) => r.y)).toEqual([20, 84, 148, 212])
    rects.forEach((r, k) => expect(r.y + r.h, `window ${k} inside the bounds`).toBeLessThanOrEqual(660))
  })

  it('opens a desk window beside the reading window as tall as it opens alone (negative control: the usual height is shorter)', () => {
    const open = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    const beside = reduce(open, { type: 'open', id: 'place', bounds: LAPTOP, place: 'meditation' }).wins.place.rect!
    expect(beside).toEqual(besideRect(open.wins.episode.rect!, 0, LAPTOP, { w: 560, h: 600 }))
    expect(beside.h).toBe(defaultRect(0, LAPTOP, { w: 560, h: 600 }).h)
    expect(beside.h).toBeGreaterThan(defaultRect(0, LAPTOP).h)
  })

  it('opens the others where they always open when it is not showing as a window (negative control: closed, minimised, maximised)', () => {
    const open = (st: WindowsState) => reduce(st, { type: 'open', id: 'notes', bounds: LAPTOP }).wins.notes.rect
    const base = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    expect(open(base)).toEqual(besideRect(base.wins.episode.rect!, 0, LAPTOP))
    expect(open(reduce(base, { type: 'close', id: 'episode' }))).toEqual(defaultRect(0, LAPTOP))
    expect(open(reduce(base, { type: 'minimise', id: 'episode' }))).toEqual(defaultRect(1, LAPTOP))
    expect(open(reduce(base, { type: 'maximise', id: 'episode' }))).toEqual(defaultRect(1, LAPTOP))
  })

  it('round trips through localStorage with its episode', () => {
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: { ...EP, part: 'handout' } })
    saveState(s, localStorage)
    const back = loadState(localStorage)
    expect(back.wins.episode.open).toBe(true)
    expect(back.episode).toEqual({ ...EP, part: 'handout' })
    expect(frontmost(back)).toBe('episode')
  })

  it('restores nothing for a stored episode that is not well formed: no empty window', () => {
    s = reduce(s, { type: 'open', id: 'notes', bounds: LAPTOP })
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    saveState(s, localStorage)
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
    for (const episode of [null, 'x', { ...EP, part: 'quiz' }, { ...EP, episode: '' }, { ...EP, school: 7 }]) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...raw, episode }))
      const back = loadState(localStorage)
      expect(back.episode, JSON.stringify(episode)).toBeNull()
      expect(back.wins.episode.open).toBe(false)
      expect(back.order).toEqual(['notes'])
    }
  })

  it('closes a restored episode that the catalogue does not list, and keeps one it lists (negative control)', () => {
    const cat = { schools: [{ slug: 'mathematics', title: 'M', courses: [{ slug: 'essential-maths', title: 'E', prerequisites: [], seasons: [{ slug: 's1', title: 'S', episodes: [{ slug: EP.episode, title: 'T', lesson: 'L' }] }] }] }] }
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: EP })
    expect(dropUnlistedEpisode(s, cat)).toBe(s)
    for (const gone of [{ ...EP, episode: 'removed' }, { ...EP, course: 'removed' }, { ...EP, school: 'removed' }]) {
      const t = dropUnlistedEpisode({ ...s, episode: gone }, cat)
      expect(t.wins.episode.open).toBe(false)
      expect(t.episode).toBeNull()
      expect(frontmost(t)).toBeNull()
    }
    // With no window open there is nothing to drop.
    const closed = reduce(s, { type: 'close', id: 'episode' })
    expect(dropUnlistedEpisode({ ...closed, episode: { ...EP, episode: 'removed' } }, cat).wins.episode.open).toBe(false)
  })
})

// The Test window (docs/specs/practice-tests.md, "Addresses and the Test window").
describe('the test window', () => {
  const SEASON = { school: 'sample-school', course: 'sample', season: 'season-1' }
  const FINAL = { school: 'sample-school', course: 'sample', season: null }

  it('maps the two test addresses to the Test window, and back', () => {
    expect(windowAt('/course/sample-school/sample/seasons/season-1/test')).toEqual({ id: 'test', test: SEASON })
    expect(windowAt('/course/sample-school/sample/test')).toEqual({ id: 'test', test: FINAL })
    expect(windowAt('/course/sample-school/sample/test/')).toEqual({ id: 'test', test: FINAL })
    s = reduce(s, { type: 'open', id: 'test', bounds: B, test: SEASON })
    expect(addressOf('test', s)).toBe('/course/sample-school/sample/seasons/season-1/test')
    s = reduce(s, { type: 'open', id: 'test', bounds: B, test: FINAL })
    expect(addressOf('test', s)).toBe('/course/sample-school/sample/test')
    expect(addressOf('test', initialState())).toBe('/')
  })

  it('maps no address near them: another last part, a missing season, a bad escape (negative control)', () => {
    for (const path of ['/course/a/b/seasons/s1/exam', '/course/a/b/seasons/test', '/course/a/b/seasons/s1/test/more', '/course/a/b/season/s1/test', '/course/%E0/b/test', '/course/a/b/seasons/%E0/test']) {
      expect(windowAt(path)?.id, path).not.toBe('test')
    }
    // An episode address keeps the Episode window, and a course address the Roadmap window.
    expect(windowAt('/course/a/b/test/lecture')?.id).toBe('episode')
    expect(windowAt('/course/a/b')?.id).toBe('course')
  })

  it('is one window: another test shows in it, in front, and the address shows it only with its own test', () => {
    s = reduce(s, { type: 'open', id: 'test', bounds: B, test: SEASON })
    expect(frontmost(s)).toBe('test')
    expect(addressShows('/course/sample-school/sample/seasons/season-1/test', s)).toBe(true)
    expect(addressShows('/course/sample-school/sample/test', s)).toBe(false)
    expect(addressShows('/course/sample-school/sample/seasons/season-2/test', s)).toBe(false)
    s = reduce(s, { type: 'open', id: 'test', bounds: B, test: FINAL })
    expect(s.test).toEqual(FINAL)
    expect(addressShows('/course/sample-school/sample/test', s)).toBe(true)
  })

  it('opens in the reading place the first time, where the Episode window opens', () => {
    s = reduce(s, { type: 'open', id: 'test', bounds: B, test: SEASON })
    expect(s.wins.test.rect).toEqual(readingRect(B))
  })

  // Finding 2 of the second review (Grok): Notes opened over the test, 154 px of it, at 1280.
  it('a window opened for the first time while it holds the reading place goes beside it, as beside the Episode window, at 1280', () => {
    const LAPTOP = { w: 1280, h: 660 }
    s = reduce(s, { type: 'open', id: 'test', bounds: LAPTOP, test: SEASON })
    const test = s.wins.test.rect!
    expect(test).toEqual(readingRect(LAPTOP))
    s = reduce(s, { type: 'open', id: 'notes', bounds: LAPTOP })
    expect(s.wins.notes.rect).toEqual(besideRect(test, 0, LAPTOP))
    expect(s.wins.notes.rect!.x, 'clear of the test').toBeGreaterThanOrEqual(test.x + test.w)
    s = reduce(s, { type: 'open', id: 'course', bounds: LAPTOP, course: 'a/b' })
    expect(s.wins.course.rect).toEqual(besideRect(test, 1, LAPTOP))
    // The same place as beside a lecture.
    const lecture = reduce(initialState(), { type: 'open', id: 'episode', bounds: LAPTOP, episode: { school: 'a', course: 'b', episode: 'e', part: 'lecture' } })
    expect(reduce(lecture, { type: 'open', id: 'notes', bounds: LAPTOP }).wins.notes.rect).toEqual(reduce(reduce(initialState(), { type: 'open', id: 'test', bounds: LAPTOP, test: SEASON }), { type: 'open', id: 'notes', bounds: LAPTOP }).wins.notes.rect)
  })

  it('opens the others where they always open when it is not showing as a window (negative control: closed, minimised, maximised)', () => {
    const LAPTOP = { w: 1280, h: 660 }
    const open = (st: WindowsState) => reduce(st, { type: 'open', id: 'notes', bounds: LAPTOP }).wins.notes.rect
    const base = reduce(s, { type: 'open', id: 'test', bounds: LAPTOP, test: SEASON })
    expect(open(reduce(base, { type: 'close', id: 'test' }))).toEqual(defaultRect(0, LAPTOP))
    expect(open(reduce(base, { type: 'minimise', id: 'test' }))).toEqual(defaultRect(1, LAPTOP))
    expect(open(reduce(base, { type: 'maximise', id: 'test' }))).toEqual(defaultRect(1, LAPTOP))
  })

  it('with a lecture and a test both in the reading place, a new window goes beside the one in front, and counts neither as a window beside it', () => {
    const LAPTOP = { w: 1280, h: 660 }
    s = reduce(s, { type: 'open', id: 'test', bounds: LAPTOP, test: SEASON })
    s = reduce(s, { type: 'rect', id: 'test', rect: { x: 16, y: 16, w: 700, h: 600 }, bounds: LAPTOP })
    s = reduce(s, { type: 'open', id: 'episode', bounds: LAPTOP, episode: { school: 'a', course: 'b', episode: 'e', part: 'lecture' } })
    expect(reduce(s, { type: 'open', id: 'notes', bounds: LAPTOP }).wins.notes.rect).toEqual(besideRect(s.wins.episode.rect!, 0, LAPTOP))
    s = reduce(s, { type: 'focus', id: 'test' })
    expect(reduce(s, { type: 'open', id: 'notes', bounds: LAPTOP }).wins.notes.rect).toEqual(besideRect({ x: 16, y: 16, w: 700, h: 600 }, 0, LAPTOP))
  })

  it('follows the space while it is still where it opened, as the Episode window does; once moved it stays (negative control)', () => {
    const big = { w: 1600, h: 900 }
    s = reduce(s, { type: 'open', id: 'test', bounds: B, test: SEASON })
    // The space is measured after the first open, and both reading windows fill it, each for itself.
    s = reduce(s, { type: 'open', id: 'episode', bounds: B, episode: { school: 'a', course: 'b', episode: 'c', part: 'lecture' } })
    s = reduce(s, { type: 'fit', bounds: big })
    expect(s.wins.test.rect).toEqual(readingRect(big))
    expect(s.wins.episode.rect).toEqual(readingRect(big))
    s = reduce(s, { type: 'rect', id: 'test', rect: { x: 40, y: 40, w: 500, h: 400 }, bounds: big })
    s = reduce(s, { type: 'fit', bounds: B })
    expect(s.wins.test.rect).toEqual({ x: 40, y: 40, w: 500, h: 400 })
    expect(s.wins.episode.rect).toEqual(readingRect(B))
    // After a reload at another width it still fills the space, if it was never moved.
    let t = reduce(initialState(), { type: 'open', id: 'test', bounds: B, test: SEASON })
    saveState(t, localStorage)
    t = refill(loadState(localStorage), big)
    expect(t.wins.test.rect).toEqual(readingRect(big))
  })

  it('round trips through localStorage with its test, a season test and a final', () => {
    for (const test of [SEASON, FINAL]) {
      let t = reduce(initialState(), { type: 'open', id: 'test', bounds: B, test })
      t = reduce(t, { type: 'open', id: 'notes', bounds: B })
      saveState(t, localStorage)
      const back = loadState(localStorage)
      expect(back.wins.test.open).toBe(true)
      expect(back.test).toEqual(test)
      expect(back.order).toEqual(['test', 'notes'])
    }
  })

  it('loads state saved before the Test window existed: the other windows as they were, the Test window closed', () => {
    const old = { v: 1, wins: { registration: { open: false }, notes: { open: true, minimised: false, maximised: false, rect: { x: 1, y: 2, w: 300, h: 200 } }, course: { open: false }, place: { open: false }, episode: { open: false } }, order: ['notes'], course: null, notesCourse: null, place: null, episode: null }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old))
    const back = loadState(localStorage)
    expect(back.wins.notes.open).toBe(true)
    expect(back.wins.test).toEqual({ open: false, minimised: false, maximised: false, rect: null })
    expect(back.test).toBeNull()
    expect(frontmost(back)).toBe('notes')
  })

  it('restores nothing for a stored test that is not well formed: no empty window', () => {
    for (const test of [null, 'x', { school: 'a', course: 'b' }, { school: '', course: 'b', season: null }, { school: 'a', course: 'b', season: '' }, { school: 'a', course: 'b', season: 7 }]) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, wins: { test: { open: true, minimised: false, maximised: false, rect: null } }, order: ['test'], test }))
      const back = loadState(localStorage)
      expect(back.wins.test.open, JSON.stringify(test)).toBe(false)
      expect(back.order, JSON.stringify(test)).toEqual([])
      expect(back.test, JSON.stringify(test)).toBeNull()
    }
  })
})
