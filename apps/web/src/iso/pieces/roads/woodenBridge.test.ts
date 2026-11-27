// The wooden bridge span of a ring road: a plank deck on posts, a wooden rail
// along each kerb (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Roads and bridges" 3 and the
// "Wooden bridge span" row: 6 shapes).
import { describe, expect, it } from 'vitest'
import type { DrawItem, Shape } from '../../drawlist'
import { project } from '../../iso'
import { C, shade } from '../../shapes'
import { checkPiece, drawnElements } from '../harness'
import { RE, ZI, type Join, type Span } from './network'
import { WOOD, WOODEN_BRIDGE_SHAPES, woodenBridge } from './woodenBridge'

const id = 'ring/1/x/high/span/0'
const span = (more: Partial<Span> = {}): Span => ({ id, road: 'ring/1/x/high', style: 'wood', axis: 'x', at: 64, from: -50.5, to: -13.5, ...more })
const polyOf = (s: Shape | undefined) => {
  if (s?.kind !== 'poly') throw new Error('not a polygon')
  return s
}
const lineOf = (s: Shape | undefined) => {
  if (s?.kind !== 'line') throw new Error('not a line')
  return s
}
const inside = (pts: number[], wx: number, wy: number, z = ZI): boolean => {
  const { x, y } = project(wx, wy, z)
  let hit = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [pts[i]!, pts[i + 1]!, pts[j]!, pts[j + 1]!]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

describe('the wooden bridge span', () => {
  it('follows the five piece rules, with 6 shapes', () => {
    expect(WOODEN_BRIDGE_SHAPES).toBe(6)
    const corner: Join = { near: false, far: true }
    const crossing: Join = { near: true, far: true }
    for (const s of [span(), span({ axis: 'y', at: -64, road: 'ring/1/y/low' }), span({ from: 78, to: 128, joinTo: corner }), span({ axis: 'y', from: -128, to: 0, joinFrom: corner, joinTo: crossing })]) {
      checkPiece({ name: 'wooden bridge', build: () => woodenBridge(s), elements: WOODEN_BRIDGE_SHAPES })
    }
  })

  it('splits its 6 shapes: 4 in the below item, 1 in each rail item', () => {
    const [below, far, near] = woodenBridge(span()) as [DrawItem, DrawItem, DrawItem]
    expect([below.id, far.id, near.id]).toEqual([`${id}/below`, `${id}/far`, `${id}/near`])
    expect([below, far, near].map((it) => drawnElements([it]))).toEqual([4, 1, 1])
  })

  it('is scenery: no name, no hit, and a click goes through', () => {
    for (const it of woodenBridge(span())) {
      expect(it.inert).toBe(true)
      expect(it.hit).toBeUndefined()
      expect(it.primary).toBeUndefined()
    }
  })

  it('paints a plank deck, its planks, the posts and the girder, in that order', () => {
    const [deck, planks, posts, girder] = woodenBridge(span())[0]!.shapes
    expect(polyOf(deck).fill).toBe(C.dough)
    expect(polyOf(planks)).toMatchObject({ fill: shade(C.dough, 0.25), stroke: null })
    expect(polyOf(posts).fill).toBe(WOOD)
    expect(polyOf(girder).fill).toBe(shade(C.dough, 0.3))
    expect(WOOD).toBe(shade(C.dough, 0.42))
  })

  it('lays the deck from kerb to kerb, the whole span long', () => {
    const deck = polyOf(woodenBridge(span())[0]!.shapes[0]).pts
    expect(deck).toHaveLength(8)
    expect(inside(deck, -50.4, 64)).toBe(true)
    expect(inside(deck, -13.6, 64)).toBe(true)
    expect(inside(deck, -30, 64 + RE - 0.05)).toBe(true)
    expect(inside(deck, -30, 64 - RE + 0.05)).toBe(true)
    expect(inside(deck, -30, 64 + RE + 0.05)).toBe(false)
    expect(inside(deck, -50.6, 64)).toBe(false)
    expect(inside(deck, -13.4, 64)).toBe(false)
  })

  it('lays a plank line every 1.2 world units, each from kerb to kerb, inside the deck', () => {
    const [deck, planks] = woodenBridge(span())[0]!.shapes
    const p = polyOf(planks).pts
    for (let k = 0; k < 30; k++) {
      const t = -50.5 + 0.6 + 1.2 * k
      expect(inside(p, t, 64), `plank ${k}`).toBe(true)
      expect(inside(p, t, 64 + RE - 0.05), `plank ${k} near kerb`).toBe(true)
      expect(inside(p, t, 64 - RE + 0.05), `plank ${k} far kerb`).toBe(true)
      expect(inside(p, t + 0.6, 64), `between planks ${k}`).toBe(false)
    }
    // No plank past the end of the deck.
    const d = polyOf(deck).pts
    const xs = (pts: number[]) => pts.filter((_, i) => i % 2 === 0)
    expect(Math.max(...xs(p))).toBeLessThanOrEqual(Math.max(...xs(d)))
    expect(Math.min(...xs(p))).toBeGreaterThanOrEqual(Math.min(...xs(d)))
  })

  it('stands on posts about every 3.5 world units, one at each end', () => {
    const teeth = (s: Span) => polyOf(woodenBridge(s)[0]!.shapes[2]).pts.length / 2 / 4
    expect(teeth(span())).toBe(12) // 37 units: 11 bays
    expect(teeth(span({ from: 0, to: 4 }))).toBe(3)
  })

  it('draws each rail as one wooden line with posts', () => {
    const [, far, near] = woodenBridge(span()) as [DrawItem, DrawItem, DrawItem]
    for (const rail of [far, near]) expect(lineOf(rail.shapes[0]).stroke).toMatchObject({ color: WOOD, width: 1.6, unit: 'px' })
  })

  it('covers a corner over water with the deck of the span along x only', () => {
    const corner: Join = { near: false, far: true }
    const alongX = polyOf(woodenBridge(span({ at: 128, from: 78, to: 128, joinTo: corner }))[0]!.shapes[0]).pts
    const alongY = polyOf(woodenBridge(span({ axis: 'y', at: 128, from: 78, to: 128, joinTo: corner }))[0]!.shapes[0]).pts
    expect(inside(alongX, 128, 128)).toBe(true)
    expect(inside(alongX, 128 + RE - 0.1, 128 + RE - 0.1)).toBe(true)
    expect(inside(alongY, 128, 128)).toBe(false)
    expect(inside(alongY, 128, 128 - RE - 0.1)).toBe(true)
  })
})
