import { describe, expect, it } from 'vitest'
import { progressReady } from './ProgressProvider'

describe('progressReady', () => {
  it('is true signed out: work is local and unowned', () => {
    expect(progressReady({ status: 'out' }, null, true)).toBe(true)
    expect(progressReady({ status: 'out' }, 'u1', false)).toBe(true)
  })
  it('is false while we do not yet know who is signed in', () => {
    expect(progressReady({ status: 'loading' }, null, true)).toBe(false)
  })
  it('is false signed in until the store has loaded and belongs to that account', () => {
    expect(progressReady({ status: 'in', userId: 'u2' }, 'u1', true)).toBe(false)
    expect(progressReady({ status: 'in', userId: 'u2' }, null, true)).toBe(false)
    expect(progressReady({ status: 'in', userId: 'u2' }, 'u2', false)).toBe(false)
    expect(progressReady({ status: 'in', userId: 'u2' }, 'u2', true)).toBe(true)
  })
})
