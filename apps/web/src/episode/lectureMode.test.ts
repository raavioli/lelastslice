import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_MODE, LECTURE_KEY, loadMode, resetLectureMode, saveMode, useLectureMode } from './lectureMode'

beforeEach(() => {
  localStorage.clear()
  resetLectureMode()
})

describe('the stored lecture mode', () => {
  it('is Scroll when nothing is stored', () => {
    expect(DEFAULT_MODE).toBe('scroll')
    expect(loadMode(localStorage)).toBe('scroll')
  })

  it.each(['pages', 'scroll'] as const)('reads back %s', (mode) => {
    localStorage.setItem(LECTURE_KEY, JSON.stringify({ v: 1, mode }))
    expect(loadMode(localStorage)).toBe(mode)
  })

  it('writes the key the pattern of the windows uses', () => {
    saveMode('pages', localStorage)
    expect(LECTURE_KEY).toBe('lls.lecture.v1')
    expect(JSON.parse(localStorage.getItem(LECTURE_KEY)!)).toEqual({ v: 1, mode: 'pages' })
  })

  it.each([
    ['not json', '{nope'],
    ['a bare word', '"pages"'],
    ['an unknown mode', JSON.stringify({ v: 1, mode: 'slides' })],
    ['another version', JSON.stringify({ v: 2, mode: 'pages' })],
    ['no version', JSON.stringify({ mode: 'pages' })],
    ['null', 'null'],
  ])('gives the default for %s', (_name, raw) => {
    localStorage.setItem(LECTURE_KEY, raw)
    expect(loadMode(localStorage)).toBe(DEFAULT_MODE) // rule: bad-mode-is-default
  })

  it('swallows a write that throws', () => {
    const full = { ...localStorage, getItem: () => null, setItem: () => { throw new DOMException('full', 'QuotaExceededError') } } as unknown as Storage
    expect(() => saveMode('pages', full)).not.toThrow() // rule: mode-survives-full-storage
  })
})

describe('the mode a lecture reads through its hook', () => {
  afterEach(() => vi.restoreAllMocks())

  it('gives the same setter on every render, so a reader of it never re-runs for nothing', () => {
    const { result, rerender } = renderHook(() => useLectureMode())
    const first = result.current[1]
    rerender()
    act(() => result.current[1]('pages'))
    expect(result.current[1]).toBe(first)
  })

  it('follows a change another tab makes: the storage event for its key, or for a clear', () => {
    const { result } = renderHook(() => useLectureMode())
    expect(result.current[0]).toBe('scroll')
    localStorage.setItem(LECTURE_KEY, JSON.stringify({ v: 1, mode: 'pages' }))
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: LECTURE_KEY })))
    expect(result.current[0]).toBe('pages')
    localStorage.clear()
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: null })))
    expect(result.current[0]).toBe('scroll')
  })

  it('ignores a storage event for another key', () => {
    const { result } = renderHook(() => useLectureMode())
    localStorage.setItem(LECTURE_KEY, JSON.stringify({ v: 1, mode: 'pages' }))
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'something.else' })))
    expect(result.current[0]).toBe('scroll') // the store was not told, so it answers what it last read
  })

  it('answers the default when reading the storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(loadMode(localStorage)).toBe(DEFAULT_MODE)
    const { result } = renderHook(() => useLectureMode())
    expect(result.current[0]).toBe('scroll')
  })

  it('lasts the visit when the storage refuses the write: the hook answers the choice, not the default', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const { result } = renderHook(() => useLectureMode())
    expect(result.current[0]).toBe('scroll')
    act(() => result.current[1]('pages'))
    expect(result.current[0]).toBe('pages') // the same rule as line 41, through the hook
    expect(localStorage.getItem(LECTURE_KEY)).toBeNull()
  })
})
