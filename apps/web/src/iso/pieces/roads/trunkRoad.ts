// The road ground: the ink edge, the pale kerb, the carriageway and the
// dashed centre line of the whole network, trunks and ring roads together,
// with a roundabout at each slot centre it is given (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Roads and bridges" 1, 2 and 4; the "Road ground" row of the piece
// catalogue: 4 shapes, plus 4 for each roundabout).
//
// Ported from roadNet in the design generator, scratch/lls-briefs/gen-a4.mjs
// lines 538 to 566 (the four layers and their widths), the six A4 roads on
// lines 653 to 660 and the roundabout on lines 102 and 687.
//
// Three things differ from the generator, each for a reason:
// - Each layer is one polygon for the whole network (unionPoly), where the
//   generator used one path with many subpaths. The draw list has no path.
// - The centre line is a thin strip filled with a one unit checker of the dash
//   colour and the road colour, so every other world unit shows a dash. A
//   dashed stroke cannot skip a wooden span or reach an island that only
//   wooden spans join, and a strip can.
// - The ground leaves every wooden span out. A wooden span's plank deck is in
//   its below item, which sorts before this ground, so ground painted there
//   would cover the planks.
//
// Build it with no wobble: the centre strip is thinner than the wobble of a road.
import type { DrawItem, Paint, Shape } from '../../drawlist'
import { ink } from '../../drawlist'
import { C, disc, shade } from '../../shapes'
import { PITCH, slotCentre, type Slot } from '../../slots'
import { EDGE, RE, RHW, ZI, type Network, type Road, type Span } from './network'
import { unionPoly } from './span'

/** The ink edge, the kerb, the carriageway and the centre line, for the whole network. */
export const ROAD_GROUND_SHAPES = 4
/** The kerb ring, the road ring and the two rings of the pepperoni in the middle. */
export const ROUNDABOUT_SHAPES = 4

/** The carriageway (gen-a4.mjs line 20). */
export const ROAD = shade(C.inkSoft, -0.42)

// The centre line is this wide: about 1.2 pixels at the mid zoom, as the generator's stroke.
const CENTRE_W = 0.24
// A dash and a gap are one world unit each (the generator's "6 6" in pixels at the mid zoom).
const CENTRE: Paint = { pattern: 'checker', a: C.paperLight, b: ROAD, cell: 1 }

type Rect = [number, number, number, number]

// The stretches of a road that one layer paints: the road, run on by `lap` past a ring corner so
// two sides fill it, less every wooden span on it.
function stretches(road: Road, lap: number, spans: readonly Span[]): [number, number][] {
  const end = road.kind === 'ring' ? lap : 0
  let parts: [number, number][] = [[road.from - end, road.to + end]]
  for (const s of spans) {
    if (s.road !== road.id || s.style !== 'wood') continue
    // Past a join the ground of this road goes too: a road that crosses paints its own, and a corner over water is deck.
    const cut: [number, number] = [s.from - (s.joinFrom ? EDGE : 0), s.to + (s.joinTo ? EDGE : 0)]
    parts = parts.flatMap(([a, b]): [number, number][] => [[a, Math.min(b, cut[0])], [Math.max(a, cut[1]), b]]) // rule: no-ground-under-planks
  }
  return parts.filter(([a, b]) => b > a)
}

// One layer of the whole network: every stretch of every road, `half` wide each side of the centre line.
function layer(net: Network, spans: readonly Span[], half: number, lap: number, fill: Paint): Shape {
  const rects: Rect[] = []
  for (const road of net.roads) {
    for (const [a, b] of stretches(road, lap, spans)) {
      rects.push(road.axis === 'x' ? [a, road.at - half, b, road.at + half] : [road.at - half, a, road.at + half, b])
    }
  }
  return unionPoly(rects, ZI, fill)
}

function roundabout(slot: Slot): Shape[] {
  const c = slotCentre(slot)
  return [
    disc(c.x, c.y, ZI, 4.9, C.doughTint, ink(0.8)),
    disc(c.x, c.y, ZI, 4, ROAD, null),
    disc(c.x, c.y, ZI, 1.7, C.tomatoTint),
    disc(c.x, c.y, ZI, 1.7 * 0.62, shade(C.tomato, -0.25), ink(0.8)),
  ]
}

/**
 * The ground of every road, as one inert item lying on the island top.
 * `spans` are the network's bridge spans (waterSpans); `roundabouts` are the
 * slots of the school islands and the sports island. The roundabouts are
 * shapes of the same item, painted after the roads: a separate flat item at
 * the same height would have no axis to sort it after the ground.
 */
export function roadGround(net: Network, opts: { spans?: readonly Span[]; roundabouts?: readonly Slot[] } = {}): DrawItem[] {
  const spans = opts.spans ?? []
  const shapes: Shape[] = [
    layer(net, spans, EDGE, EDGE, C.ink),
    layer(net, spans, RE, RE, C.doughTint),
    layer(net, spans, RHW, RHW, ROAD),
    layer(net, spans, CENTRE_W / 2, 0, CENTRE),
  ]
  for (const s of opts.roundabouts ?? []) shapes.push(...roundabout(s)) // rule: roundabout-at-slot-centre

  const ring = Math.max(0, ...net.rings) * PITCH + EDGE
  const lim = Math.max(net.half, ring)
  return [{ id: 'roads/ground', box: { x: -lim, y: -lim, z: ZI, w: 2 * lim, d: 2 * lim, h: 0 }, shapes, inert: true }]
}
