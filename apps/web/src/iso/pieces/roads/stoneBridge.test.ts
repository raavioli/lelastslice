// The stone bridge span of a trunk road: stone piers and a girder below, a red
// rail along each kerb (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Roads and bridges" 3 and the
// "Stone bridge span" row: 4 shapes).
import { describe, expect, it } from 'vitest'
import type { DrawItem, Shape } from '../../drawlist'
import { project, screenBounds } from '../../iso'
import { C, shade } from '../../shapes'
import { checkPiece, drawnElements } from '../harness'
import { RE, ZI, type Span } from './network'
import { STONE_BRIDGE_SHAPES, stoneBridge } from './stoneBridge'

const span = (more: Partial<Span> = {}): Span => ({ id: 'trunk/x/span/2', road: 'trunk/x', style: 'stone', axis: 'x', at: 0, from: -50.5, to: -13.5, ...more })
const id = 'trunk/x/span/2'
const polyOf = (s: Shape | undefined) => {
  if (s?.kind !== 'poly') throw new Error('not a polygon')
  return s
}
const lineOf = (s: Shape | undefined) => {
  if (s?.kind !== 'line') throw new Error('not a line')
  return s
}
const ys = (pts: number[]) => pts.filter((_, i) => i % 2 === 1)

describe('the stone bridge span', () => {
  it('follows the five piece rules, with 4 shapes', () => {
    expect(STONE_BRIDGE_SHAPES).toBe(4)
    for (const s of [span(), span({ axis: 'y', road: 'trunk/y' }), span({ from: 141.5, to: 230 }), span({ from: 0, to: 5 })]) {
      checkPiece({ name: 'stone bridge', build: () => stoneBridge(s), elements: STONE_BRIDGE_SHAPES })
    }
  })

  it('splits its 4 shapes: 2 in the below item, 1 in each rail item', () => {
    const [below, far, near] = stoneBridge(span()) as [DrawItem, DrawItem, DrawItem]
    expect([below.id, far.id, near.id]).toEqual([`${id}/below`, `${id}/far`, `${id}/near`])
    expect([below, far, near].map((it) => drawnElements([it]))).toEqual([2, 1, 1])
  })

  it('is scenery: no name, no hit, and a click goes through', () => {
    for (const it of stoneBridge(span())) {
      expect(it.inert).toBe(true)
      expect(it.hit).toBeUndefined()
      expect(it.primary).toBeUndefined()
    }
  })

  it('draws stone piers under a stone girder, on the side facing the viewer', () => {
    const [below] = stoneBridge(span()) as [DrawItem]
    const [piers, girder] = below.shapes
    expect(polyOf(piers).fill).toBe(shade(C.paper, 0.22))
    expect(polyOf(girder).fill).toBe(shade(C.paper, 0.1))
    // The girder is a band 0.7 deep under the deck edge, along the near kerb, the whole span long.
    const g = polyOf(girder)
    expect(g.pts).toHaveLength(8)
    const face = screenBounds({ x: -50.5, y: RE, z: ZI - 0.7, w: 37, d: 0, h: 0.7 })
    expect(Math.min(...ys(g.pts))).toBeCloseTo(face.y, 3)
    expect(Math.max(...ys(g.pts))).toBeCloseTo(face.y + face.h, 3)
    // The piers stand in the water: the foot of the last one, nearest the viewer, is at z = 0.
    const foot = project(-50.5 + (37 * 5) / 6 + 0.5, RE, 0)
    expect(Math.max(...ys(polyOf(piers).pts))).toBeCloseTo(foot.y, 3)
  })

  it('stands on one pier for every 6 world units or so, and never on none', () => {
    // The piers are the teeth of one comb, and each tooth adds four corners to it.
    const teeth = (s: Span) => polyOf(stoneBridge(s)[0]!.shapes[0]).pts.length / 2 / 4
    expect(teeth(span())).toBe(5) // 37 units: 6 bays
    expect(teeth(span({ from: 141.5, to: 230 }))).toBe(14)
    expect(teeth(span({ from: 0, to: 5 }))).toBe(1)
  })

  it('draws each rail as one red line with posts, one rail height above the deck', () => {
    const [, far, near] = stoneBridge(span()) as [DrawItem, DrawItem, DrawItem]
    for (const rail of [far, near]) {
      const l = lineOf(rail.shapes[0])
      expect(l.stroke).toMatchObject({ color: C.tomato, width: 1.6, unit: 'px' })
      expect(l.stroke.dash).toBeUndefined()
    }
  })

  it('is the same span along y as along x, mirrored', () => {
    const a = stoneBridge(span())
    const b = stoneBridge(span({ axis: 'y' }))
    expect(b.map((it) => drawnElements([it]))).toEqual(a.map((it) => drawnElements([it])))
    const [ba, bb] = [a[0]!.box, b[0]!.box]
    expect([bb.x, bb.y, bb.w, bb.d, bb.z, bb.h]).toEqual([ba.y, ba.x, ba.d, ba.w, ba.z, ba.h])
  })
})
