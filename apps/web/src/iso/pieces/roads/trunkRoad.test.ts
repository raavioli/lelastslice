// The road ground: the ink edge, the kerb, the carriageway and the dashed
// centre line of the whole network, with the roundabouts
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Roads and bridges" 4 and the "Road ground" row).
import { describe, expect, it } from 'vitest'
import type { DrawItem, Shape } from '../../drawlist'
import { project, ZS } from '../../iso'
import { C, shade } from '../../shapes'
import { freeSlots, RESERVED_SLOTS, type Slot } from '../../slots'
import { checkPiece, drawnElements } from '../harness'
import { EDGE, RE, RHW, roadNetwork, waterSpans, ZI } from './network'
import { ROAD, ROAD_GROUND_SHAPES, roadGround, ROUNDABOUT_SHAPES } from './trunkRoad'

const slot = (i: number, j: number): Slot => ({ i, j })
const SPORTS = slot(1, 0)
const DEMO = [slot(-1, 0), slot(0, -1), slot(0, 1)]
const COURSES = [slot(-1, 0), slot(0, 1)]
const shown = (schools: Slot[]) => [...schools, SPORTS, ...freeSlots([...schools, ...RESERVED_SLOTS], 8)]
const landOn =
  (slots: Slot[]) =>
  (x: number, y: number): boolean =>
    [slot(0, 0), ...slots].some((s) => x >= 64 * s.i - 14 && x < 64 * s.i + 14 && y >= 64 * s.j - 14 && y < 64 * s.j + 14)

const build = (schools: Slot[], extra: Slot[] = []) => {
  const slots = [...shown(schools), ...extra]
  const net = roadNetwork(slots)
  const spans = waterSpans(net, landOn(slots))
  const items = roadGround(net, { spans, roundabouts: [...schools, ...extra, SPORTS] })
  return { net, spans, items }
}

// How many times a polygon winds round an iso point; an SVG polygon paints where this is not 0.
function winding(pts: number[], x: number, y: number): number {
  let n = 0
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const [x0, y0, x1, y1] = [pts[j]!, pts[j + 1]!, pts[i]!, pts[i + 1]!]
    if (y0 <= y !== y1 <= y) {
      const side = (x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)
      if (y1 > y0 && side > 0) n++
      if (y1 <= y0 && side < 0) n--
    }
  }
  return n
}
const polyOf = (s: Shape | undefined) => {
  if (s?.kind !== 'poly') throw new Error('not a polygon')
  return s
}
const paintsAt = (s: Shape | undefined, wx: number, wy: number): boolean => {
  const p = project(wx, wy, ZI)
  return winding(polyOf(s).pts, p.x, p.y) !== 0
}
const xs = (s: Shape | undefined) => polyOf(s).pts.filter((_, i) => i % 2 === 0)

