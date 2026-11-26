// The signpost of an empty plot: a wooden post, a pale board and two red
// lines of writing (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "The archipelago"; the "Signpost"
// row of the piece catalogue: 3 shapes, one on each empty plot). It is
// scenery: the plot's land carries the plot's hit and its name, and the words
// "new school" are the plot's label (plotMarker.ts).
//
// Ported from signpost in the design generator, scratch/lls-briefs/gen-a4.mjs
// lines 664 to 666, and its place beside the slot centre from line 713.
import { ink, type DrawItem, type Stroke } from '../../drawlist'
import { C, line, poly, shade } from '../../shapes'
import { slotCentre, type Slot } from '../../slots'
import { ZI } from './network'

/** The post, the board and the writing. */
export const SIGNPOST_SHAPES = 3

const WOOD = shade(C.dough, 0.42)
// The post stands this far from the slot centre along x and along y, off both roads that cross there.
const BESIDE = 4.2
const HALF_BOARD = 1.9
const TOP = 3.5
// A line of writing is this tall: about one pixel at the mid zoom, as the generator's stroke.
const WRITING_H = 0.15

/** The signpost of plot `n`, counted from 1 in slot order, on the plot at `slot`. */
export function signpost(n: number, slot: Slot): DrawItem[] {
  const c = slotCentre(slot)
  const [x, y] = [c.x + BESIDE, c.y + BESIDE] // rule: signpost-beside-the-crossing
  const z = ZI // rule: signpost-on-island-top

  const post: Stroke = { color: WOOD, width: 2, unit: 'px', join: 'round', cap: 'round' }
  // A line of writing is a thin rectangle flat on the board's face.
  const row = (x0: number, x1: number, at: number): [number, number, number][] => [
    [x + x0, y, z + at - WRITING_H / 2],
    [x + x1, y, z + at - WRITING_H / 2],
    [x + x1, y, z + at + WRITING_H / 2],
    [x + x0, y, z + at + WRITING_H / 2],
  ]
  const [long, short] = [row(-1.3, 1.3, 3.05), row(-1.3, 0.6, 2.55)]
  const shapes = [
    line([[x, y, z], [x, y, z + 3.4]], post),
    poly([[x - HALF_BOARD, y, z + 2.1], [x + HALF_BOARD, y, z + 2.1], [x + HALF_BOARD, y, z + TOP], [x - HALF_BOARD, y, z + TOP]], C.paperLight, ink()),
    // Two lines as one shape: the step from one to the other and back encloses nothing (as unionPoly in span.ts).
    poly([...long, long[0]!, ...short, short[0]!], C.tomato, null),
  ]
  return [{ id: `plot:${n}/signpost`, box: { x: x - HALF_BOARD, y: y - 0.1, z, w: 2 * HALF_BOARD, d: 0.2, h: TOP }, shapes, inert: true }]
}

/** One signpost on each empty plot; `plots` are in slot order, so plot 1 comes first. */
export function signposts(plots: readonly Slot[]): DrawItem[] {
  return plots.flatMap((slot, k) => signpost(k + 1, slot))
}
