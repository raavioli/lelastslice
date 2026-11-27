// Island land, and the tile sets every ground piece is built on
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "The archipelago", "Island sizes and the islet" and
// the "Island land" row of the piece catalogue).
//
// An island is a set of coast tiles 4 world units wide, raised 1.5 above the
// water. Its rim tiles are the golden crust and its inside tiles are lawn.
// Geometry and colours are ported from the mockup generator
// scratch/lls-briefs/gen-a4.mjs: tiles and the crooked coast from lines 467 to
// 492, lawn and dilation from 493 to 495, the coast loop from 497 to 525, the
// six land elements from 526 to 537, the prism side from 58 to 69, the
// colours from lines 19 to 21 and the plot islands from line 673.
//
// The draw list has one ring for each polygon (drawlist.ts `Shape`), where
// the generator had paths of many rings. So each many ring element is one
// ring here: `joinRings` walks from ring to ring and back along the same
// line, and `ribbon` turns a stroke into the thin ring around it.
import type { DrawItem, Stroke } from '../../drawlist'
import { ink } from '../../drawlist'
import { hash3 } from '../../jitter'
import { C, flat, shade } from '../../shapes'
import { project } from '../../iso'
import { slotCentre, type Point, type Slot } from '../../slots'

/** The width of a coast tile, in world units: half the layout tile. */
export const TILE = 4
/** The height of the island top above the water. Everything on an island stands here. */
export const ISLAND_TOP = 1.5

export type Rect = { x0: number; y0: number; x1: number; y1: number }
/** A tile set: keys "i,j". Tile (i, j) is the square of side TILE centred on (TILE i, TILE j). */
export type Tiles = ReadonlySet<string>

export const tileKey = (i: number, j: number): string => `${i},${j}`

/** The tiles of a set, by j and then by i, lowest first. */
export function tilesOf(tiles: Tiles): [number, number][] {
  const out = [...tiles].map((k) => k.split(',').map(Number) as [number, number])
  return out.sort((a, b) => a[1] - b[1] || a[0] - b[0])
}

/** The tile a world point is on. */
export const tileAt = (x: number, y: number): [number, number] => [Math.round(x / TILE), Math.round(y / TILE)]

/** The world rectangle around a tile set. */
export function tileBounds(tiles: Tiles): Rect {
  const cells = tilesOf(tiles)
  const is = cells.map((c) => c[0])
  const js = cells.map((c) => c[1])
  return { x0: (Math.min(...is) - 0.5) * TILE, y0: (Math.min(...js) - 0.5) * TILE, x1: (Math.max(...is) + 0.5) * TILE, y1: (Math.max(...js) + 0.5) * TILE }
}

const N4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const N8: [number, number][] = [...N4, [-1, -1], [1, -1], [-1, 1], [1, 1]]

/** A tile set and every tile beside it, corner neighbours too. */
export function dilate(tiles: Tiles): Set<string> {
  const out = new Set(tiles)
  for (const [i, j] of tilesOf(tiles)) for (const [a, b] of N8) out.add(tileKey(i + a, j + b))
  return out
}

/** No lakes: the sea floods in from outside, and every tile it does not reach is land. */
export function fillLakes(tiles: Tiles): Set<string> {
  const out = new Set(tiles)
  if (out.size === 0) return out
  const cells = tilesOf(tiles)
  const lo = [Math.min(...cells.map((c) => c[0])) - 1, Math.min(...cells.map((c) => c[1])) - 1] as const
  const hi = [Math.max(...cells.map((c) => c[0])) + 1, Math.max(...cells.map((c) => c[1])) + 1] as const
  const sea = new Set([tileKey(lo[0], lo[1])])
  const todo: [number, number][] = [[lo[0], lo[1]]]
  while (todo.length > 0) {
    const [i, j] = todo.pop()!
    for (const [a, b] of N4) {
      const [x, y] = [i + a, j + b]
      const k = tileKey(x, y)
      if (x < lo[0] || y < lo[1] || x > hi[0] || y > hi[1] || out.has(k) || sea.has(k)) continue
      sea.add(k)
      todo.push([x, y])
    }
  }
  for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) if (!sea.has(tileKey(i, j))) out.add(tileKey(i, j)) // rule: island-no-lake
  return out
}

// The tiles joined to `from` edge to edge.
function pieceFrom(tiles: Tiles, from: string): Set<string> {
  const out = new Set([from])
  const todo = [from]
  while (todo.length > 0) {
    const [i, j] = todo.pop()!.split(',').map(Number) as [number, number]
    for (const [a, b] of N4) {
      const k = tileKey(i + a, j + b)
      if (tiles.has(k) && !out.has(k)) {
        out.add(k)
        todo.push(k)
      }
    }
  }
  return out
}

