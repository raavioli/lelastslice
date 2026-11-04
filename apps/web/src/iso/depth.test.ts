import { describe, expect, it } from 'vitest'
import { compareBoxes, depthSort } from './depth'
import type { Box3 } from './iso'

const box = (x: number, y: number, z: number, w: number, d: number, h: number): Box3 => ({ x, y, z, w, d, h })

// Index of each name in the painted order.
function rank(named: Record<string, Box3>): Record<string, number> {
  const names = Object.keys(named)
  const order = depthSort(names.map((n) => named[n]!))
  return Object.fromEntries(order.map((i, pos) => [names[i]!, pos]))
}

describe('compareBoxes', () => {
  it('puts the box on the low side of a separating axis first', () => {
    const a = box(0, 0, 0, 1, 1, 1)
    expect(compareBoxes(a, box(1, 0, 0, 1, 1, 1))).toBe(-1) // b nearer on x
    expect(compareBoxes(a, box(0, 1, 0, 1, 1, 1))).toBe(-1) // b nearer on y
    expect(compareBoxes(a, box(0, 0, 1, 1, 1, 1))).toBe(-1) // b on top
    expect(compareBoxes(box(1, 0, 0, 1, 1, 1), a)).toBe(1)
  })

  it('gives no constraint when the boxes are split along opposite axes', () => {
    // a is lower on x but higher on y: they sit side by side on screen.
    expect(compareBoxes(box(0, 2, 0, 1, 1, 1), box(2, 0, 0, 1, 1, 1))).toBe(0)
  })
})

describe('depthSort', () => {
  it('paints a known scene back to front', () => {
    // A long flat floor, a back wall, a counter of three stations, an oven
    // on the middle station, a sign in front of the counter, and a tall
    // pillar to the right that the counter's end must not overdraw.
    const r = rank({
      floor: box(0, 0, 0, 10, 10, 0.2),
      backWall: box(0, -0.5, 0, 10, 0.5, 3),
      s1: box(1, 2, 0.2, 2, 1, 1),
      s2: box(3, 2, 0.2, 2, 1, 1),
      s3: box(5, 2, 0.2, 2, 1, 1),
      oven: box(3.5, 2.1, 1.2, 1, 0.5, 0.7),
      sign: box(3, 4, 0.2, 0.5, 0.5, 2),
      pillar: box(7.5, 1.5, 0.2, 1, 1, 4),
    })
    // Every box stands on the floor, so the floor comes first.
    for (const k of ['s1', 's2', 's3', 'oven', 'sign', 'pillar']) expect(r.floor).toBeLessThan(r[k]!)
    // The back wall is behind everything that stands in front of it.
    for (const k of ['s1', 's2', 's3', 'oven', 'sign', 'pillar']) expect(r.backWall).toBeLessThan(r[k]!)
    // Along the counter, left to right on x.
    expect(r.s1).toBeLessThan(r.s2!)
    expect(r.s2).toBeLessThan(r.s3!)
    // The oven sits on s2 and overlaps s3's footprint on screen; s3 is nearer on x.
    expect(r.s2).toBeLessThan(r.oven!)
    expect(r.oven).toBeLessThan(r.s3!)
    // The sign is in front of the counter on y.
    expect(r.s2).toBeLessThan(r.sign!)
    // The pillar is nearer on x than s3.
    expect(r.s3).toBeLessThan(r.pillar!)
  })

  it('is independent of input order', () => {
    const boxes = [
      box(0, 0, 0, 4, 4, 0.1),
      box(0, 0, 0.1, 1, 1, 1),
      box(1, 0, 0.1, 1, 1, 1),
      box(0, 1, 0.1, 1, 1, 1),
      box(1, 1, 0.1, 1, 1, 1),
      box(0.25, 0.25, 1.1, 0.5, 0.5, 0.5),
    ]
    const ids = boxes.map((_, i) => i)
    const forward = depthSort(boxes)
    const reversedInput = [...ids].reverse()
    const back = depthSort(reversedInput.map((i) => boxes[i]!)).map((k) => reversedInput[k]!)
    // Each constrained pair keeps its relative order either way.
    const pos = (order: number[]) => Object.fromEntries(order.map((v, p) => [v, p]))
    const f = pos(forward)
    const b = pos(back)
    for (const [lo, hi] of [
      [0, 1],
      [1, 2],
      [1, 3],
      [2, 4],
      [3, 4],
      [1, 5],
    ] as const) {
      expect(f[lo]!).toBeLessThan(f[hi]!)
      expect(b[lo]!).toBeLessThan(b[hi]!)
    }
  })

  it('beats a naive centre depth sort where that sort is wrong', () => {
    // A long counter behind (on y) a small box whose centre is shallower.
    // Centre depth alone would draw the small box first and the counter over it.
    const long = box(0, 0, 0, 20, 1, 1)
    const small = box(0, 1, 0, 1, 1, 1)
    const naive = [long, small].map((b) => b.x + b.w / 2 + b.y + b.d / 2)
    expect(naive[0]!).toBeGreaterThan(naive[1]!) // the trap is real
    const order = depthSort([long, small])
    expect(order).toEqual([0, 1])
  })
})
