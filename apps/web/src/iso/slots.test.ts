import { describe, expect, it } from 'vitest'
import { PITCH, RESERVED_SLOTS, freeLandSlots, freeSlots, slotCentre, slotOrder, type Slot } from './slots'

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

// LLS-171 slice 1: the peninsula holds five school slots (land.ts LAND_SLOTS); a slot no school holds is a plot.
describe('freeLandSlots', () => {
  it('lists the free land slots in slot order', () => {
    expect(freeLandSlots([]).map((s) => [s.i, s.j])).toEqual([[-1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]])
    expect(freeLandSlots([{ i: -1, j: 0 }, { i: 0, j: -1 }, { i: 0, j: 1 }]).map((s) => [s.i, s.j])).toEqual([[-1, -1], [1, 1]])
    // A school on a slot off the peninsula takes nothing from the plots.
    expect(freeLandSlots([{ i: 2, j: 1 }]).map((s) => [s.i, s.j])).toEqual([[-1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]])
    expect(freeLandSlots([{ i: -1, j: 0 }, { i: 0, j: -1 }, { i: 0, j: 1 }, { i: -1, j: -1 }, { i: 1, j: 1 }])).toEqual([])
  })
})

describe('slotCentre', () => {
  it('is the world point (PITCH i, PITCH j)', () => {
    expect(PITCH).toBe(64)
    expect(slotCentre({ i: 2, j: -1 })).toEqual({ x: 128, y: -64 })
  })
})
