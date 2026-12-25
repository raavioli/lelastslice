// The pond: bank, water, deep water and lily pads (LLS-171 ground slice, spec section 6, "Pond").
import { describe, expect, it } from 'vitest'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from './island'
import { inside, onLawn, toPairs } from './land'
import { PADS, POND_BANK, POND_DEEP, POND_EDGE, POND_WATER, pond } from './pond'

describe('pond', () => {
  it('follows the five piece rules, 5 elements', () => {
    checkPiece({ name: 'pond', build: () => pond(), elements: 5, ground: { top: ISLAND_TOP } })
  })

  it('is one inert sheet of five shapes, bank, far bank, water, deep water and pads, in that order', () => {
    const items = pond()
    expect(items.map((it) => it.id)).toEqual(['pond'])
    expect(items[0]!.inert).toBe(true)
    expect(items[0]!.shapes.map((s) => (s as { fill: unknown }).fill)).toEqual([C.sand, expect.any(String), C.shallows, C.sea, C.basil])
  })

  it('O1 lies on the lawn, bank and all', () => {
    expect(POND_EDGE).toHaveLength(32)
    for (const p of POND_BANK) expect(onLawn(p.x, p.y), `${p.x},${p.y}`).toBe(true)
  })

  it('O2 shows its far bank and not its near one', () => {
    const edge = toPairs(POND_EDGE)
    for (const p of POND_WATER) expect(inside(edge, p.x, p.y), `${p.x},${p.y}`).toBe(true)
    const sums = POND_WATER.map((p) => p.x + p.y)
    const far = POND_WATER[sums.indexOf(Math.min(...sums))]!
    const near = POND_WATER[sums.indexOf(Math.max(...sums))]!
    const gap = (p: { x: number; y: number }) => Math.min(...POND_EDGE.map((e, k) => {
      const f = POND_EDGE[(k + 1) % POND_EDGE.length]!
      const [dx, dy] = [f.x - e.x, f.y - e.y]
      const t = Math.max(0, Math.min(1, ((p.x - e.x) * dx + (p.y - e.y) * dy) / (dx * dx + dy * dy)))
      return Math.hypot(p.x - (e.x + t * dx), p.y - (e.y + t * dy))
    }))
    expect(gap(far)).toBeGreaterThan(0.5)
    expect(gap(near)).toBeLessThan(0.2)
    expect(POND_DEEP).toHaveLength(32)
  })

  it('O3 floats three lily pads clear of the water edge', () => {
    expect(PADS).toHaveLength(3)
    const water = toPairs(POND_WATER)
    for (const [x, y, r] of PADS) {
      expect(inside(water, x, y), `${x},${y}`).toBe(true)
      for (let k = 0; k < POND_WATER.length; k++) {
        const a = POND_WATER[k]!
        const b = POND_WATER[(k + 1) % POND_WATER.length]!
        const [dx, dy] = [b.x - a.x, b.y - a.y]
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)))
        expect(Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)) - r).toBeGreaterThan(1)
      }
    }
  })
})