export type IslandDef = {
  /** The middle of the blob of land. */
  centre: Point
  /** How far the blob reaches from its centre, before the coast wanders. */
  radius: number
  /** Which coast: every island with another seed has another outline. */
  seed: number
  /** What the island must hold: footprints and road landings. Each is covered with a margin of one coast tile. */
  cover?: Rect[]
  /** The limit no other tile may leave (the reach of a slot, layout.ts). A cover is kept whole even outside it. */
  envelope?: Rect
}

/**
 * The tiles of one island: its covers with their margin, a blob with a
 * wandering radius, a scatter of single tiles along the coast so no long
 * straight shore is left, all inside the envelope, with no lake, in one piece.
 * A pure function of the definition.
 */
export function islandTiles(def: IslandDef): Set<string> {
  const { centre: c, radius: R, seed } = def
  const set = new Set<string>()
  const lock = new Set<string>()
  for (const r of def.cover ?? []) {
    for (let i = Math.round(r.x0 / TILE) - 1; i <= Math.round(r.x1 / TILE) + 1; i++) {
      for (let j = Math.round(r.y0 / TILE) - 1; j <= Math.round(r.y1 / TILE) + 1; j++) {
        set.add(tileKey(i, j)) // rule: island-covers-footprints
        lock.add(tileKey(i, j))
      }
    }
  }
  const e = def.envelope
  const allowed = (i: number, j: number) => !e || ((i - 0.5) * TILE >= e.x0 && (i + 0.5) * TILE <= e.x1 && (j - 0.5) * TILE >= e.y0 && (j + 0.5) * TILE <= e.y1)

  const phase = [0, 1, 2].map((k) => 2 * Math.PI * hash3(seed, k, 101))
  const n = Math.ceil((R * 1.6) / TILE)
  const [ci, cj] = tileAt(c.x, c.y)
  for (let i = ci - n; i <= ci + n; i++) {
    for (let j = cj - n; j <= cj + n; j++) {
      const [dx, dy] = [i * TILE - c.x, j * TILE - c.y]
      const th = Math.atan2(dy, dx)
      const reach = R * (1 + 0.13 * Math.sin(2 * th + phase[0]!) + 0.1 * Math.sin(3 * th + phase[1]!) + 0.07 * Math.sin(5 * th + phase[2]!))
      if (Math.hypot(dx, dy) < reach) set.add(tileKey(i, j))
    }
  }
  if (set.size === 0) set.add(tileKey(ci, cj))

  // Roughen the coast, twice over: each time about 3 in 10 of the sea tiles beside the land join it,
  // so the bumps are one or two tiles deep and no long straight shore is left.
  for (const pass of [0, 1]) {
    for (const [i, j] of tilesOf(set)) {
      for (const [a, b] of N4) {
        const k = tileKey(i + a, j + b)
        if (!set.has(k) && hash3(i + a, j + b, seed + 1000 * pass) < 0.3) set.add(k) // rule: island-coast-roughened
      }
    }
  }

  for (const [i, j] of tilesOf(set)) if (!lock.has(tileKey(i, j)) && !allowed(i, j)) set.delete(tileKey(i, j)) // rule: island-in-envelope

  const whole = fillLakes(set)
  const from = lock.size > 0 ? tilesOf(lock)[0]! : tileAt(c.x, c.y)
  const start = whole.has(tileKey(from[0], from[1])) ? tileKey(from[0], from[1]) : tileKey(...tilesOf(whole)[0]!)
  const piece = pieceFrom(whole, start) // rule: island-one-piece
  for (const k of lock) if (!piece.has(k)) throw new Error(`island in pieces: the cover tile ${k} is not joined to the rest`)
  return piece
}

/** The island of an empty plot: a small crooked island around its slot centre, clear of where its buoy floats. */
export function plotIslandDef(slot: Slot): IslandDef {
  const c = slotCentre(slot)
  return {
    centre: c,
    radius: 3,
    seed: slot.i * 97 + slot.j * 13 + 5,
    cover: [{ x0: c.x, y0: c.y, x1: c.x, y1: c.y }],
    // The buoy floats at the centre plus (11, 7): no tile may reach x = 6 or past it, so the shore stops short of the buoy.
    envelope: { x0: c.x - 10, y0: c.y - 10, x1: c.x + 6, y1: c.y + 10 }, // rule: plot-clear-of-buoy
  }
}

