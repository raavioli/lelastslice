import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetStandIn, safeLocalStorage } from './storage'

afterEach(() => vi.restoreAllMocks())

const blocked = () => vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
  throw new DOMException('The operation is insecure.', 'SecurityError')
})

describe('safeLocalStorage', () => {
  it('returns the real localStorage as it is when reading it works', () => {
    expect(safeLocalStorage()).toBe(window.localStorage)
  })

  it('does not throw when reading window.localStorage throws, and gives a storage that works', () => {
    blocked()
    expect(() => window.localStorage).toThrow()
    const s = safeLocalStorage()
    expect(s.getItem('k')).toBeNull()
    s.setItem('k', 'v')
    expect(s.getItem('k')).toBe('v')
    expect(s.length).toBe(1)
    expect(s.key(0)).toBe('k')
    s.removeItem('k')
    expect(s.getItem('k')).toBeNull()
    s.setItem('a', '1')
    s.clear()
    expect(s.length).toBe(0)
  })

  it('is one shared storage for the whole visit, so every caller sees the same notes', () => {
    blocked()
    safeLocalStorage().setItem('shared', 'yes')
    expect(safeLocalStorage().getItem('shared')).toBe('yes')
    safeLocalStorage().clear()
  })

  it('has a test only reset, so the substitute cannot leak from one test to the next', () => {
    blocked()
    safeLocalStorage().setItem('leak', 'yes')
    resetStandIn()
    expect(safeLocalStorage().getItem('leak')).toBeNull()
  })
})
