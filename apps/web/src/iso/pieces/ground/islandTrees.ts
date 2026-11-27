// Island trees: the tree grove, the tree cluster and the palm, and the
// scatter that stands them on island tiles (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, the tree
// rows of the piece catalogue and "Scatter and placement rules").
// Ported from the mockup generator scratch/lls-briefs/gen-a4.mjs: the three
// drawings from lines 412 to 421 (symbols) and the scatter from lines 720 to
// 731.
//
// A tree is drawn upright, facing the viewer. The generator drew it in pixels
// at 6 pixels per iso unit; the lists below keep those numbers, x to the
// right and y down from the foot of the tree, and PX turns them into iso
// units.
import type { DrawItem, Shape, Stroke } from '../../drawlist'
import { ink, INK } from '../../drawlist'
import { project, ZS } from '../../iso'
import { hash3 } from '../../jitter'
import { C, shade } from '../../shapes'
import { ISLAND_TOP, joinRings, lawnTiles, mix, TILE, tileKey, tilesOf, type Rect, type Tiles } from './island'

export type TreeKind = 'grove' | 'cluster' | 'palm'

/** The most island trees the campus holds, however many schools there are. */
export const MAX_ISLAND_TREES = 60
/** An island keeps one tree for every this many of its tiles. */
export const TILES_PER_TREE = 21
/** And never fewer than this, where it has the room. */
export const MIN_ISLAND_TREES = 3
/** A coast tile is a palm's this often: about 1 time in 12. */
const PALM_RATE = 0.085
/** No tree stands nearer than this to a road's centre line. */
export const ROAD_CLEAR = 4.6
/** No tree stands nearer than this to a building's footprint. */
export const FOOTPRINT_CLEAR = 2

const PX = 1 / 6
const WOOD = shade(C.dough, 0.42)
const TRUNK = shade(C.olive, 0.45)
// The generator laid the shadow on in ink at 0.13 opacity; a shape has no opacity, so the colour is mixed once over the lawn.
const SHADOW = mix(C.lawn, INK, 0.13)
// On the crust a shadow is mixed over the dough: a palm's always, and a round tree's where it stands inland on crust.
const SAND_SHADOW = mix(C.dough, INK, 0.13)

type Blob = [x: number, y: number, r: number]

// A circle as a ring of `n` points, from `from` radians round.
function circle([cx, cy, r]: Blob, n = 14, from = 0): number[] {
  const out: number[] = []
  for (let k = 0; k < n; k++) out.push(cx + r * Math.cos(from + (2 * Math.PI * k) / n), cy + r * Math.sin(from + (2 * Math.PI * k) / n))
  return out
}

