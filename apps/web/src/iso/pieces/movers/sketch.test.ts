// The drawing helpers the movers and halls share: many small parts in one
// polygon, the seen sides of a prism in one polygon, and a box that bounds
// what was drawn.
import { describe, expect, it } from 'vitest'
import { project, screenBounds } from '../../iso'
import { flat } from '../../shapes'
import { ball, chain, sides, sketch, THIN, type P3 } from './sketch'

// Signed area of a ring of world points as it lands on screen.
function area(list: P3[]): number {
  const p = flat(list)
  let a = 0
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length
    a += p[i]! * p[j + 1]! - p[j]! * p[i + 1]!
  }
  return a / 2
}

// A window on the wall y = 0: enters at its lower left, leaves at its lower right.
const pane = (u: number): P3[] => [[u, 0, 1], [u, 0, 2], [u + 1, 0, 2], [u + 1, 0, 1]]
const edges = (list: P3[]) => list.map((p, i) => `${p.join(',')}>${list[(i + 1) % list.length]!.join(',')}`)

describe('chain', () => {
  it('leaves one loop as it is', () => {
    expect(chain([pane(0)])).toEqual(pane(0))
  })

  it('closes every loop, so the ring fills each of them', () => {
    const ring = chain([pane(0), pane(3), pane(6)])
    expect(area(ring)).toBeCloseTo(3 * area(pane(0)), 6)
  })

  it('walks each bridge once out and once back, so a bridge holds no area', () => {
    const e = edges(chain([pane(0), pane(3)]))
    expect(e).toContain('1,0,1>3,0,1')
    expect(e).toContain('3,0,1>1,0,1')
  })

  it('never repeats a point twice in a row', () => {
    const corner: P3[] = [[2, 0, 1]]
    const ring = chain([pane(0), corner, pane(3)])
    for (let i = 0; i < ring.length; i++) expect(ring[i]).not.toEqual(ring[(i + 1) % ring.length])
    expect(area(ring)).toBeCloseTo(2 * area(pane(0)), 6)
  })
})

describe('sides', () => {
  const square: [number, number][] = [[0, 0], [2, 0], [2, 2], [0, 2]]

  it('draws the two faces a viewer sees, and not the far ones', () => {
    const ring = sides(square, 0, 1)
    const has = (p: P3) => ring.some((q) => q.join() === p.join())
    for (const z of [0, 1]) {
      expect(has([2, 0, z])).toBe(true)
      expect(has([2, 2, z])).toBe(true)
      expect(has([0, 2, z])).toBe(true)
      expect(has([0, 0, z])).toBe(false)
    }
  })

  it('draws the crease between two seen faces', () => {
    const e = edges(sides(square, 0, 1))
    expect(e.some((s) => s === '2,2,1>2,2,0' || s === '2,2,0>2,2,1')).toBe(true)
  })

  it('gives the same faces whichever way the footprint winds', () => {
    const a = sides(square, 0, 1)
    const b = sides([...square].reverse(), 0, 1)
    expect(Math.abs(area(a))).toBeCloseTo(Math.abs(area(b)), 6)
    expect(Math.abs(area(a))).toBeGreaterThan(0)
  })
})

describe('ball', () => {
  it('is a circle on screen around its centre', () => {
    const c: P3 = [3, 5, 2]
    const o = project(...c)
    for (const p of ball(c, 0.5)) {
      const s = project(...p)
      expect(Math.hypot(s.x - o.x, s.y - o.y)).toBeCloseTo(0.5, 6)
    }
  })
})

describe('sketch', () => {
  it('bounds every point it drew', () => {
    const s = sketch()
    s.poly([[0, 0, 0], [4, 0, 0], [4, 2, 0]], '#fff')
    s.line([[1, 1, 0], [1, 1, 5]], THIN)
    expect(s.box()).toEqual({ x: 0, y: 0, z: 0, w: 4, d: 2, h: 5 })
  })

  it('makes one shape for each call, in the order drawn', () => {
    const s = sketch()
    s.poly([[0, 0, 0], [4, 0, 0], [4, 2, 0]], '#fff')
    s.line([[1, 1, 0], [1, 1, 5]], THIN)
    const item = s.item('thing', 0)
    expect(item.shapes.map((x) => x.kind)).toEqual(['poly', 'line'])
    expect(item.id).toBe('thing')
    expect(item.box).toEqual(s.box())
  })

  it('wobbles its shapes, never farther than the wobble', () => {
    const s = sketch()
    s.poly([[0, 0, 0], [4, 0, 0], [4, 2, 0]], '#fff')
    const amp = 0.1
    const item = s.item('thing', amp)
    const shape = item.shapes[0]!
    if (shape.kind !== 'poly') throw new Error('not a poly')
    expect(shape.pts.length).toBeGreaterThan(6)
    const r = screenBounds(item.box)
    for (let i = 0; i < shape.pts.length; i += 2) {
      expect(shape.pts[i]!).toBeGreaterThanOrEqual(r.x - amp)
      expect(shape.pts[i]!).toBeLessThanOrEqual(r.x + r.w + amp)
      expect(shape.pts[i + 1]!).toBeGreaterThanOrEqual(r.y - amp)
      expect(shape.pts[i + 1]!).toBeLessThanOrEqual(r.y + r.h + amp)
    }
  })
})
