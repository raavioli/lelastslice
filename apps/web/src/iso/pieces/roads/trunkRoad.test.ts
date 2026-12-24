// The road ground: the ink edge, the kerb, the carriageway and the dashed
// centre line of the whole network, with the roundabouts
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Roads" and the "Road ground" row).
import { describe, expect, it } from 'vitest'
import type { DrawItem, Shape } from '../../drawlist'
import { project, ZS } from '../../iso'
import { C, shade } from '../../shapes'
import type { Slot } from '../../slots'
import { checkPiece, drawnElements } from '../harness'
import { EDGE, RE, RHW, roadNetwork, ZI } from './network'
import { ROAD, ROAD_GROUND_SHAPES, roadGround, ROUNDABOUT_SHAPES } from './trunkRoad'

const slot = (i: number, j: number): Slot => ({ i, j })
const SPORTS = slot(1, 0)
const DEMO = [slot(-1, 0), slot(0, -1), slot(0, 1)]

const build = (schools: Slot[], extra: Slot[] = []) => {
  const net = roadNetwork()
  const items = roadGround(net, { roundabouts: [...schools, ...extra, SPORTS] })
  return { net, items }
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

  it('stays 4 shapes for the network however many roundabouts it is given', () => {
    const more = build(DEMO, [slot(-1, -1), slot(1, 1)])
    expect(drawnElements(more.items)).toBe(ROAD_GROUND_SHAPES + 6 * ROUNDABOUT_SHAPES)
  })

  it('is one inert item at the island top, with no name and no hit', () => {
    expect(demo.items).toHaveLength(1)
    expect(ground).toMatchObject({ id: 'roads/ground', inert: true })
    expect(ground.hit).toBeUndefined()
    expect(ground.primary).toBeUndefined()
    expect(ground.box.z).toBe(ZI)
    expect(ground.box.h).toBe(0)
  })

  it('runs each trunk to the ends the network gives it, on both axes', () => {
    const g = build(DEMO).items[0]!
    expect(g.box).toMatchObject({ x: -206, y: -206, w: 412, d: 412 })
    const road = g.shapes[2]
    // Iso x is world x less world y: the far end of the trunk along y (y = -206) is the right most point, the west end of the trunk along x (x = -132) the left most.
    expect(Math.max(...xs(road))).toBe(206 + RHW)
    expect(Math.min(...xs(road))).toBe(-132 - RHW)
    for (const [x, y] of [[113, 0], [-131, 0], [0, 92], [0, -205]] as const) expect(paintsAt(road, x, y), `${x}, ${y}`).toBe(true)
    for (const [x, y] of [[115, 0], [-133, 0], [0, 94], [0, -207]] as const) expect(paintsAt(road, x, y), `${x}, ${y}`).toBe(false)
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
    // Across the trunk along x.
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
      for (const [x, y] of [[0, 0], [64, 0], [-64, 0], [0, 64], [0, -64], [64, 64], [-64, -64], [65.5, 65.5], [-65.5, -65.5]] as const) {
        expect(paintsAt(s, x, y), `${x}, ${y}`).toBe(true)
      }
    }
    expect(paintsAt(carriageway, 67, 64)).toBe(false) // a ring road stops at its corner
    expect(paintsAt(carriageway, 30, 30)).toBe(false) // open water
  })

  it('paints each ring stretch whole, with nothing cut out of it', () => {
    for (const s of [edge, kerb, carriageway, centre]) {
      expect(paintsAt(s, 30, 64.05)).toBe(true)
      expect(paintsAt(s, -30, 64.05)).toBe(false) // the half of ring road 1 that is not there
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
