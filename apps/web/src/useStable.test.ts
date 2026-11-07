import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useStable } from './useStable'

describe('useStable: a value keeps its identity while its key is the same', () => {
  it('returns the first value until the key changes, then the new one', () => {
    const a = { n: 1 }
    const b = { n: 1 }
    const c = { n: 2 }
    const { result, rerender } = renderHook(({ v, k }) => useStable(v, k), { initialProps: { v: a, k: '1' } })
    expect(result.current).toBe(a)
    rerender({ v: b, k: '1' })
    expect(result.current).toBe(a)
    rerender({ v: c, k: '2' })
    expect(result.current).toBe(c)
  })
})
