// The road network as data: two trunks, the ring roads and the water each
// road crosses (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Roads and bridges"). Nothing is drawn here.
import { describe, expect, it } from 'vitest'
import { freeSlots, RESERVED_SLOTS, type Slot } from '../../slots'
import { deckRange, junctionsOf, LAND_LAP, RE, roadNetwork, waterSpans, type Road, type Span } from './network'

const slot = (i: number, j: number): Slot => ({ i, j })
const SPORTS = slot(1, 0)

// The slots of the two data sets (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Slots in use").
const DEMO = [slot(-1, 0), slot(0, -1), slot(0, 1)]
const COURSES = [slot(-1, 0), slot(0, 1)]

// Every slot shown: the schools, the sports island and the 8 empty plots.
const shown = (schools: Slot[]) => [...schools, SPORTS, ...freeSlots([...schools, ...RESERVED_SLOTS], 8)]

// A stand in for the islands: a square of coast tiles, 28 world units across,
// on the hub and on every slot given. A point on a tile edge belongs to the
// tile above it, as a tile lookup by Math.round would have it.
const landOn =
  (slots: Slot[]) =>
  (x: number, y: number): boolean =>
    [slot(0, 0), ...slots].some((s) => x >= 64 * s.i - 14 && x < 64 * s.i + 14 && y >= 64 * s.j - 14 && y < 64 * s.j + 14)

const road = (roads: Road[], id: string): Road => {
  const r = roads.find((x) => x.id === id)
  if (!r) throw new Error(`no road called ${id}`)
  return r
}
const on = (spans: Span[], id: string) => spans.filter((s) => s.road === id)

describe('the road network', () => {
  it('runs both trunks from -230 to 230 with the demo fixture', () => {
    const net = roadNetwork(shown(DEMO))
    expect(net.reach).toBe(2)
    expect(net.half).toBe(230)
    expect(road(net.roads, 'trunk/x')).toMatchObject({ kind: 'trunk', axis: 'x', at: 0, from: -230, to: 230 })
    expect(road(net.roads, 'trunk/y')).toMatchObject({ kind: 'trunk', axis: 'y', at: 0, from: -230, to: 230 })
  })

  it('runs both trunks from -230 to 230 with courses/campus.json, although (-2, 0) is not shown', () => {
    const slots = shown(COURSES)
    expect(slots).not.toContainEqual(slot(-2, 0))
    expect(slots).toContainEqual(slot(2, 0))
    const net = roadNetwork(slots)
    expect(road(net.roads, 'trunk/x')).toMatchObject({ from: -230, to: 230 })
    expect(road(net.roads, 'trunk/y')).toMatchObject({ from: -230, to: 230 })
  })

  it('runs a trunk 102 world units past the last slot shown, the same both ways', () => {
    expect(roadNetwork([SPORTS]).half).toBe(64 + 102)
    expect(roadNetwork([SPORTS, slot(0, -3)]).half).toBe(3 * 64 + 102)
    const net = roadNetwork([SPORTS, slot(0, -3)])
    for (const id of ['trunk/x', 'trunk/y']) expect(road(net.roads, id)).toMatchObject({ from: -294, to: 294 })
  })

  it('always draws ring road 1, joining (64, 64), (64, -64), (-64, 64) and (-64, -64)', () => {
    const net = roadNetwork([])
    expect(net.rings).toEqual([1])
    const ring = net.roads.filter((r) => r.kind === 'ring')
    expect(ring.map((r) => r.id).sort()).toEqual(['ring/1/x/high', 'ring/1/x/low', 'ring/1/y/high', 'ring/1/y/low'])
    for (const r of ring) expect(r).toMatchObject({ from: -64, to: 64 })
    expect(ring.map((r) => `${r.axis} ${r.at}`).sort()).toEqual(['x -64', 'x 64', 'y -64', 'y 64'])
  })

  it('draws a ring road above 1, whole, once a slot shown sits on it off both trunks', () => {
    expect(roadNetwork(shown(DEMO)).rings).toEqual([1]) // (2, 0) and (0, 2) sit on ring road 2, but on a trunk
    const net = roadNetwork([...shown(DEMO), slot(2, 1)])
    expect(net.rings).toEqual([1, 2])
    const ring2 = net.roads.filter((r) => r.id.startsWith('ring/2/'))
    expect(ring2).toHaveLength(4)
    for (const r of ring2) expect(r).toMatchObject({ kind: 'ring', from: -128, to: 128 })
    expect(roadNetwork([SPORTS, slot(-3, 2)]).rings).toEqual([1, 3])
  })

  it('keeps every road straight, on a lattice line', () => {
    const net = roadNetwork([...shown(DEMO), slot(2, 1)])
    expect(net.roads).toHaveLength(2 + 4 + 4)
    expect(new Set(net.roads.map((r) => r.id)).size).toBe(net.roads.length)
    for (const r of net.roads) {
      expect(['x', 'y']).toContain(r.axis)
      expect(Math.abs(r.at % 64)).toBe(0)
      expect(r.from).toBeLessThan(r.to)
    }
  })

  it('knows where roads meet, and on which side the other road leaves', () => {
    const net = roadNetwork(shown(DEMO))
    // The near side of a road is the one facing the viewer: +y of a road along x, +x of a road along y.
    expect(junctionsOf(road(net.roads, 'trunk/x'), net.roads)).toEqual([
      { at: -64, near: true, far: true },
      { at: 0, near: true, far: true },
      { at: 64, near: true, far: true },
    ])
    expect(junctionsOf(road(net.roads, 'ring/1/x/high'), net.roads)).toEqual([
      { at: -64, near: false, far: true },
      { at: 0, near: true, far: true },
      { at: 64, near: false, far: true },
    ])
    expect(junctionsOf(road(net.roads, 'ring/1/y/low'), net.roads)).toEqual([
      { at: -64, near: true, far: false },
      { at: 0, near: true, far: true },
      { at: 64, near: true, far: false },
    ])
  })
})

