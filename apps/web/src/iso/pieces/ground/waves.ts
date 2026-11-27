// Sea waves: every wave mark of the campus in one shape, on water only
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Waves" row of the piece catalogue). Ported from the
// mockup generator scratch/lls-briefs/gen-a4.mjs lines 425 to 436 (waves).
//
// The generator scattered its marks over the picture with a seeded sequence.
// Here they are fixed to the sea itself, one candidate in each cell of a
// coarse grid, placed and ranked by a pure hash of the cell, so the marks
// stay put under the camera.
import type { DrawItem } from '../../drawlist'
import { project } from '../../iso'
import { hash3 } from '../../jitter'
import { C } from '../../shapes'
import type { Point } from '../../slots'
import { joinRings, ribbon, type Rect } from './island'

/** The most wave marks the campus draws. */
export const MAX_WAVES = 40
const CELL = 16
const PX = 1 / 6
/** A mark is 16 pixels wide in the generator, level on screen: from (x, y) it reaches (x + WAVE_REACH, y - WAVE_REACH). */
export const WAVE_REACH = (16 * PX) / 2

export type Sea = {
  /** The world rectangle the marks are scattered over. */
  bounds: Rect
  /** True where a world point is water a mark may lie on. */
  isWater: (x: number, y: number) => boolean
  count?: number
}

/** Where each wave mark starts, in world units on the water. */
export function waveMarks(o: Sea): Point[] {
  const count = Math.min(o.count ?? MAX_WAVES, MAX_WAVES) // rule: waves-at-most-40
  const { bounds: b, isWater } = o
  const found: { x: number; y: number; rank: number }[] = []
  for (let ci = Math.floor(b.x0 / CELL); ci * CELL < b.x1; ci++) {
    for (let cj = Math.floor(b.y0 / CELL); cj * CELL < b.y1; cj++) {
      const x = Math.round((ci + hash3(ci, cj, 11)) * CELL * 100) / 100
      const y = Math.round((cj + hash3(ci, cj, 12)) * CELL * 100) / 100
      if (x < b.x0 || x + WAVE_REACH > b.x1 || y - WAVE_REACH < b.y0 || y > b.y1) continue
      const wet = isWater(x, y) && isWater(x + WAVE_REACH / 2, y - WAVE_REACH / 2) && isWater(x + WAVE_REACH, y - WAVE_REACH)
      if (!wet) continue // rule: waves-on-water
      found.push({ x, y, rank: hash3(ci, cj, 13) })
    }
  }
  found.sort((p, q) => p.rank - q.rank || p.y - q.y || p.x - q.x)
  return found.slice(0, count).map(({ x, y }) => ({ x, y }))
}

// One mark: two small bumps side by side, 16 pixels wide and 2 high.
function mark(at: Point): number[] {
  const p = project(at.x, at.y, 0)
  const pts: number[] = []
  for (let k = 0; k <= 8; k++) {
    const t = (k % 4) / 4
    const up = k === 8 ? 0 : 2 * t * (1 - t) * 4
    pts.push(p.x + 2 * k * PX, p.y - up * PX)
  }
  return ribbon(pts, 1.4 * PX)
}

/** The wave marks of the campus: one inert item of 1 shape, or nothing when the sea has no room for a mark. */
export function waves(o: Sea): DrawItem[] {
  const marks = waveMarks(o)
  if (marks.length === 0) return []
  const xs = marks.flatMap((m) => [m.x, m.x + WAVE_REACH])
  const ys = marks.flatMap((m) => [m.y, m.y - WAVE_REACH])
  const m = 1 // room for the bumps and the width of the stroke
  const [x0, y0] = [Math.min(...xs) - m, Math.min(...ys) - m]
  const SLICE = 0.01
  return [
    {
      id: 'waves',
      box: { x: x0, y: y0, z: -SLICE, w: Math.max(...xs) + m - x0, d: Math.max(...ys) + m - y0, h: SLICE },
      shapes: [{ kind: 'poly', pts: joinRings(marks.map(mark)), fill: C.paperLight, stroke: null }], // rule: waves-one-shape
      inert: true,
    },
  ]
}
