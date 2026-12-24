// The peninsula trees: pine, broadleaf and cypress, planted in groves on the lawn (LLS-171 slice 1, spec section 6, "Trees").
// Each tree is one inert item of three shapes, drawn upright in pixels from its foot at 6 pixels to the iso unit, with no ground
// shadow (shadows are their own slice, after the life layer). The canopy, circle, ellipse and standsClear helpers live here.
import type { DrawItem, Stroke } from '../../drawlist'
import { ink } from '../../drawlist'
import { project, ZS } from '../../iso'
import { hash3 } from '../../jitter'
import { C } from '../../shapes'
import { ISLAND_TOP, joinRings, TILE, type Rect } from './island'
import { inBeach, inCrust, onLawn } from './land'

/** No tree stands nearer than this to a road's centre line. */
export const ROAD_CLEAR = 4.6
/** No tree stands nearer than this to a building's footprint. */
export const FOOTPRINT_CLEAR = 2

export type Blob = [x: number, y: number, r: number]

// A circle as a ring of `n` points, from `from` radians round.
export function circle([cx, cy, r]: Blob, n = 14, from = 0): number[] {
  const out: number[] = []
  for (let k = 0; k < n; k++) out.push(cx + r * Math.cos(from + (2 * Math.PI * k) / n), cy + r * Math.sin(from + (2 * Math.PI * k) / n))
  return out
}

export const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 16): number[] => {
  const out: number[] = []
  for (let k = 0; k < n; k++) out.push(cx + rx * Math.cos((2 * Math.PI * k) / n), cy + ry * Math.sin((2 * Math.PI * k) / n))
  return out
}

// Where circle a crosses circle b, as an angle on a. Undefined when they do not cross.
function crossing(a: Blob, b: Blob): number | undefined {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const d = Math.hypot(dx, dy)
  if (d >= a[2] + b[2] || d <= Math.abs(a[2] - b[2])) return undefined
  const along = (a[2] * a[2] - b[2] * b[2] + d * d) / (2 * d)
  const off = Math.sqrt(a[2] * a[2] - along * along)
  return Math.atan2((along * dy + off * dx) / d, (along * dx - off * dy) / d)
}

/**
 * Overlapping circles as one ring that keeps every circle's whole outline,
 * as a canopy drawn circle by circle has. The walk goes round the first
 * circle; where another circle crosses, it turns onto that one, goes all the
 * way round it and comes back. So no line is drawn but the circles.
 */
