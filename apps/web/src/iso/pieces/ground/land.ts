// The land as data: one closed outline of world points for the pizza peninsula, its smoothed ring, the lawn ring
// inside it, the crust and beach bands, and the tiles derived from the ring (LLS-171 slice 1, spec section 4).
// Tiles are derived from the outline and used only for the flood fill test and the grove grid. `land()`, the lawn sheet, draws.
import type { DrawItem, Stroke } from '../../drawlist'
import type { Box3 } from '../../iso'
import { C, flat } from '../../shapes'
import { ISLAND_TOP, mix, TILE, tileKey, type Rect, type Tiles } from './island'

/** The control ring: [x, y, sharp]. Sharp corners are kept as they are. */
export const LAND_OUTLINE: readonly [number, number, 0 | 1][] = [
  [-134, 22, 1], //  0 west end of the crust
  [-152, -40, 0], //  1
  [-144, -84, 0], //  2
  [-120, -120, 0], // 3
  [-84.5, -139.5, 0], // 4 east end of the crust
  [-40, -146, 0], //  5 neck, far side
  [-18, -164, 0], //  6
  [-44, -172, 0], //  7 mainland
  [-52, -198, 0], //  8
  [-34, -226, 0], //  9
  [4, -234, 0], // 10
  [40, -222, 0], // 11
  [52, -196, 0], // 12
  [42, -170, 0], // 13
  [16, -160, 0], // 14 neck, near side
  [16, -128, 0], // 15
  [44, -98, 0], // 16 east coast
  [74, -64, 0], // 17
  [105, -29, 0], // 18 Cove Beach starts
  [118, 6, 0], // 19
  [116, 28, 0], // 20 Cove Beach ends
  [134, 50, 0], // 21
  [148, 104, 0], // 22
  [160, 160, 1], // 23 the tip
  [80, 144, 0], // 24
  [28, 134, 1], // 25 basin, east corner at the mouth
  [28, 96, 1], // 26 basin, inner corner
  [-28, 96, 1], // 27 basin, west end of the quay
  [-67, 79, 0], // 28 west coast
]

// Round to 2 decimals, an exact half to the even hundredth (-144.125 -> -144.12, -12.875 -> -12.88), as the Python
// `round` that made the spec's numbers does. A value that is not an exact binary half rounds the usual way.
export function round2(n: number): number {
  const x = Math.abs(n) * 100
  const f = Math.floor(x)
  const r = x - f === 0.5 ? (f % 2 === 0 ? f : f + 1) : Math.round(x)
  return (Math.sign(n) * r) / 100 + 0
}

/** A point of a ring; `tag` is the index of the control point it came from. */
export type RingPoint = { x: number; y: number; tag: number }
type Work = { x: number; y: number; tag: number; sharp: boolean }

/** Corner cutting: a sharp point stays; any other emits 0.25 a + 0.75 p, then 0.75 p + 0.25 b. Rounded to 2 decimals at the end. */
export function smoothRing(ctrl: readonly (readonly [number, number, 0 | 1])[], passes = 2): RingPoint[] {
  let ring: Work[] = ctrl.map(([x, y, s], tag) => ({ x, y, tag, sharp: s === 1 }))
  for (let pass = 0; pass < passes; pass++) {
    const out: Work[] = []
    ring.forEach((p, k) => {
      if (p.sharp) { // rule: sharp-corners-kept
        out.push(p)
        return
      }
      const a = ring[(k + ring.length - 1) % ring.length]!
      const b = ring[(k + 1) % ring.length]!
      out.push({ x: 0.25 * a.x + 0.75 * p.x, y: 0.25 * a.y + 0.75 * p.y, tag: p.tag, sharp: false })
      out.push({ x: 0.75 * p.x + 0.25 * b.x, y: 0.75 * p.y + 0.25 * b.y, tag: p.tag, sharp: false })
    })
    ring = out
  }
  const r2 = round2
  return ring.map((p) => ({ x: r2(p.x), y: r2(p.y), tag: p.tag }))
}

/** The land ring, computed once: 101 points, starting at (-134, 22). */
export const LAND_RING: readonly RingPoint[] = smoothRing(LAND_OUTLINE)

export const toPairs = (ring: readonly { x: number; y: number }[]): number[] => ring.flatMap((p) => [p.x, p.y])

// Even odd ray cast on a flat ring (the same test as `inside` in names.ts).
export function inside(pts: number[], x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [pts[i]!, pts[i + 1]!, pts[j]!, pts[j + 1]!]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

const LAND_PTS = toPairs(LAND_RING)

/** Whether a world point is on the land. */
export const onLand = (x: number, y: number): boolean => inside(LAND_PTS, x, y) // rule: on-land

/** The least distance from a point to a segment of the land ring. */
export function coastDistance(x: number, y: number): number {
  let best = Infinity
  const n = LAND_RING.length
  for (let k = 0; k < n; k++) {
    const a = LAND_RING[k]!
    const b = LAND_RING[(k + 1) % n]!
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const len2 = dx * dx + dy * dy
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2))
    best = Math.min(best, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)))
  }
  return best
}

