import { beforeEach, describe, expect, it } from 'vitest'
import { addressOf, frontmost, initialState, loadState, reduce, saveState, STORAGE_KEY, windowAt, type WindowsState } from './store'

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
