// A bridge span is three items, each with its own depth box, and a bus on the
// span sorts between them: after the below item and the far rail, before the
// near rail, each pair by a separating axis (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece
// catalogue" rule 2 and "Motion and reduced motion").
import { describe, expect, it } from 'vitest'
import { compareBoxes } from '../../depth'
import type { DrawItem } from '../../drawlist'
import { unproject, ZS, type Box3 } from '../../iso'
import { checkPiece, type PieceSpec } from '../harness'
import { RE, RHW, ZI, type Join, type Span } from './network'
import { RAIL_H, railRange } from './span'
import { stoneBridge } from './stoneBridge'
import { woodenBridge } from './woodenBridge'

const span = (more: Partial<Span> = {}): Span => ({ id: 'span', road: 'trunk/x', style: 'stone', axis: 'x', at: 0, from: -50.5, to: -13.5, ...more })
const crossing: Join = { near: true, far: true }

// A bus box bounds its whole run, stays between the kerbs and starts at the island top.
const bus = (axis: 'x' | 'y', at: number, from: number, to: number): Box3 =>
  axis === 'x' ? { x: from, y: at - RHW, z: ZI, w: to - from, d: 2 * RHW, h: 3 } : { x: at - RHW, y: from, z: ZI, w: 2 * RHW, d: to - from, h: 3 }

const crossed = (s: Span, build: (s: Span) => DrawItem[], elements: number): PieceSpec => ({
  name: `${s.style} span along ${s.axis}`,
  build: () => build(s),
  elements,
  // The run starts on one island and ends on the next, so it is longer than the span.
  probes: [{ id: 'bus', box: bus(s.axis, s.at, s.from - 20, s.to + 20) }],
  before: [
    [`${s.id}/below`, 'bus'],
    [`${s.id}/far`, 'bus'],
    ['bus', `${s.id}/near`],
  ],
})

const item = (items: DrawItem[], id: string): DrawItem => {
  const it = items.find((x) => x.id === id)
  if (!it) throw new Error(`no item called ${id}`)
  return it
}

// Where a rail's points lie along its road, and how high. A rail stands on one kerb,
// so its place across the road is known and the height of each point follows from it.
const railPoints = (it: DrawItem, s: Span, side: 'far' | 'near'): { along: number; z: number }[] => {
  const line = it.shapes[0]!
  if (line.kind !== 'line') throw new Error('a rail is one line')
  const across = s.at + (side === 'near' ? RE : -RE)
  const out: { along: number; z: number }[] = []
  for (let i = 0; i < line.pts.length; i += 2) {
    const [sx, sy] = [line.pts[i]!, line.pts[i + 1]!]
    const z = s.axis === 'x' ? (across + sx / 2 - sy) / ZS : (across - sx / 2 - sy) / ZS
    const w = unproject(sx, sy, z)
    out.push({ along: s.axis === 'x' ? w.x : w.y, z })
  }
  return out
}

describe('a bus on a bridge span', () => {
  it('sorts after the below item and the far rail and before the near rail, on a stone span', () => {
    checkPiece(crossed(span(), stoneBridge, 4))
    checkPiece(crossed(span({ road: 'trunk/y', axis: 'y' }), stoneBridge, 4))
    checkPiece(crossed(span({ from: 141.5, to: 230 }), stoneBridge, 4))
  })

  it('sorts after the below item and the far rail and before the near rail, on a wooden span', () => {
    const wood = { road: 'ring/1/x/high', style: 'wood' as const, at: 64 }
    checkPiece(crossed(span(wood), woodenBridge, 6))
    checkPiece(crossed(span({ ...wood, road: 'ring/1/y/low', axis: 'y', at: -64 }), woodenBridge, 6))
  })

  it('gives each span three items: below, far rail, near rail', () => {
    for (const items of [stoneBridge(span()), woodenBridge(span({ style: 'wood' }))]) {
      expect(items.map((it) => it.id)).toEqual(['span/below', 'span/far', 'span/near'])
      for (const it of items) expect(it).toMatchObject({ inert: true })
    }
  })

  it('stops the below box at the island top, where the bus box starts', () => {
    for (const items of [stoneBridge(span()), woodenBridge(span({ style: 'wood' }))]) {
      const below = item(items, 'span/below').box
      expect(below.z).toBe(0)
      expect(below.z + below.h).toBe(ZI)
      expect(bus('x', 0, -70, 0).z).toBe(ZI)
    }
  })

  it('keeps both rail boxes off the carriageway, one along each kerb', () => {
    for (const s of [span(), span({ axis: 'y', at: 64 })]) {
      const items = stoneBridge(s)
      const across = (b: Box3): [number, number] => (s.axis === 'x' ? [b.y, b.y + b.d] : [b.x, b.x + b.w])
      expect(across(item(items, 'span/far').box)).toEqual([s.at - RE, s.at - RHW])
      expect(across(item(items, 'span/near').box)).toEqual([s.at + RHW, s.at + RE])
      for (const id of ['span/far', 'span/near']) {
        const b = item(items, id).box
        expect([b.z, b.z + b.h]).toEqual([ZI, ZI + RAIL_H])
      }
    }
  })

  it('fails, as one box for the whole bridge would: the harness sees the overlap', () => {
    const one = (s: Span): DrawItem[] => {
      const [below, far, near] = stoneBridge(s) as [DrawItem, DrawItem, DrawItem]
      return [{ ...below, box: { ...below.box, h: ZI + RAIL_H } }, far, near]
    }
    expect(() => checkPiece(crossed(span(), one, 4))).toThrow(/depth: span\/below and bus overlap, so centre depth would decide/)
  })
})

