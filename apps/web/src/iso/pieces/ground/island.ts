// What every ground piece shares: the tile width, the height of the land above the water, the tile key, and the helpers that turn
// strokes and many rings into one ring each (LLS-171 slice 1; backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md).
// The islands this file once built went with the archipelago: the land is the peninsula of land.ts.
//
// The draw list has one ring for each polygon (drawlist.ts `Shape`), where
// the generator had paths of many rings. So each many ring element is one
// ring here: `joinRings` walks from ring to ring and back along the same
// line, and `ribbon` turns a stroke into the thin ring around it.

/** The width of a tile, in world units: the grid the land is tested on and the trees are sown on. */
export const TILE = 4
/** The height of the land top above the water. Everything on the land stands here. */
export const ISLAND_TOP = 1.5

export type Rect = { x0: number; y0: number; x1: number; y1: number }
/** A tile set: keys "i,j". Tile (i, j) is the square of side TILE centred on (TILE i, TILE j). */
export type Tiles = ReadonlySet<string>

export const tileKey = (i: number, j: number): string => `${i},${j}`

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
