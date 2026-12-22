// A test in progress, kept for the browser tab (docs/specs/practice-tests.md, "What is kept").
import { beforeEach, describe, expect, it } from 'vitest'
import { attemptKey, clearAttempt, loadAttempt, newSeed, saveAttempt, type Attempt } from './attempt'

beforeEach(() => sessionStorage.clear())

const A: Attempt = { seed: 's1', replies: { q1: 2, q2: '7', q3: ['b', 'a'], q4: null }, submitted: false }

describe('an attempt', () => {
  it('has one entry per test under a versioned key: a season of a course, or its final', () => {
    expect(attemptKey('sample', 'season-1')).toBe('lls.test.v1:sample/season/season-1')
    expect(attemptKey('sample', null)).toBe('lls.test.v1:sample/final')
  })

  // The format allows a season slugged "final" (packages/course-format/schemas/common.json, the slug pattern).
  it('keeps a season slugged "final" apart from the final exam', () => {
    expect(attemptKey('sample', 'final')).not.toBe(attemptKey('sample', null))
    saveAttempt(sessionStorage, 'sample', 'final', { ...A, submitted: true })
    expect(loadAttempt(sessionStorage, 'sample', null)).toBeNull()
    saveAttempt(sessionStorage, 'sample', null, { ...A, seed: 'other' })
    expect(loadAttempt(sessionStorage, 'sample', 'final')!.seed).toBe('s1')
  })

  it('round trips its seed, its replies of every shape and whether it was submitted', () => {
    saveAttempt(sessionStorage, 'sample', 'season-1', A)
    expect(loadAttempt(sessionStorage, 'sample', 'season-1')).toEqual(A)
    saveAttempt(sessionStorage, 'sample', 'season-1', { ...A, submitted: true })
    expect(loadAttempt(sessionStorage, 'sample', 'season-1')!.submitted).toBe(true)
  })

  it('keeps each test apart: the final does not read a season, nor one course another', () => {
    saveAttempt(sessionStorage, 'sample', 'season-1', A)
    expect(loadAttempt(sessionStorage, 'sample', null)).toBeNull()
    expect(loadAttempt(sessionStorage, 'sample', 'season-2')).toBeNull()
    expect(loadAttempt(sessionStorage, 'other', 'season-1')).toBeNull()
  })

  it('is gone once cleared', () => {
    saveAttempt(sessionStorage, 'sample', null, A)
    clearAttempt(sessionStorage, 'sample', null)
    expect(loadAttempt(sessionStorage, 'sample', null)).toBeNull()
  })

  it('reads nothing from an entry that is not well formed, and drops only the replies that are not', () => {
    const key = attemptKey('sample', null)
    for (const bad of ['{nope', 'null', '7', JSON.stringify({ v: 2, seed: 's', replies: {}, submitted: false }), JSON.stringify({ v: 1, seed: '', replies: {}, submitted: false }), JSON.stringify({ v: 1, seed: 's', replies: [], submitted: false }), JSON.stringify({ v: 1, seed: 's', replies: {} })]) {
      sessionStorage.setItem(key, bad)
      expect(loadAttempt(sessionStorage, 'sample', null), bad).toBeNull()
    }
    sessionStorage.setItem(key, JSON.stringify({ v: 1, seed: 's', submitted: false, replies: { ok: 1, text: 'x', steps: ['a'], none: null, bad: { a: 1 }, mixed: ['a', 2], flag: true } }))
    expect(loadAttempt(sessionStorage, 'sample', null)!.replies).toEqual({ ok: 1, text: 'x', steps: ['a'], none: null })
  })

  it('survives a storage that throws', () => {
    const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('full') }, removeItem: () => { throw new Error('denied') } } as unknown as Storage
    expect(loadAttempt(broken, 'sample', null)).toBeNull()
    expect(() => saveAttempt(broken, 'sample', null, A)).not.toThrow()
    expect(() => clearAttempt(broken, 'sample', null)).not.toThrow()
  })

  it('makes a seed that is new each time', () => {
    const seeds = new Set(Array.from({ length: 20 }, () => newSeed()))
    expect(seeds.size).toBe(20)
  })
})