describe('water spans', () => {
  const slots = shown(DEMO)
  const net = roadNetwork(slots)
  const spans = waterSpans(net, landOn(slots))

  it('gives one span for each unbroken stretch of water', () => {
    expect(on(spans, 'trunk/x').map((s) => [s.from, s.to])).toEqual([
      [-230, -141.5],
      [-114.5, -77.5],
      [-50.5, -13.5],
      [13.5, 50.5],
      [77.5, 114.5],
      [141.5, 230],
    ])
    expect(on(spans, 'ring/1/y/high').map((s) => [s.from, s.to])).toEqual([
      [-50.5, -13.5],
      [13.5, 50.5],
    ])
    expect(spans).toHaveLength(6 + 6 + 4 * 2)
    expect(new Set(spans.map((s) => s.id)).size).toBe(spans.length)
  })

  it('makes a trunk span a stone bridge and a ring span a wooden bridge', () => {
    for (const s of spans) expect(s.style).toBe(s.road.startsWith('trunk/') ? 'stone' : 'wood')
    expect(spans.filter((s) => s.style === 'stone')).toHaveLength(12)
    expect(spans.filter((s) => s.style === 'wood')).toHaveLength(8)
  })

  it('carries the axis and the lattice line of its road', () => {
    for (const s of spans) {
      const r = road(net.roads, s.road)
      expect([s.axis, s.at]).toEqual([r.axis, r.at])
      expect(s.from).toBeGreaterThanOrEqual(r.from)
      expect(s.to).toBeLessThanOrEqual(r.to)
    }
  })

  it('ends every span on land, but for the end of a trunk out at sea', () => {
    const isLand = landOn(slots)
    const point = (s: Span, t: number): [number, number] => (s.axis === 'x' ? [t, s.at] : [s.at, t])
    let ends = 0
    for (const s of spans) {
      for (const t of [s.from, s.to]) {
        if (Math.abs(t) === net.half) continue
        expect(isLand(...point(s, t)), `${s.id} at ${t}`).toBe(true)
        ends++
      }
    }
    expect(ends).toBe(2 * spans.length - 4)
  })

  it('laps onto the land by the same half unit at both ends', () => {
    expect(LAND_LAP).toBe(0.5)
    const s = on(spans, 'trunk/y')[2]!
    expect([s.from, s.to]).toEqual([-50 - LAND_LAP, -14 + LAND_LAP])
    expect(s.joinFrom).toBeUndefined()
    expect(s.joinTo).toBeUndefined()
  })

  it('finds no span on a road that never leaves land', () => {
    expect(waterSpans(net, () => true)).toEqual([])
  })

  describe('where a road joins or crosses over water', () => {
    // A school on (2, 1) draws ring road 2. Nothing stands on (-2, 0), (2, 0) or the corners.
    const schools = [slot(-1, 0), slot(0, 1), slot(2, 1)]
    const lone = [...schools, SPORTS]
    const net2 = roadNetwork(lone)
    const spans2 = waterSpans(net2, landOn(lone))

    it('splits the stretch at the crossing, and each part knows the road passes on both sides', () => {
      expect(net2.half).toBe(230)
      expect(on(spans2, 'trunk/x').map((s) => [s.from, s.to, s.joinFrom, s.joinTo])).toEqual([
        [-230, -128, undefined, { near: true, far: true }],
        [-128, -77.5, { near: true, far: true }, undefined],
        [-50.5, -13.5, undefined, undefined],
        [13.5, 50.5, undefined, undefined],
        [77.5, 128, undefined, { near: true, far: true }],
        [128, 230, { near: true, far: true }, undefined],
      ])
    })

    it('ends a ring side at its corner, where the next side leaves on one side only', () => {
      expect(on(spans2, 'ring/2/x/low').map((s) => [s.from, s.to, s.joinFrom, s.joinTo])).toEqual([
        [-128, 0, { near: true, far: false }, { near: true, far: true }],
        [0, 128, { near: true, far: true }, { near: true, far: false }],
      ])
      const east = on(spans2, 'ring/2/y/high')
      expect(east.map((s) => [s.from, s.to])).toEqual([
        [-128, 0],
        [0, 50.5],
        [77.5, 128],
      ])
      expect(east[0]!.joinFrom).toEqual({ near: false, far: true })
      expect(east[2]!.joinTo).toEqual({ near: false, far: true })
    })

    it('does not split a span at a crossing that stands on land', () => {
      // Ring road 1 crosses the trunk along x on the sports island.
      expect(on(spans2, 'ring/1/y/high').map((s) => [s.from, s.to, s.joinFrom, s.joinTo])).toEqual([
        [-64, -13.5, { near: false, far: true }, undefined],
        [13.5, 64, undefined, { near: false, far: true }],
      ])
    })
  })
})

describe('the plank deck of a wooden span', () => {
  const span = (more: Partial<Span>): Span => ({ id: 's', road: 'ring/2/x/low', style: 'wood', axis: 'x', at: -128, from: -40, to: 40, ...more })
  const corner = { near: true, far: false }
  const crossing = { near: true, far: true }

  it('runs from land to land', () => {
    expect(deckRange(span({}))).toEqual([-40, 40])
  })
  it('stops at the kerb of a road that crosses it', () => {
    expect(deckRange(span({ joinFrom: crossing, joinTo: crossing }))).toEqual([-40 + RE, 40 - RE])
    expect(deckRange(span({ axis: 'y', joinFrom: crossing, joinTo: crossing }))).toEqual([-40 + RE, 40 - RE])
  })
  it('gives a corner over water to the span along x, so the two decks never overlap', () => {
    expect(deckRange(span({ joinFrom: corner, joinTo: corner }))).toEqual([-40 - RE, 40 + RE])
    expect(deckRange(span({ axis: 'y', joinFrom: corner, joinTo: corner }))).toEqual([-40 + RE, 40 - RE])
  })
})