describe('a rail where another road joins or crosses the span', () => {
  // Ring road 2 along y crosses the trunk along x over water, at (128, 0).
  const south = span({ id: 'south', road: 'ring/2/y/high', style: 'wood', axis: 'y', at: 128, from: -100, to: 0, joinTo: crossing })
  const north = span({ id: 'north', road: 'ring/2/y/high', style: 'wood', axis: 'y', at: 128, from: 0, to: 49.5, joinFrom: crossing })
  const west = span({ id: 'west', from: 77.5, to: 128, joinTo: crossing })
  const east = span({ id: 'east', from: 128, to: 230, joinFrom: crossing })
  const trunkBus = { id: 'bus', box: bus('x', 0, 60, 230) }
  const ringBus = { id: 'bus', box: bus('y', 128, -128, 128) }

  it('stops at the kerb of that road', () => {
    expect(railRange(south, 'far')).toEqual([-100, -RE])
    expect(railRange(south, 'near')).toEqual([-100, -RE])
    expect(railRange(north, 'far')).toEqual([RE, 49.5])
    expect(railRange(west, 'near')).toEqual([77.5, 128 - RE])
    expect(railRange(east, 'far')).toEqual([128 + RE, 230])
  })

  it('lays no rail point across the carriageway of the crossing road', () => {
    const cases: [Span, DrawItem[], number][] = [
      [south, woodenBridge(south), 0],
      [north, woodenBridge(north), 0],
      [west, stoneBridge(west), 128],
      [east, stoneBridge(east), 128],
    ]
    for (const [s, items, centre] of cases) {
      for (const side of ['far', 'near'] as const) {
        const points = railPoints(item(items, `${s.id}/${side}`), s, side)
        expect(points.length).toBeGreaterThan(4)
        for (const p of points) {
          expect(Math.abs(p.along - centre), `${s.id}/${side} at ${p.along}`).toBeGreaterThanOrEqual(RE - 0.002)
          expect(Math.min(Math.abs(p.z - ZI), Math.abs(p.z - ZI - RAIL_H)), `${s.id}/${side} at height ${p.z}`).toBeLessThan(0.002)
        }
      }
    }
  })

  it('lets a bus on the trunk pass between the wooden rails of the road it crosses', () => {
    checkPiece({
      name: 'wooden span before the crossing',
      build: () => woodenBridge(south),
      elements: 6,
      probes: [trunkBus],
      before: [
        ['south/below', 'bus'],
        ['south/far', 'bus'],
        ['south/near', 'bus'],
      ],
    })
    // Past the crossing the deck is lower and nearer than the bus, so the two never share a pixel
    // and no order is asked of them; both rails come after the bus.
    expect(compareBoxes(item(woodenBridge(north), 'north/below').box, trunkBus.box)).toBe(0)
    checkPiece({
      name: 'wooden span past the crossing',
      build: () => woodenBridge(north),
      elements: 6,
      probes: [trunkBus],
      before: [
        ['bus', 'north/far'],
        ['bus', 'north/near'],
      ],
    })
  })

  it('lets a bus on the ring pass between the stone rails of the trunk it crosses', () => {
    checkPiece({
      name: 'stone span before the crossing',
      build: () => stoneBridge(west),
      elements: 4,
      probes: [ringBus],
      before: [
        ['west/below', 'bus'],
        ['west/far', 'bus'],
        ['west/near', 'bus'],
      ],
    })
    checkPiece({
      name: 'stone span past the crossing',
      build: () => stoneBridge(east),
      elements: 4,
      probes: [ringBus],
      before: [
        ['bus', 'east/far'],
        ['bus', 'east/near'],
      ],
    })
  })

  it('wraps the outer corner where a ring road turns over water', () => {
    // At (128, 128) the side along y leaves on the far side of the side along x, and the other way round.
    const corner: Join = { near: false, far: true }
    const alongX = span({ id: 'x', road: 'ring/2/x/high', style: 'wood', at: 128, from: 78, to: 128, joinTo: corner })
    const alongY = span({ id: 'y', road: 'ring/2/y/high', style: 'wood', axis: 'y', at: 128, from: 78, to: 128, joinTo: corner })
    for (const s of [alongX, alongY]) {
      expect(railRange(s, 'far')).toEqual([78, 128 - RE])
      expect(railRange(s, 'near')).toEqual([78, 128 + RE])
    }
    // A bus turning nowhere: each runs to the corner on its own road, inside the other road's rails.
    checkPiece({
      name: 'corner, side along x',
      build: () => woodenBridge(alongX),
      elements: 6,
      probes: [{ id: 'bus', box: bus('y', 128, 0, 128 + RHW) }],
      before: [
        ['x/below', 'bus'],
        ['x/far', 'bus'],
        ['bus', 'x/near'],
      ],
    })
  })

  it('refuses a span too short to carry a rail', () => {
    expect(() => stoneBridge(span({ from: 0, to: 0.3 }))).toThrow(/span is too short for a rail/)
    expect(() => woodenBridge(span({ style: 'wood', from: 126, to: 128, joinTo: crossing }))).toThrow(/span is too short for a rail/)
  })
})
