// The stone slabs of a planned school's site (the campus catalogue spec, backlog/docs/specs): one for each course of the school, so the
// visitor reads the size of a school from the ground. Each slab is a footing poured where a hall will stand, 2.6 by 3.0 world units, a
// unit apart, five to a row, the rows filled from the back; the grid sits in the middle of the rect it is given. Pure geometry;
// `plotGround` and the yard slabs draw it.
import type { Rect } from './island'

export const SLAB_W = 2.6
export const SLAB_D = 3
const GAP = 1
const PER_ROW = 5
/** The most slabs a site holds: three full rows, the size of the largest school of the plan. */
export const MAX_SLABS = 15

/**
 * How a grid is laid. `perRow` slabs to a row, and `trunk`, when set, the width of a gap in the middle of every row: the road that
 * runs between the two halls of a yard. A site on the soil lays five to a row with no gap; a strip in a yard lays up to ten.
 */
export type Layout = { perRow: number; trunk?: number }
export const SITE: Layout = { perRow: PER_ROW }
export const YARD_STRIP: Layout = { perRow: 10, trunk: 8 }

const colsOf = (n: number, l: Layout) => Math.min(n, l.perRow)
const gapAfter = (cols: number, l: Layout) => (l.trunk !== undefined && cols > 1 ? Math.floor(cols / 2) : -1)

/** The width and depth of the grid `n` slabs make. */
export function slabGrid(n: number, l: Layout = SITE): { w: number; d: number } {
  const cols = colsOf(n, l)
  const rows = Math.ceil(n / l.perRow)
  const extra = gapAfter(cols, l) >= 0 ? l.trunk! - GAP : 0
  return { w: cols * SLAB_W + (cols - 1) * GAP + extra, d: rows * SLAB_D + (rows - 1) * GAP }
}

/** `n` slab rects in `rect`, in course order. Throws above `MAX_SLABS`. */
export function slabRings(rect: Rect, n: number, l: Layout = SITE): Rect[] {
  if (n > MAX_SLABS) throw new Error(`A site holds at most ${MAX_SLABS} slabs, not ${n}`)
  const g = slabGrid(n, l)
  const half = gapAfter(colsOf(n, l), l)
  // A grid with a gap puts the middle of the gap, the road, on the middle of the rect; one without puts its own middle there.
  const mid = (rect.x0 + rect.x1) / 2
  const x0 = half >= 0 ? mid - (half * SLAB_W + (half - 1) * GAP) - l.trunk! / 2 : mid - g.w / 2
  const y0 = (rect.y0 + rect.y1) / 2 - g.d / 2
  return Array.from({ length: n }, (_, k) => { // rule: slab-for-each-course
    const col = k % l.perRow
    const sx = x0 + col * (SLAB_W + GAP) + (half >= 0 && col >= half ? l.trunk! - GAP : 0)
    const sy = y0 + Math.floor(k / l.perRow) * (SLAB_D + GAP)
    return { x0: sx, y0: sy, x1: sx + SLAB_W, y1: sy + SLAB_D }
  })
}
