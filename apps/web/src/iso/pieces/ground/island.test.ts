// What the ground pieces share: the tile width, the height of the land, and the ring helpers
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue"; the islands themselves went in LLS-171 slice 1).
import { describe, expect, it } from 'vitest'
import { ISLAND_TOP, joinRings, mix, ribbon, tileKey, TILE } from './island'

describe('the shared sizes', () => {
  it('has a tile of 4 world units, land 1.5 above the water, and keys "i,j"', () => {
    expect([TILE, ISLAND_TOP]).toEqual([4, 1.5])
    expect(tileKey(-3, 7)).toBe('-3,7')
  })
})

function area(pts: number[]): number {
  let a = 0
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) a += pts[j]! * pts[i + 1]! - pts[i]! * pts[j + 1]!
  return a / 2
}

describe('one ring for many', () => {
  const square = (x: number, y: number, s: number) => [x, y, x + s, y, x + s, y + s, x, y + s]

  it('joins rings so the steps between them enclose nothing', () => {
    const rings = [square(0, 0, 2), square(10, 3, 1), square(-7, 9, 3), square(4, -8, 2)]
    const one = joinRings(rings)
    expect(area(one)).toBeCloseTo(4 + 1 + 9 + 4)
    // Every step off a ring is walked once each way.
    const steps = new Map<string, number>()
    for (let i = 0; i < one.length; i += 2) {
      const [a, b] = [`${one[i]},${one[i + 1]}`, `${one[(i + 2) % one.length]},${one[(i + 3) % one.length]}`]
      steps.set(`${a}>${b}`, (steps.get(`${a}>${b}`) ?? 0) + 1)
    }
    for (const [step, n] of steps) {
      const [a, b] = step.split('>')
      const onRing = rings.some((r) => { const at = (k: number) => `${r[(2 * k) % r.length]},${r[(2 * k + 1) % r.length]}`; return [0, 1, 2, 3].some((k) => at(k) === a && at(k + 1) === b) })
      if (!onRing) expect(steps.get(`${b}>${a}`), step).toBe(n)
    }
    expect(joinRings([square(0, 0, 2)])).toEqual([...square(0, 0, 2), 0, 0])
  })

  it('turns a stroke into the ring around it', () => {
    expect(Math.abs(area(ribbon([0, 0, 10, 0], 0.5)))).toBeCloseTo(5)
    expect(ribbon([0, 0, 10, 0], 0.5)).toEqual([0, 0.25, 10, 0.25, 10, -0.25, 0, -0.25])
    expect(ribbon([0, 0, 4, 0, 4, 4], 1)).toHaveLength(12)
  })

  it('mixes two palette colours', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(mix('#c5deb1', '#aed29f', 0)).toBe('#c5deb1')
    expect(mix('#c5deb1', '#aed29f', 1)).toBe('#aed29f')
  })
})