/** The inside of an island: the largest piece of the tiles that have all eight neighbours. */
export function lawnTiles(tiles: Tiles): Set<string> {
  const inner = new Set(tilesOf(tiles).filter(([i, j]) => N8.every(([a, b]) => tiles.has(tileKey(i + a, j + b)))).map(([i, j]) => tileKey(i, j))) // rule: lawn-is-inside
  let best = new Set<string>()
  const left = new Set(inner)
  for (const [i, j] of tilesOf(inner)) {
    if (!left.has(tileKey(i, j))) continue
    const piece = pieceFrom(inner, tileKey(i, j))
    for (const k of piece) left.delete(k)
    if (piece.size > best.size) best = piece // rule: lawn-one-piece
  }
  return best
}

/** The rim of an island: every tile that is not lawn. */
export function crustTiles(tiles: Tiles): Set<string> {
  const lawn = lawnTiles(tiles)
  return new Set([...tiles].filter((k) => !lawn.has(k)))
}

/**
 * The boundary of a tile set as one closed ring of world points, corners
 * only. The set must be in one piece with no lake. On screen the ring runs
 * clockwise seen from above the world (x to the right, y down).
 */
export function coastLoop(tiles: Tiles): [number, number][] {
  // Each coast edge, from its start corner to its end corner, in tile corner indices.
  const next = new Map<string, [number, number]>()
  let edges = 0
  const add = (a: [number, number], b: [number, number]) => {
    next.set(tileKey(a[0], a[1]), b)
    edges++
  }
  for (const [i, j] of tilesOf(tiles)) {
    if (!tiles.has(tileKey(i, j - 1))) add([i, j], [i + 1, j])
    if (!tiles.has(tileKey(i + 1, j))) add([i + 1, j], [i + 1, j + 1])
    if (!tiles.has(tileKey(i, j + 1))) add([i + 1, j + 1], [i, j + 1])
    if (!tiles.has(tileKey(i - 1, j))) add([i, j + 1], [i, j])
  }
  const cells = tilesOf(tiles)
  if (cells.length === 0) throw new Error('coast: no tiles')
  const start = cells[0]!
  const loop: [number, number][] = []
  let cur: [number, number] = start
  do {
    loop.push(cur)
    cur = next.get(tileKey(cur[0], cur[1]))!
  } while (cur !== undefined && !(cur[0] === start[0] && cur[1] === start[1]) && loop.length <= edges)
  if (cur === undefined || loop.length !== edges || next.size !== edges) throw new Error('coast: the tiles are not in one piece with no lake') // rule: coast-one-ring
  const corners = loop.filter((q, k) => {
    const a = loop[(k + loop.length - 1) % loop.length]!
    const b = loop[(k + 1) % loop.length]!
    return (q[0] - a[0]) * (b[1] - q[1]) !== (q[1] - a[1]) * (b[0] - q[0])
  })
  return corners.map(([i, j]) => [(i - 0.5) * TILE, (j - 0.5) * TILE])
}

/**
 * Several closed rings as one. The walk goes round each ring from its first
 * point, steps to the first point of the next, and at the end steps back the
 * way it came, so the steps between rings enclose nothing. For a shape with
 * no stroke, or one whose steps lie under an outline of the same colour.
 */
export function joinRings(rings: number[][]): number[] {
  const out: number[] = []
  for (const r of rings) out.push(...r, r[0]!, r[1]!)
  for (let k = rings.length - 2; k >= 1; k--) out.push(rings[k]![0]!, rings[k]![1]!) // rule: join-encloses-nothing
  return out
}

/** A stroke as a filled ring: the outline `width` wide around an open polyline, in iso units. */
export function ribbon(pts: number[], width: number): number[] {
  const n = pts.length / 2
  const left: number[] = []
  const right: number[] = []
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1)
    const b = Math.min(n - 1, k + 1)
    const [dx, dy] = [pts[2 * b]! - pts[2 * a]!, pts[2 * b + 1]! - pts[2 * a + 1]!]
    const len = Math.hypot(dx, dy) || 1
    const [nx, ny] = [(-dy / len) * (width / 2), (dx / len) * (width / 2)]
    left.push(r3(pts[2 * k]! + nx), r3(pts[2 * k + 1]! + ny))
    right.unshift(r3(pts[2 * k]! - nx), r3(pts[2 * k + 1]! - ny))
  }
  return [...left, ...right]
}

