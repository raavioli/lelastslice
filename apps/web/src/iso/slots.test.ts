import { describe, expect, it } from 'vitest'
import { PITCH, RESERVED_SLOTS, freeSlots, isletSite, slotCentre, slotOrder, type Slot } from './slots'

const key = (s: Slot) => `${s.i},${s.j}`
const ring = (r: number) => slotOrder(r).filter((s) => Math.abs(s.i) + Math.abs(s.j) === r)
const pairs = (r: number) => ring(r).map((s) => [s.i, s.j])

// backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Slot order".
describe('slotOrder', () => {
  it('walks Manhattan rings outward from the plaza', () => {
    const order = slotOrder(4)
    const radii = order.map((s) => Math.abs(s.i) + Math.abs(s.j))
    expect(radii).toEqual([...radii].sort((a, b) => a - b)) // rule: ring-outward
    // 4r slots a ring, less the reserved (1, 0) on ring 1.
    expect(order.length).toBe(3 + 8 + 12 + 16)
    expect(new Set(order.map(key)).size).toBe(order.length)
  })

  it('ring 1 order is (-1,0) (0,-1) (0,1), with (1,0) skipped', () => {
    expect(pairs(1)).toEqual([[-1, 0], [0, -1], [0, 1]])
  })

  it('ring 2 order is (-1,-1) (0,-2) (1,-1) (2,0) (1,1) (0,2) (-1,1) (-2,0)', () => {
    expect(pairs(2)).toEqual([[-1, -1], [0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1], [-2, 0]]) // rule: ring-clockwise
  })

  it('ring 3 order starts at (-2,-1) and runs clockwise on screen', () => {
    expect(pairs(3)).toEqual([
      [-2, -1], [-1, -2], [0, -3], [1, -2], [2, -1], [3, 0], [2, 1], [1, 2], [0, 3], [-1, 2], [-2, 1], [-3, 0],
    ])
  })

  it('skips every non-school slot (0,0 hub, 1,0 sports)', () => {
    const keys = slotOrder(5).map(key)
    for (const r of RESERVED_SLOTS) expect(keys, key(r)).not.toContain(key(r)) // rule: reserved-skipped
    expect(RESERVED_SLOTS.map(key).sort()).toEqual(['0,0', '1,0'])
  })

  it('never returns slot 0,0', () => {
    expect(slotOrder(6).map(key)).not.toContain('0,0')
  })
})

describe('freeSlots', () => {
  it('the next school takes the first empty slot', () => {
    expect(freeSlots([], 1)).toEqual([{ i: -1, j: 0 }])
    expect(freeSlots([{ i: -1, j: 0 }, { i: 0, j: -1 }, { i: 0, j: 1 }], 1)).toEqual([{ i: -1, j: -1 }])
  })

  it('with three schools on ring 1 the eight plots are the eight slots of ring 2', () => {
    const held = [{ i: -1, j: 0 }, { i: 0, j: -1 }, { i: 0, j: 1 }]
    expect(freeSlots(held, 8).map((s) => [s.i, s.j])).toEqual(pairs(2)) // rule: free-first
  })

  it('a school off the ring order leaves the order alone, and a taken slot is passed over', () => {
    const held = [{ i: 0, j: -2 }]
    expect(freeSlots(held, 4).map((s) => [s.i, s.j])).toEqual([[-1, 0], [0, -1], [0, 1], [-1, -1]])
  })
})

describe('slotCentre', () => {
  it('is the world point (PITCH i, PITCH j)', () => {
    expect(PITCH).toBe(64)
    expect(slotCentre({ i: 2, j: -1 })).toEqual({ x: 128, y: -64 })
  })
})

// backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Island sizes and the islet".
describe('isletSite', () => {
  const demo: Slot[] = [{ i: -1, j: 0 }, { i: 0, j: -1 }, { i: 0, j: 1 }]

  it('is (42, 42) for the demo fixture, where the stills have it', () => {
    expect(isletSite(demo)).toEqual({ x: 42, y: 42 })
  })

  it('moves when a school stands on slot (1, 1), with no other change', () => {
    const site = isletSite([...demo, { i: 1, j: 1 }]) // rule: islet-slot-held
    expect(site).not.toEqual({ x: 42, y: 42 })
    expect(site).toEqual({ x: -42, y: -42 }) // candidate (-1, -1), the next in slot order after (1, 1)
  })

  it('takes the first candidate that keeps the gap rule', () => {
    const calls: { x: number; y: number }[] = []
    const site = isletSite(demo, (p) => {
      calls.push(p)
      return calls.length === 3 // rule: islet-gap
    })
    expect(calls[0]).toEqual({ x: 42, y: 42 })
    expect(calls.length).toBe(3)
    expect(site).toEqual(calls[2])
    expect(new Set(calls.map((p) => `${p.x},${p.y}`)).size).toBe(3)
  })

  it('only offers slots with neither index 0', () => {
    const seen: { x: number; y: number }[] = []
    isletSite(demo, (p) => (seen.push(p), seen.length === 12))
    for (const p of seen) {
      expect(p.x === 0 || p.y === 0).toBe(false)
      expect(Math.abs(p.x) % 64).not.toBe(0) // 22 short of a slot centre
    }
  })

  it('points toward the plaza along both axes, from a negative slot and a mixed one', () => {
    const seen: { x: number; y: number }[] = []
    isletSite(demo, (p) => (seen.push(p), seen.length === 3))
    expect(seen[1]).toEqual({ x: -42, y: -42 }) // slot (-1, -1)
    expect(seen[2]).toEqual({ x: 42, y: -42 }) // slot (1, -1)
  })
})