export function canopy(blobs: Blob[], n = 14): number[] {
  const seen = new Set<number>([0])
  const walk = (c: number, from: number): number[] => {
    const me = blobs[c]!
    const stops: { d: number; at: number }[] = []
    blobs.forEach((other, d) => {
      const a = seen.has(d) ? undefined : crossing(me, other)
      if (a !== undefined) stops.push({ d, at: (((a - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) })
    })
    stops.sort((p, q) => p.at - q.at)
    const out: number[] = []
    let s = 0
    for (let k = 0; k < n; k++) {
      const turn = (2 * Math.PI * k) / n
      out.push(me[0] + me[2] * Math.cos(from + turn), me[1] + me[2] * Math.sin(from + turn))
      for (; s < stops.length && stops[s]!.at < (2 * Math.PI * (k + 1)) / n; s++) {
        const { d, at } = stops[s]!
        if (seen.has(d)) continue
        seen.add(d)
        const [px, py] = [me[0] + me[2] * Math.cos(from + at), me[1] + me[2] * Math.sin(from + at)]
        const there = blobs[d]!
        out.push(px, py, ...walk(d, Math.atan2(py - there[1], px - there[0])).slice(2), px, py)
      }
    }
    return out
  }
  const ring = walk(0, 0)
  if (seen.size !== blobs.length) throw new Error('canopy: a circle crosses no other') // rule: canopy-one-ring
  return ring
}

/** Whether something `reach` wide may stand at a world point: off every road and off every footprint. Roads are centre lines along x or along y. */
export function standsClear(x: number, y: number, roads: Rect[], footprints: Rect[], reach = FOOTPRINT_CLEAR): boolean {
  for (const r of roads) {
    const near = x > Math.min(r.x0, r.x1) - ROAD_CLEAR && x < Math.max(r.x0, r.x1) + ROAD_CLEAR && y > Math.min(r.y0, r.y1) - ROAD_CLEAR && y < Math.max(r.y0, r.y1) + ROAD_CLEAR
    if (near) return false // rule: trees-off-roads
  }
  const m = Math.max(FOOTPRINT_CLEAR, reach)
  for (const f of footprints) {
    if (x > f.x0 - m && x < f.x1 + m && y > f.y0 - m && y < f.y1 + m) return false // rule: trees-off-footprints
  }
  return true
}

const PX = 1 / 6
const r3 = (v: number) => Math.round(v * 1000) / 1000
const r1 = (v: number) => Math.round(v * 10) / 10

export type TreeKind = 'pine' | 'broadleaf' | 'cypress'

const trunk = (width: number): Stroke => ({ color: C.bark, width: width * PX, unit: 'iso', join: 'round', cap: 'round' })

type Drawing = {
  // Half the side of the square box the tree stands in, in world units.
  reach: number
  // How far the drawing rises above its foot, in pixels.
  rise: number
  shapes: (px: (pts: number[]) => number[]) => DrawItem['shapes']
}

const DRAWINGS: Record<TreeKind, Drawing> = {
  pine: {
    reach: 2.2,
    rise: 38,
    shapes: (px) => [
      { kind: 'line', pts: px([0, 0, 1, -14, 0, -24]), stroke: trunk(3) },
      { kind: 'poly', pts: px(ellipse(0, -27, 15, 7)), fill: C.pine, stroke: ink() },
      { kind: 'poly', pts: px(ellipse(-4, -30, 8, 3)), fill: C.pineLight, stroke: null },
    ],
  },
  broadleaf: {
    reach: 2.2,
    rise: 32,
    shapes: (px) => [
      { kind: 'line', pts: px([0, 0, 0, -12]), stroke: trunk(3) },
      { kind: 'poly', pts: px(canopy([[0, -19, 9.5], [-8, -15, 7], [8, -14, 7]])), fill: C.leaf, stroke: ink() },
      { kind: 'poly', pts: px(joinRings([circle([-5, -22, 4.5], 10), circle([5, -18, 3], 10)])), fill: C.leafLight, stroke: null },
    ],
  },
  cypress: {
    reach: 1.2,
    rise: 40,
    shapes: (px) => [
      { kind: 'line', pts: px([0, 0, 0, -3]), stroke: trunk(2.4) },
      { kind: 'poly', pts: px([0, -40, 4, -28, 5, -12, 3, -2, -3, -2, -5, -12, -4, -28]), fill: C.pine, stroke: ink() },
      { kind: 'poly', pts: px([-1, -36, -4, -27, -4.5, -13, -2.5, -5, -1.5, -14, -1, -27]), fill: C.pineLight, stroke: null },
    ],
  },
}

/** One tree standing at a world point on the island top: one inert item of three shapes. */
export function tree(kind: TreeKind, x: number, y: number, id = `tree/${kind}/${x},${y}`): DrawItem {
  const d = DRAWINGS[kind]
  const foot = project(x, y, ISLAND_TOP)
  const px = (pts: number[]) => pts.map((v, k) => r3((k % 2 === 0 ? foot.x : foot.y) + v * PX))
  return {
    id,
    box: { x: x - d.reach, y: y - d.reach, z: ISLAND_TOP, w: 2 * d.reach, d: 2 * d.reach, h: (d.rise * PX) / ZS },
    shapes: d.shapes(px),
    inert: true,
  }
}

/** The groves, in planting order: [x, y, radius, kind, count]. */
export const GROVES = [
  [128, 128, 16, 'pine', 8], [84, 116, 12, 'broadleaf', 6], [40, 112, 14, 'pine', 7], [-70, 56, 14, 'pine', 7],
  [46, 88, 10, 'broadleaf', 4], [-36, -36, 14, 'broadleaf', 8], [-118, -44, 12, 'pine', 6], [-92, -112, 14, 'cypress', 6],
  [-40, -124, 12, 'cypress', 5], [8, -112, 14, 'broadleaf', 7], [60, -40, 14, 'pine', 7], [100, 28, 8, 'broadleaf', 3],
  [-44, 34, 12, 'broadleaf', 6], [34, 32, 10, 'broadleaf', 4], [-124, -4, 8, 'cypress', 3], [36, -36, 10, 'broadleaf', 4],
  [-22, -186, 14, 'broadleaf', 5], [30, -208, 12, 'pine', 4], [-8, -222, 8, 'cypress', 2],
] as const
/** The most trees the peninsula holds. */
export const MAX_TREES = 110
/** How far past a building's door wall its clear strip runs. */
const DOOR_STRIP = 8

const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, y0: r.y0 - m, x1: r.x1 + m, y1: r.y1 + m })