/** A ring moved `d` into the land: each point along the sum of its two edge normals, over the larger of 0.5 and its dot with the first. */
export function insetRing<T extends { x: number; y: number }>(ring: readonly T[], d: number): T[] {
  const n = ring.length
  let area = 0
  for (let k = 0; k < n; k++) {
    const [p, q] = [ring[k]!, ring[(k + 1) % n]!]
    area += p.x * q.y - q.x * p.y
  }
  // The spec fixes the ring's signed area as positive, so the inward normal of an edge (dx, dy) is (-dy, dx).
  const flip = area >= 0 ? 1 : -1
  const unit = (dx: number, dy: number): [number, number] => {
    const len = Math.hypot(dx, dy) || 1
    return [(-dy * flip) / len, (dx * flip) / len]
  }
  const r2 = round2
  return ring.map((p, k) => {
    const a = ring[(k + n - 1) % n]!
    const b = ring[(k + 1) % n]!
    const n1 = unit(p.x - a.x, p.y - a.y)
    const n2 = unit(b.x - p.x, b.y - p.y)
    const sum = [n1[0] + n2[0], n1[1] + n2[1]]
    const len = Math.hypot(sum[0]!, sum[1]!) || 1
    const m = [sum[0]! / len, sum[1]! / len]
    const k2 = d / Math.max(0.5, m[0]! * n1[0] + m[1]! * n1[1])
    return { ...p, x: r2(p.x + m[0]! * k2), y: r2(p.y + m[1]! * k2) }
  })
}

/** The lawn ring: the land ring 3 units in. */
export const LAWN_RING: readonly RingPoint[] = insetRing(LAND_RING, 3) // rule: lawn-three-in
const LAWN_PTS = toPairs(LAWN_RING)

/** Whether a world point is on the lawn. */
export const onLawn = (x: number, y: number): boolean => inside(LAWN_PTS, x, y)

/** One band along the coast: the ring points whose tag is in the range, then the same points of the ring `width` in, reversed. */
export function coastBand(fromTag: number, toTag: number, width: number): { x: number; y: number }[] {
  const inner = insetRing(LAND_RING, width)
  const keep: number[] = []
  LAND_RING.forEach((p, k) => {
    if (p.tag >= fromTag && p.tag <= toTag) keep.push(k)
  })
  return [...keep.map((k) => LAND_RING[k]!), ...keep.map((k) => inner[k]!).reverse()].map((p) => ({ x: p.x, y: p.y }))
}

/** The crust promenade band, 8 wide along the west and north west coast. */
export const CRUST_BAND = coastBand(0, 4, 8)
/** Cove Beach, 12 wide on the east coast. */
export const BEACH_BAND = coastBand(18, 20, 12)
const CRUST_PTS = toPairs(CRUST_BAND)
const BEACH_PTS = toPairs(BEACH_BAND)
export const inCrust = (x: number, y: number): boolean => inside(CRUST_PTS, x, y)
export const inBeach = (x: number, y: number): boolean => inside(BEACH_PTS, x, y)

/** The tiles whose centre (4 i, 4 j) is on land. */
export const LAND_TILES: Tiles = (() => {
  const keys = new Set<string>()
  const xs = LAND_RING.map((p) => p.x)
  const ys = LAND_RING.map((p) => p.y)
  for (let j = Math.floor(Math.min(...ys) / TILE) - 1; j <= Math.ceil(Math.max(...ys) / TILE) + 1; j++) {
    for (let i = Math.floor(Math.min(...xs) / TILE) - 1; i <= Math.ceil(Math.max(...xs) / TILE) + 1; i++) {
      if (onLand(TILE * i, TILE * j)) keys.add(tileKey(i, j)) // rule: tiles-are-land-centres
    }
  }
  return keys
})()

/** The harbour basin, a rectangle of water cut into the south coast. */
export const BASIN: Rect = { x0: -28, y0: 96, x1: 28, y1: 134 }
/** Ring points with y below this are the neck and the mainland, left out of the first frame. */
export const MAINLAND_Y = -130

/** The slots a school may take, in slot order: defined in slots.ts, which the island piece imports. */
export { LAND_SLOTS } from '../../slots'

/** The box of a ground sheet: the bounds of its points, a hundredth of a unit thick, with its top at the height the sheet is painted. */
export function sheetBox(pts: readonly { x: number; y: number }[], paint: number, grow = 0): Box3 {
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  const [x0, y0, x1, y1] = [Math.min(...xs) - grow, Math.min(...ys) - grow, Math.max(...xs) + grow, Math.max(...ys) + grow]
  return { x: x0, y: y0, z: paint - 0.01, w: x1 - x0, d: y1 - y0, h: 0.01 }
}

// The soft edge of the lawn: sand mixed halfway to ink, hairline.
const SOFT: Stroke = { color: mix(C.sand, C.ink, 0.5), width: 0.8, unit: 'px', join: 'round' }

/** The lawn sheet: the lawn ring at the island top, inert, one shape. */
export function land(): DrawItem[] {
  return [
    {
      id: 'land',
      box: sheetBox(LAWN_RING, ISLAND_TOP),
      shapes: [{ kind: 'poly', pts: flat(LAWN_RING.map((p): [number, number, number] => [p.x, p.y, ISLAND_TOP])), fill: C.lawn, stroke: SOFT }], // rule: land-lawn-sheet
      inert: true,
    },
  ]
}
