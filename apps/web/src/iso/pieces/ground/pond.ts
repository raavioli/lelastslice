// The pond: a natural pond on the lawn just east of the Meditation Room, with a sand bank, pale water round a deeper middle and three
// lily pads (LLS-171 ground slice, spec section 6, "Pond"). One inert ground sheet, flat at the land top, scenery and not walkable.
// The water is the edge drawn in and moved toward the viewer, so the far inner bank shows and the near one does not: the water reads
// as lying below the lawn.
import { ink, type DrawItem, type Shape } from '../../drawlist'
import { C, disc, poly, shade } from '../../shapes'
import { ISLAND_TOP, joinRings, type Rect } from './island'
import { inside, insetRing, round2, sheetBox, smoothRing, toPairs, type RingPoint } from './land'

export const POND_CTRL = [[115, 93, 0], [118, 88, 0], [125, 87, 0], [131, 90, 0], [132, 97, 0], [128, 103, 0], [121, 104, 0], [116, 100, 0]] as const // rule: pond-on-the-lawn
export const POND_EDGE: RingPoint[] = smoothRing(POND_CTRL) // 32 points
export const POND_BANK = insetRing(POND_EDGE, -0.9)
export const POND_WATER = insetRing(POND_EDGE, 0.4).map((p) => ({ ...p, x: round2(p.x + 0.25), y: round2(p.y + 0.25) })) // rule: pond-water-sits-low
export const POND_DEEP = insetRing(POND_WATER, 1.6)
export const PADS: [number, number, number][] = [[120, 92.5, 0.6], [127, 99, 0.5], [124.5, 100.6, 0.45]] // rule: pads-clear-of-the-edge
/** Where no tree grows: the bank and a little round it. */
export const POND_KEEP_CLEAR: Rect[] = [{ x0: 114, y0: 86, x1: 133, y1: 105 }]

const BANK_PTS = toPairs(POND_BANK)
const EDGE_PTS = toPairs(POND_EDGE)
const DEEP_PTS = toPairs(POND_DEEP)

/** Whether a world point is on the bank: inside the bank's outer ring and not inside the pond's edge. */
export const onPondBank = (x: number, y: number): boolean => inside(BANK_PTS, x, y) && !inside(EDGE_PTS, x, y)
/** Whether a world point is over the deep middle of the water. */
export const onDeepWater = (x: number, y: number): boolean => inside(DEEP_PTS, x, y)

const ring = (r: readonly { x: number; y: number }[]): [number, number, number][] => r.map((p): [number, number, number] => [p.x, p.y, ISLAND_TOP])

/** The pond sheet, five shapes: bank, far inner bank, water, deep water, lily pads. */
export function pond(): DrawItem[] {
  const pads = joinRings(PADS.map(([x, y, r]) => (disc(x, y, ISLAND_TOP, r, C.basil, null, 10) as { pts: number[] }).pts))
  const shapes: Shape[] = [
    poly(ring(POND_BANK), C.sand, ink(0.8)),
    poly(ring(POND_EDGE), shade(C.sand, 0.3), null),
    poly(ring(POND_WATER), C.shallows, ink(0.8)),
    poly(ring(POND_DEEP), C.sea, null),
    { kind: 'poly', pts: pads, fill: C.basil, stroke: null },
  ]
  return [{ id: 'pond', box: sheetBox(POND_BANK, ISLAND_TOP), shapes, inert: true }]
}
