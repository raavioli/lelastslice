import { describe, expect, it, vi } from 'vitest'
import { createSeasonStore } from './seasonStore'

describe('season store', () => {
  it('shows Season 1 (index 0) until a season is picked', () => {
    const s = createSeasonStore()
    expect(s.get('maths/algebra')).toBe(0)
    expect(s.snapshot()).toEqual({})
  })

  it('keeps one selected season per course', () => {
    const s = createSeasonStore()
    s.set('maths/algebra', 2)
    s.set('ai/large', 5)
    expect([s.get('maths/algebra'), s.get('ai/large'), s.get('other/course')]).toEqual([2, 5, 0])
  })

  it('tells subscribers once per real change, and not after unsubscribe', () => {
    const s = createSeasonStore()
    const fn = vi.fn()
    const off = s.subscribe(fn)
    s.set('a/b', 1)
    s.set('a/b', 1)
    expect(fn).toHaveBeenCalledTimes(1)
    off()
    s.set('a/b', 2)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('hands out a new snapshot on change and the same one otherwise (for useSyncExternalStore)', () => {
    const s = createSeasonStore()
    const a = s.snapshot()
    expect(s.snapshot()).toBe(a)
    s.set('a/b', 1)
    expect(s.snapshot()).not.toBe(a)
  })

  it('ignores a negative or fractional season', () => {
    const s = createSeasonStore()
    s.set('a/b', -1)
    s.set('a/b', 1.5)
    expect(s.get('a/b')).toBe(0)
  })
})
