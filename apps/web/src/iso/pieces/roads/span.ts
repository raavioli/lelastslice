// What the two bridge pieces share: the three items of a span with their
// depth boxes, the rail, the comb of piers or posts and the girder
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue" rule 2). Ported from bridge2 in
// the design generator, scratch/lls-briefs/gen-a4.mjs lines 568 to 598.
//
// A span is three items so that a bus on it sorts by a separating axis and
// never by centre depth: the below item stops at the island top where the bus
// box starts, the far rail is a strip along the far kerb and the near rail a
// strip along the near kerb, and a bus box stays between the kerbs.
// bridgeDepth.test.ts holds a bus against all three.
import { ink, type DrawItem, type Shape, type Stroke } from '../../drawlist'
import type { Box3 } from '../../iso'
import { line, poly } from '../../shapes'
import { RE, RHW, ZI, type Axis, type Join, type Span } from './network'

/** A rail stands this high above the deck (gen-a4.mjs line 581). */
export const RAIL_H = 1
/** The girder is a band this deep under the deck edge (gen-a4.mjs line 595). */
export const GIRDER_H = 0.7

export type Side = 'far' | 'near'
type P3 = [number, number, number]

/** A world point from its place along a road, its place across it and its height. */
export const pointOf = (axis: Axis, along: number, across: number, z: number): P3 => (axis === 'x' ? [along, across, z] : [across, along, z])

/** A box from its stretch along a road, its stretch across it and its heights. */
export const boxOf = (axis: Axis, a0: number, a1: number, c0: number, c1: number, z0: number, z1: number): Box3 =>
  axis === 'x' ? { x: a0, y: c0, z: z0, w: a1 - a0, d: c1 - c0, h: z1 - z0 } : { x: c0, y: a0, z: z0, w: c1 - c0, d: a1 - a0, h: z1 - z0 }

/**
 * Many flat rectangles as one shape, so a whole road layer is one SVG element.
 * The ring walks each rectangle, then steps to the next one and at the end
 * walks the same steps back; a step out and back encloses nothing, and with
 * no stroke it paints nothing. Every rectangle is walked the same way round,
 * so two that overlap, as roads do where they cross, stay filled.
 */
export function unionPoly(rects: readonly (readonly [number, number, number, number])[], z: number, fill: Parameters<typeof poly>[1]): Shape {
  const list: P3[] = []
  const firsts: P3[] = []
  for (const [x0, y0, x1, y1] of rects) {
    const first: P3 = [x0, y0, z]
    list.push(first, [x1, y0, z], [x1, y1, z], [x0, y1, z], first)
    firsts.push(first)
  }
  for (let k = firsts.length - 2; k >= 1; k--) list.push(firsts[k]!)
  return poly(list, fill, null)
}

/**
 * Where the rail and the girder of one side run along the road. At an end on
 * land they end with the span. Where another road meets the span they stop at
 * that road's kerb if it leaves on this side, and run on round the outside of
 * the corner if it does not.
 */
export function railRange(span: Span, side: Side): [number, number] {
  const reach = (join: Join | undefined): number => {
    if (!join) return 0
    let out = RE
    if (join[side]) out = -RE // rule: rail-stops-at-joining-road
    return out
  }
  const range: [number, number] = [span.from - reach(span.joinFrom), span.to + reach(span.joinTo)]
  if (range[1] - range[0] < 0.5) throw new Error(`${span.id}: the span is too short for a rail`) // rule: rail-has-length
  return range
}

/** One rail and its posts as a single line: along the top, down each post and back up. */
function railShape(span: Span, side: Side, color: string): Shape {
  const [e0, e1] = railRange(span, side)
  const across = span.at + (side === 'near' ? RE : -RE)
  const bays = Math.max(1, Math.round((e1 - e0) / 2.2))
  const list: P3[] = []
  for (let i = 0; i <= bays; i++) {
    const t = e0 + ((e1 - e0) * i) / bays
    if (i > 0) list.push(pointOf(span.axis, t, across, ZI + RAIL_H))
    list.push(pointOf(span.axis, t, across, ZI), pointOf(span.axis, t, across, ZI + RAIL_H))
  }
  const stroke: Stroke = { color, width: 1.6, unit: 'px', join: 'round', cap: 'round' }
  return line(list, stroke)
}

/**
 * Piers or posts on the near face, as one comb: each stands in the water and
 * all are joined along the top by a spine that the girder, painted next,
 * hides. `centres` are places along the road, lowest first; each tooth is
 * 2 * half wide and is kept inside the girder's stretch.
 */
export function comb(span: Span, centres: readonly number[], half: number, fill: string): Shape {
  const [g0, g1] = railRange(span, 'near')
  const across = span.at + RE
  const top = ZI - GIRDER_H / 2
  const under = ZI - GIRDER_H
  const at = (t: number, z: number) => pointOf(span.axis, t, across, z)
  const teeth = centres.map((c) => Math.min(g1 - half, Math.max(g0 + half, c)))
  const first = teeth[0]!
  const last = teeth[teeth.length - 1]!
  const list: P3[] = [at(first - half, top), at(last + half, top)]
  for (let k = teeth.length - 1; k >= 0; k--) {
    const t = teeth[k]!
    list.push(at(t + half, k === teeth.length - 1 ? top : under), at(t + half, 0), at(t - half, 0), at(t - half, k === 0 ? top : under))
  }
  // The first and the last point are already the top corners; drop their repeats.
  list.splice(2, 1)
  list.pop()
  return poly(list, fill, ink(0.8))
}

/** The girder: the band under the deck edge on the near face, the length of the near rail. */
export function girder(span: Span, fill: string): Shape {
  const [g0, g1] = railRange(span, 'near')
  const across = span.at + RE
  const at = (t: number, z: number) => pointOf(span.axis, t, across, z)
  return poly([at(g0, ZI - GIRDER_H), at(g1, ZI - GIRDER_H), at(g1, ZI), at(g0, ZI)], fill)
}

/**
 * The three items of a span. `below` is what lies under the deck line (and, on
 * a wooden span, the plank deck itself); `along` is the stretch those shapes
 * cover along the road.
 */
export function spanItems(span: Span, below: Shape[], along: readonly [number, number], railColor: string): DrawItem[] {
  // One box for deck, piers and rails together would rise to the rail top and share volume with a bus on the span.
  const top = ZI // rule: below-stops-at-island-top
  const rail = (side: Side): DrawItem => {
    const [e0, e1] = railRange(span, side)
    let c0 = span.at - RE
    let c1 = span.at + RE
    if (side === 'far') c1 = span.at - RHW // rule: far-rail-off-carriageway
    if (side === 'near') c0 = span.at + RHW // rule: near-rail-off-carriageway
    return { id: `${span.id}/${side}`, box: boxOf(span.axis, e0, e1, c0, c1, ZI, ZI + RAIL_H), shapes: [railShape(span, side, railColor)], inert: true }
  }
  return [{ id: `${span.id}/below`, box: boxOf(span.axis, along[0], along[1], span.at - RE, span.at + RE, 0, top), shapes: below, inert: true }, rail('far'), rail('near')]
}
