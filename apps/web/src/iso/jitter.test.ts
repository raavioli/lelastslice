import { describe, expect, it } from 'vitest'
import { jitterPts } from './jitter'

// Points of a ring that lie on the segment a-b (a and b included), in ring order.
function onSegment(pts: number[], ax: number, ay: number, bx: number, by: number, tol = 0.2): number[][] {
  const out: number[][] = []
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i]!
    const y = pts[i + 1]!
    const len = Math.hypot(bx - ax, by - ay)
    const t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (len * len)
    const dist = Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / len
    if (t > -0.05 && t < 1.05 && dist < tol) out.push([x, y])
  }
  return out
}

describe('jitter', () => {
  it('is deterministic', () => {
    const ring = [0, 0, 10, 0, 10, 6, 0, 6]
    expect(jitterPts(ring, 0.3, true)).toEqual(jitterPts(ring, 0.3, true))
  })

  it('moves points, and subdivides long edges', () => {
    const ring = [0, 0, 10, 0, 10, 6, 0, 6]
    const j = jitterPts(ring, 0.3, true)
    expect(j.length).toBeGreaterThan(ring.length)
    expect(j.slice(0, 2)).not.toEqual([0, 0])
  })

  it('keeps every point within the amplitude of the original outline', () => {
    const ring = [0, 0, 10, 0, 10, 6, 0, 6]
    const j = jitterPts(ring, 0.3, true)
    for (let i = 0; i < j.length; i += 2) {
      const x = j[i]!
      const y = j[i + 1]!
      const dx = Math.max(0 - x, 0, x - 10)
      const dy = Math.max(0 - y, 0, y - 6)
      expect(Math.hypot(dx, dy)).toBeLessThan(0.3)
    }
  })

  it('wobbles a shared edge identically in both shapes, whichever way they run', () => {
    // Two faces sharing the edge (10,0)-(10,6), one clockwise, one counter clockwise.
    const a = jitterPts([0, 0, 10, 0, 10, 6, 0, 6], 0.12, true)
    const b = jitterPts([10, 6, 10, 0, 20, 0, 20, 6], 0.12, true) // runs the edge 6 to 0
    const ea = onSegment(a, 10, 0, 10, 6).sort((p, q) => p[1]! - q[1]!)
    const eb = onSegment(b, 10, 0, 10, 6).sort((p, q) => p[1]! - q[1]!)
    expect(ea.length).toBeGreaterThan(2)
    expect(ea).toEqual(eb)
  })

  it('leaves zero amplitude alone', () => {
    const ring = [0, 0, 10, 0, 10, 6]
    expect(jitterPts(ring, 0, true)).toEqual(ring)
  })
})