const r3 = (v: number) => Math.round(v * 1000) / 1000

/** A colour part of the way from one palette colour to another. */
export function mix(from: string, to: string, t: number): string {
  const [a, b] = [parseInt(from.slice(1), 16), parseInt(to.slice(1), 16)]
  const c = [16, 8, 0].map((s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

export const CRUST_SIDE = shade(C.dough, 0.2)
const CRUST_TICK = shade(C.dough, 0.16)
// The generator laid the dark lawn squares on at 0.38 opacity; a shape has no opacity, so the colour is mixed once.
const LAWN_CHECK = mix(C.lawn, C.lawnDark, 0.38)
// Stroke widths the generator gave in pixels at 6 pixels per iso unit.
const PX = 1 / 6
const soft: Stroke = { color: CRUST_SIDE, width: 0.6, unit: 'px', join: 'round' }

/**
 * The land of one island: one item of 6 shapes. With a `hit` it is the one
 * item that carries its school's or its plot's name; without, it is scenery
 * (the hub, the sports island, the islet).
 */
export function island(o: { id: string; tiles: Tiles; hit?: string }): DrawItem[] {
  const { tiles } = o
  const lawn = lawnTiles(tiles)
  if (lawn.size === 0) throw new Error(`island ${o.id} has no lawn: it is too small to be an island`)
  const coast = coastLoop(tiles)

  // The crust side, seen from the front: the top ring, dropped to the water along every edge that faces the viewer.
  const n = coast.length
  const faces = coast.map(([x, y], k) => {
    const [bx, by] = coast[(k + 1) % n]!
    return by - y - (bx - x) > 0 // the outward normal (dy, -dx) points at the viewer, who looks along +x and +y
  })
  const side: [number, number, number][] = []
  coast.forEach(([x, y], k) => {
    const [before, after] = [faces[(k + n - 1) % n]!, faces[k]!]
    if (!before) side.push([x, y, ISLAND_TOP])
    if (before || after) side.push([x, y, 0])
    if (before && !after) side.push([x, y, ISLAND_TOP])
  })
  const sidePts = flat(side)
  const top = coast.map(([x, y]): [number, number, number] => [x, y, ISLAND_TOP])

  const ticks: number[][] = []
  const checks: number[][] = []
  const [fi, fj] = tilesOf(lawn)[0]!
  for (const [i, j] of tilesOf(tiles)) {
    const [x, y] = [i * TILE, j * TILE]
    if (!lawn.has(tileKey(i, j))) {
      // One short tick on each crust tile, leaning one way and then the other.
      const sg = (i + j) & 1 ? 1 : -1
      const [a, b] = [project(x - 0.9, y - 0.4 * sg, ISLAND_TOP), project(x + 0.9, y + 0.4 * sg, ISLAND_TOP)]
      ticks.push(ribbon([a.x, a.y, b.x, b.y], 1.6 * PX))
    } else if (((i + j) & 1) === ((fi + fj) & 1)) {
      checks.push(flat([[x - 2, y - 2, ISLAND_TOP], [x + 2, y - 2, ISLAND_TOP], [x + 2, y + 2, ISLAND_TOP], [x - 2, y + 2, ISLAND_TOP]]))
    }
  }

  const b = tileBounds(tiles)
  return [
    {
      id: `island/${o.id}`,
      box: { x: b.x0, y: b.y0, z: 0, w: b.x1 - b.x0, d: b.y1 - b.y0, h: ISLAND_TOP },
      shapes: [
        { kind: 'poly', pts: sidePts, fill: CRUST_SIDE, stroke: soft }, // rule: land-crust-side
        { kind: 'line', pts: [...sidePts, sidePts[0]!, sidePts[1]!], stroke: ink() }, // rule: land-water-line
        { kind: 'poly', pts: flat(top), fill: C.dough, stroke: ink() }, // rule: land-crust-top
        { kind: 'poly', pts: joinRings(ticks), fill: CRUST_TICK, stroke: null }, // rule: land-crust-ticks
        { kind: 'poly', pts: flat(coastLoop(lawn).map(([x, y]): [number, number, number] => [x, y, ISLAND_TOP])), fill: C.lawn, stroke: ink(0.8) }, // rule: land-lawn
        { kind: 'poly', pts: joinRings(checks), fill: LAWN_CHECK, stroke: null }, // rule: land-lawn-checker
      ],
      ...(o.hit === undefined ? { inert: true } : { hit: o.hit, primary: true }), // rule: land-carries-hit
    },
  ]
}
