import { describe, expect, it } from 'vitest'
import type { DrawItem } from './drawlist'
import { hitTest } from './hit'

const square = (id: string, x: number, y: number, s: number, hit?: string): DrawItem => ({
  id,
  box: { x: 0, y: 0, z: 0, w: 1, d: 1, h: 1 },
  shapes: [{ kind: 'poly', pts: [x, y, x + s, y, x + s, y + s, x, y + s], fill: '#fff', stroke: null }],
  ...(hit ? { hit } : {}),
})

describe('hitTest', () => {
  const items = [square('back', 0, 0, 10, 'a'), square('front', 5, 5, 10, 'b'), square('deco', 8, 8, 1)]

  it('returns the frontmost hit target under the point', () => {
    expect(hitTest(items, 2, 2)).toBe('a')
    expect(hitTest(items, 6, 6)).toBe('b') // both cover it; front wins
    expect(hitTest(items, 12, 12)).toBe('b')
  })

  it('ignores items without a target, lines and empty space', () => {
    expect(hitTest(items, 8.5, 8.5)).toBe('b') // deco is in front but has no target
    expect(hitTest(items, 30, 30)).toBeNull()
  })

  it('skips items the caller rules out (a faded roof)', () => {
    expect(hitTest(items, 6, 6, (i) => i.id === 'front')).toBe('a')
  })
})