describe('the road ground', () => {
  const demo = build(DEMO)
  const ground = demo.items[0]!
  const [edge, kerb, carriageway, centre] = ground.shapes

  it('follows the five piece rules: 4 shapes for the network and 4 for each roundabout', () => {
    expect(ROAD_GROUND_SHAPES).toBe(4)
    expect(ROUNDABOUT_SHAPES).toBe(4)
    checkPiece({ name: 'road ground', build: () => build(DEMO).items, elements: ROAD_GROUND_SHAPES + 4 * ROUNDABOUT_SHAPES, ground: { top: ZI } })
    checkPiece({ name: 'road ground, no roundabout', build: () => roadGround(demo.net), elements: ROAD_GROUND_SHAPES, ground: { top: ZI } })
  })

  it('stays 4 shapes when the network grows a ring road', () => {
    const grown = build(DEMO, [slot(2, 1)])
    expect(grown.net.rings).toEqual([1, 2])
    expect(drawnElements(grown.items)).toBe(ROAD_GROUND_SHAPES + 5 * ROUNDABOUT_SHAPES)
  })

  it('is one inert item at the island top, with no name and no hit', () => {
    expect(demo.items).toHaveLength(1)
    expect(ground).toMatchObject({ id: 'roads/ground', inert: true })
    expect(ground.hit).toBeUndefined()
    expect(ground.primary).toBeUndefined()
    expect(ground.box.z).toBe(ZI)
    expect(ground.box.h).toBe(0)
  })

  it('runs each trunk from -230 to 230, on both axes, for the demo fixture and for courses/campus.json', () => {
    for (const schools of [DEMO, COURSES]) {
      const g = build(schools).items[0]!
      expect(g.box).toMatchObject({ x: -230, y: -230, w: 460, d: 460 })
      const road = g.shapes[2]
      // Iso x is world x less world y: the trunk along x ends at x = 230, the one along y at y = 230.
      expect(Math.max(...xs(road))).toBe(230 + RHW)
      expect(Math.min(...xs(road))).toBe(-230 - RHW)
      for (const [x, y] of [[229, 0], [-229, 0], [0, 229], [0, -229]] as const) expect(paintsAt(road, x, y)).toBe(true)
      for (const [x, y] of [[231, 0], [-231, 0], [0, 231], [0, -231]] as const) expect(paintsAt(road, x, y)).toBe(false)
    }
  })

  it('paints an ink edge, a pale kerb, the carriageway and a centre line, in that order', () => {
    expect(polyOf(edge)).toMatchObject({ fill: C.ink, stroke: null })
    expect(polyOf(kerb)).toMatchObject({ fill: C.doughTint, stroke: null })
    expect(polyOf(carriageway)).toMatchObject({ fill: ROAD, stroke: null })
    expect(ROAD).toBe(shade(C.inkSoft, -0.42))
    expect(polyOf(centre)).toMatchObject({ fill: { pattern: 'checker', a: C.paperLight, b: ROAD, cell: 1 }, stroke: null })
  })

  it('makes the carriageway 4 world units wide, 5.4 with the kerbs', () => {
    expect([2 * RHW, 2 * RE]).toEqual([4, 5.4])
    // Across the trunk along x, between two islands.
    for (const [y, onRoad, onKerb, onEdge] of [
      [0, true, true, true],
      [1.9, true, true, true],
      [2.1, false, true, true],
      [2.6, false, true, true],
      [2.8, false, false, true],
      [EDGE - 0.02, false, false, true],
      [EDGE + 0.02, false, false, false],
    ] as const) {
      for (const side of [1, -1]) {
        expect(paintsAt(carriageway, -30, side * y), `carriageway at ${side * y}`).toBe(onRoad)
        expect(paintsAt(kerb, -30, side * y), `kerb at ${side * y}`).toBe(onKerb)
        expect(paintsAt(edge, -30, side * y), `edge at ${side * y}`).toBe(onEdge)
      }
    }
  })

  it('fills every crossing and every ring corner: no hole where two roads overlap', () => {
    for (const s of [edge, kerb, carriageway]) {
      for (const [x, y] of [[0, 0], [64, 0], [-64, 0], [0, 64], [0, -64], [64, 64], [-64, 64], [64, -64], [-64, -64], [65.5, 65.5], [-65.5, -65.5]] as const) {
        expect(paintsAt(s, x, y), `${x}, ${y}`).toBe(true)
      }
    }
    expect(paintsAt(carriageway, 67, 64)).toBe(false) // a ring road stops at its corner
    expect(paintsAt(carriageway, 30, 30)).toBe(false) // open water
  })

  it('carries the trunk over a stone span, and leaves a wooden span to its plank deck', () => {
    const stone = demo.spans.find((s) => s.road === 'trunk/x' && s.from === -50.5)!
    const wood = demo.spans.find((s) => s.road === 'ring/1/x/high' && s.from === -50.5)!
    expect([stone.style, wood.style]).toEqual(['stone', 'wood'])
    for (const s of [edge, kerb, carriageway, centre]) {
      expect(paintsAt(s, -30, 0.05)).toBe(true)
      expect(paintsAt(s, -30, 64.05)).toBe(false)
      // Up to the deck and no further: the ground ends where the planks start.
      expect(paintsAt(s, wood.from - 0.2, 64.05)).toBe(true)
      expect(paintsAt(s, wood.from + 0.2, 64.05)).toBe(false)
      expect(paintsAt(s, wood.to - 0.2, 64.05)).toBe(false)
      expect(paintsAt(s, wood.to + 0.2, 64.05)).toBe(true)
    }
    // With no spans given the ring is ground all the way round.
    expect(paintsAt(roadGround(demo.net)[0]!.shapes[2], -30, 64)).toBe(true)
  })

  it('leaves a wooden corner over water to the decks, and keeps the trunk through a wooden crossing', () => {
    const lone = [slot(-1, 0), slot(0, 1), slot(2, 1), SPORTS]
    const net = roadNetwork(lone)
    const g = roadGround(net, { spans: waterSpans(net, landOn(lone)) })[0]!
    for (const s of g.shapes.slice(0, 3)) {
      expect(paintsAt(s, 128, 128)).toBe(false)
      expect(paintsAt(s, 128 + 2.8, 128 + 2.8)).toBe(false)
      expect(paintsAt(s, 128, 0)).toBe(true) // the trunk along x, crossed by ring road 2 over water
      expect(paintsAt(s, 128, 1.9)).toBe(true)
      expect(paintsAt(s, 128, 3.5)).toBe(false)
    }
  })

  it('draws the centre line as dashes one world unit long, inside one row of its checker', () => {
    const c = polyOf(centre)
    // On along the trunk: a dash and a gap alternate each world unit. The checker lies on the plane z = 0,
    // so a point at the island top reads the cell ZI * ZS further back along both axes.
    const lit = (wx: number, wy: number) => {
      if (!paintsAt(c, wx, wy)) return false
      const [u, v] = [wx - ZI * ZS, wy - ZI * ZS]
      const cell = (n: number) => ((Math.floor(n) % 2) + 2) % 2
      return cell(u) !== cell(v)
    }
    const run = Array.from({ length: 8 }, (_, k) => lit(-40 + k + ZI * ZS + 0.5, 0))
    expect(run).toEqual([true, false, true, false, true, false, true, false].map((b) => b === run[0]))
    const up = Array.from({ length: 8 }, (_, k) => lit(0, -40 + k + ZI * ZS + 0.5))
    expect(up).toEqual([true, false, true, false, true, false, true, false].map((b) => b === up[0]))
    // The strip is thin and never straddles two rows, on any road: its two edges read the same cell.
    for (const at of [0, 64, -64, 128]) {
      const row = (n: number) => Math.floor(n - ZI * ZS)
      expect(row(at - 0.12)).toBe(row(at + 0.12))
    }
    expect(paintsAt(c, -30, 0.1)).toBe(true)
    expect(paintsAt(c, -30, -0.1)).toBe(true)
    expect(paintsAt(c, -30, 0.2)).toBe(false)
    expect(paintsAt(c, 0.1, -30)).toBe(true)
    expect(paintsAt(c, 0.2, -30)).toBe(false)
  })

  it('puts a roundabout at each slot centre it is given, painted over the road', () => {
    const at = (it: DrawItem, k: number) => it.shapes.slice(ROAD_GROUND_SHAPES + ROUNDABOUT_SHAPES * k, ROAD_GROUND_SHAPES + ROUNDABOUT_SHAPES * (k + 1))
    const sample = at(ground, 0)
    expect(sample.map((s) => polyOf(s).fill)).toEqual([C.doughTint, ROAD, C.tomatoTint, shade(C.tomato, -0.25)])
    for (const s of sample) expect(paintsAt(s, -64, 0)).toBe(true)
    expect(paintsAt(sample[0], -64 + 4.7, 0)).toBe(true)
    expect(paintsAt(sample[0], -64 + 5, 0)).toBe(false)
    expect(paintsAt(sample[1], -64 + 3.8, 0)).toBe(true)
    expect(paintsAt(sample[1], -64 + 4.1, 0)).toBe(false)
    expect(paintsAt(at(ground, 3)[0], 64, 0)).toBe(true) // the sports island
    expect(paintsAt(at(ground, 3)[0], 0, 0)).toBe(false) // none on the hub: The Plaza stands there
  })
})