/**
 * What no tree may stand on or beside: every hall and civic building grown by 1, with the clear strip in front of its door (the
 * rect from its door wall 8 units out along +y, as wide as the building), and every other rect as given (roundabouts, the plaza, plots, the quay
 * apron, the lighthouse, the houses).
 */
export function treeFootprints(o: { buildings: Rect[]; others: Rect[] }): Rect[] {
  const out: Rect[] = []
  for (const r of o.buildings) {
    out.push(grow(r, 1))
    out.push({ x0: r.x0, y0: r.y1, x1: r.x1, y1: r.y1 + DOOR_STRIP }) // rule: trees-off-the-door-strip
  }
  return [...out, ...o.others]
}

export type TreeSite = { kind: TreeKind; i: number; j: number; x: number; y: number }

const overlap = (a: { x: number; y: number; reach: number }, b: { x: number; y: number; reach: number }) => Math.abs(a.x - b.x) < a.reach + b.reach && Math.abs(a.y - b.y) < a.reach + b.reach

/**
 * Where the trees stand. Each grove, in order, takes its tiles within its radius; a tile's site is its centre moved by a pure hash.
 * A site is kept when its whole box is on the lawn, clear of the crust band and the beach, and clear of the roads and footprints.
 * The grove takes the kept sites in hash order up to its count, leaving out any that overlaps a tree already taken in any grove.
 */
export function treeSites(o: { roads: Rect[]; footprints: Rect[]; cap?: number }): TreeSite[] {
  const cap = o.cap ?? MAX_TREES
  const out: (TreeSite & { reach: number })[] = []
  for (const [gx, gy, radius, kind, count] of GROVES) {
    const reach = DRAWINGS[kind].reach
    const found: (TreeSite & { reach: number; draw: number })[] = []
    for (let j = Math.floor((gy - radius) / TILE); j <= Math.ceil((gy + radius) / TILE); j++) {
      for (let i = Math.floor((gx - radius) / TILE); i <= Math.ceil((gx + radius) / TILE); i++) {
        if (Math.hypot(TILE * i - gx, TILE * j - gy) > radius) continue
        const x = TILE * i + r1((hash3(i, j, 31) - 0.5) * 2)
        const y = TILE * j + r1((hash3(i, j, 32) - 0.5) * 2)
        const onTheLawn = [x - reach, x + reach].every((cx) => [y - reach, y + reach].every((cy) => onLawn(cx, cy) && !inCrust(cx, cy) && !inBeach(cx, cy))) // rule: trees-stand-on-the-lawn
        if (!onTheLawn || !standsClear(x, y, o.roads, o.footprints, reach)) continue
        found.push({ kind, i, j, x, y, reach, draw: hash3(i, j, 35) })
      }
    }
    found.sort((p, q) => p.draw - q.draw || p.j - q.j || p.i - q.i)
    let taken = 0
    for (const site of found) {
      if (taken >= count) break
      if (out.length >= cap) return out // rule: world-trees-under-cap
      if (out.some((t) => overlap(t, site))) continue // rule: trees-stand-apart
      out.push(site)
      taken++
    }
  }
  return out
}

/** The peninsula trees: one inert item for each site. */
export function trees(o: { roads: Rect[]; footprints: Rect[]; cap?: number }): DrawItem[] {
  return treeSites(o).map((s) => tree(s.kind, s.x, s.y))
}