const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 16): number[] => {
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

type Drawing = {
  // Half the side of the square box the tree stands in, in world units.
  reach: number
  // How far the drawing rises above its foot, in pixels.
  rise: number
  // `shadow` is the colour of the tree's shadow on the ground it stands on.
  shapes: (px: (pts: number[]) => number[], shadow: string) => Shape[]
}

const trunk = (width: number, color = TRUNK): Stroke => ({ color, width: width * PX, unit: 'iso', join: 'round', cap: 'round' })

// Each many trunk line goes up one trunk, across under the leaves and down the next, so the canopy hides the joins.
const DRAWINGS: Record<TreeKind, Drawing> = {
  cluster: {
    reach: 1.95,
    rise: 31,
    shapes: (px, shadow) => [
      { kind: 'poly', pts: px(ellipse(2, 1, 21, 6.5)), fill: shadow, stroke: null },
      { kind: 'line', pts: px([-9, 0, -9, -14, 3, -14, 3, 2, 3, -14, 13, -12, 13, 0]), stroke: trunk(2.6) },
      { kind: 'poly', pts: px(canopy([[3, -20, 10.5], [-9, -16, 8.5], [13, -14, 7.5]])), fill: C.basil, stroke: ink() },
      { kind: 'poly', pts: px(joinRings([circle([-11, -19, 4], 10), circle([1, -24, 5], 10), circle([12, -17, 3.5], 10)])), fill: C.leaf, stroke: null },
    ],
  },
  grove: {
    reach: 2.6,
    rise: 36,
    shapes: (px, shadow) => [
      { kind: 'poly', pts: px(ellipse(0, 2, 31, 9)), fill: shadow, stroke: null },
      { kind: 'line', pts: px([-19, -1, -19, -13, -6, -13, -6, 3, -6, -13, 4, -9, 4, 5, 4, -9, 8, -14, 8, -2, 8, -14, 20, -12, 20, 2]), stroke: trunk(2.6) },
      { kind: 'poly', pts: px(canopy([[-6, -15, 10], [-19, -17, 9], [8, -24, 11], [21, -15, 8.5], [6, -9, 8]])), fill: C.basil, stroke: ink() },
      { kind: 'poly', pts: px(joinRings([circle([-21, -20, 4], 10), circle([6, -28, 5.5], 10), circle([20, -18, 4], 10), circle([-8, -19, 4.5], 10)])), fill: C.leaf, stroke: null },
    ],
  },
  palm: {
    reach: 1.4,
    rise: 40,
    shapes: (px, shadow) => [
      { kind: 'poly', pts: px(ellipse(2, 1, 9, 3, 12)), fill: shadow, stroke: null },
      { kind: 'line', pts: px(curve([0, 0], [5, -12], [1, -25], 6)), stroke: trunk(3, WOOD) },
      { kind: 'poly', pts: px(fronds()), fill: C.leaf, stroke: ink(1) },
    ],
  },
}

// A quadratic curve from a to b by the control point c, as `n` steps; the end point is included.
function curve(a: [number, number], c: [number, number], b: [number, number], n: number): number[] {
  const out: number[] = []
  for (let k = 0; k <= n; k++) {
    const t = k / n
    out.push((1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1])
  }
  return out
}

// Five palm fronds, each out from the crown and back to it: one ring through the crown.
function fronds(): number[] {
  const crown: [number, number] = [1, -25]
  const out: number[] = []
  for (const [dx, dy] of [[-15, -3], [-11, -12], [0, -17], [11, -12], [15, -3]] as [number, number][]) {
    const tip: [number, number] = [dx + 1, -25 + dy + 6]
    // The upright frond has no lean in the generator and so no width; here it bows out a little each way.
    const bow = dx === 0 ? 4 : 0
    out.push(...curve(crown, [dx * 0.5 + 1 - bow, -25 + dy - 5], tip, 5).slice(0, -2), ...curve(tip, [dx * 0.45 + 1 + bow, -25 + dy * 0.4 + 3], crown, 5).slice(0, -2))
  }
  return out
}

const r3 = (v: number) => Math.round(v * 1000) / 1000

/** One tree standing at a world point on the island top: one inert item. `sand` says it stands on crust, not on lawn. */
export function tree(kind: TreeKind, x: number, y: number, id = `tree/${kind}/${x},${y}`, sand = kind === 'palm'): DrawItem {
  const d = DRAWINGS[kind]
  const foot = project(x, y, ISLAND_TOP)
  const px = (pts: number[]) => pts.map((v, k) => r3((k % 2 === 0 ? foot.x : foot.y) + v * PX))
  return {
    id,
    box: { x: x - d.reach, y: y - d.reach, z: ISLAND_TOP, w: 2 * d.reach, d: 2 * d.reach, h: (d.rise * PX) / ZS },
    shapes: d.shapes(px, sand ? SAND_SHADOW : SHADOW), // rule: tree-shadow-on-its-ground
    inert: true, // rule: tree-is-scenery
  }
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

export type TreeSite = { kind: TreeKind; i: number; j: number; x: number; y: number; sand: boolean }

export type Scatter = {
  /** The islands that hold trees, in the order trees are kept under the cap: the hub, the sports island, the islet, then the schools in slot order. An empty plot holds no tree, so it is not in the list. */
  islands: Tiles[]
  /** Road centre lines, along x or along y. */
  roads: Rect[]
  /** Building footprints, and anything else no tree may stand on, such as a roundabout. */
  footprints: Rect[]
  cap?: number
  /** An island's share: one tree for every this many of its tiles (TILES_PER_TREE). */
  tilesPerTree?: number
}

const N4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]

/**
 * Where the island trees stand. Each tile draws from a pure hash of its tile
 * position. A coast tile, one with water on any of its four sides, may hold
 * a palm, about 1 time in 12. Every other tile is inland and may hold a
 * round tree, a grove or a cluster, whether it is lawn or crust. An island
 * keeps its share, one tree for every 21 of its tiles and 3 at least: the
 * tiles that drew lowest, leaving out a tree that would stand in the crown
 * of one kept before it, and any palm past a quarter of the share.
 */
export function treeSites(o: Scatter): TreeSite[] {
  const cap = o.cap ?? MAX_ISLAND_TREES
  const per = o.tilesPerTree ?? TILES_PER_TREE
  const out: TreeSite[] = []
  for (const tiles of o.islands) {
    const lawn = lawnTiles(tiles)
    const share = Math.max(MIN_ISLAND_TREES, Math.round(tiles.size / per)) // rule: trees-island-share
    const drawn: { site: TreeSite; draw: number }[] = []
    for (const [i, j] of tilesOf(tiles)) {
      const draw = hash3(i, j, 3)
      const coast = N4.some(([a, b]) => !tiles.has(tileKey(i + a, j + b)))
      const kind: TreeKind | undefined = coast ? (draw < PALM_RATE ? 'palm' : undefined) : hash3(i, j, 4) < 0.55 ? 'grove' : 'cluster' // rule: trees-by-tile-kind
      if (!kind) continue
      const x = r3(i * TILE + (hash3(i, j, 1) - 0.5) * 2)
      const y = r3(j * TILE + (hash3(i, j, 2) - 0.5) * 2)
      if (!standsClear(x, y, o.roads, o.footprints, DRAWINGS[kind].reach)) continue
      drawn.push({ site: { kind, i, j, x, y, sand: !lawn.has(tileKey(i, j)) }, draw })
    }
    drawn.sort((p, q) => p.draw - q.draw) // rule: trees-kept-by-draw
    const kept: TreeSite[] = []
    for (const { site } of drawn) {
      if (kept.length >= share) break
      if (out.length + kept.length >= cap) break // rule: trees-under-cap
      if (site.kind === 'palm' && kept.filter((k) => k.kind === 'palm').length >= Math.ceil(share / 4)) continue // rule: palms-a-quarter-at-most
      const reach = DRAWINGS[site.kind].reach
      const crowded = kept.some((k) => Math.abs(k.x - site.x) < reach + DRAWINGS[k.kind].reach && Math.abs(k.y - site.y) < reach + DRAWINGS[k.kind].reach)
      if (crowded) continue // rule: trees-stand-apart-on-island
      kept.push(site)
    }
    out.push(...kept)
  }
  return out
}

/** The island trees of the campus: one inert item for each site. */
export function islandTrees(o: Scatter): DrawItem[] {
  return treeSites(o).map((s) => tree(s.kind, s.x, s.y, `tree/${s.i},${s.j}`, s.sand))
}
