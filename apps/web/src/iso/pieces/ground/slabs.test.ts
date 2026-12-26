import { describe, expect, it } from 'vitest'
import type { Rect } from './island'
import { slabGrid, slabRings, YARD_STRIP } from './slabs'

const rect: Rect = { x0: 10, y0: 20, x1: 33, y1: 37 }
const meet = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

describe('slabRings', () => {
  it.each([1, 5, 9, 15])('gives one slab for each of %i courses, all inside the rect, none sharing ground', (n) => {
    const slabs = slabRings(rect, n)
    expect(slabs).toHaveLength(n)
    for (const s of slabs) {
      expect(s.x1 - s.x0).toBeCloseTo(2.6)
      expect(s.y1 - s.y0).toBeCloseTo(3)
      expect(s.x0).toBeGreaterThanOrEqual(rect.x0)
      expect(s.y0).toBeGreaterThanOrEqual(rect.y0)
      expect(s.x1).toBeLessThanOrEqual(rect.x1)
      expect(s.y1).toBeLessThanOrEqual(rect.y1)
    }
    for (const [a, sa] of slabs.entries()) for (const sb of slabs.slice(a + 1)) expect(meet(sa, sb)).toBe(false)
  })

  it('lays five to a row, 1 apart, filling the rows from the back (low y), the grid centred in the rect', () => {
    const slabs = slabRings(rect, 7)
    expect(slabs.slice(0, 5).map((s) => s.y0)).toEqual([slabs[0]!.y0, slabs[0]!.y0, slabs[0]!.y0, slabs[0]!.y0, slabs[0]!.y0])
    expect(slabs[5]!.y0).toBeCloseTo(slabs[0]!.y0 + 4)
    expect(slabs[1]!.x0 - slabs[0]!.x1).toBeCloseTo(1)
    const grid = { x0: slabs[0]!.x0, x1: slabs[4]!.x1, y0: slabs[0]!.y0, y1: slabs[5]!.y1 }
    expect((grid.x0 + grid.x1) / 2).toBeCloseTo((rect.x0 + rect.x1) / 2)
    expect((grid.y0 + grid.y1) / 2).toBeCloseTo((rect.y0 + rect.y1) / 2)
  })

  it('throws above 15', () => {
    expect(() => slabRings(rect, 16)).toThrow()
  })

  it('lays a strip in one row, with a gap in the middle for the road between the halls, the grid centred', () => {
    const wide: Rect = { x0: -20, y0: 87, x1: 20, y1: 91 }
    const slabs = slabRings(wide, 9, YARD_STRIP)
    expect(new Set(slabs.map((s) => s.y0)).size).toBe(1)
    const gaps = slabs.slice(1).map((s, k) => s.x0 - slabs[k]!.x1)
    expect(gaps.filter((g) => g > 1.01)).toHaveLength(1)
    expect(Math.max(...gaps)).toBeCloseTo(YARD_STRIP.trunk!)
    // The gap holds the road: no slab is within 3 of the middle line.
    for (const s of slabs) expect(s.x0 >= 3 || s.x1 <= -3).toBe(true)
    const grid = slabGrid(9, YARD_STRIP)
    expect(slabs[slabs.length - 1]!.x1 - slabs[0]!.x0).toBeCloseTo(grid.w)
    // The middle of the gap is the middle of the rect.
    const g = slabs.findIndex((s, k) => k > 0 && s.x0 - slabs[k - 1]!.x1 > 1.01)
    expect((slabs[g - 1]!.x1 + slabs[g]!.x0) / 2).toBeCloseTo(0)
    expect(grid.d).toBeCloseTo(3)
  })
})
