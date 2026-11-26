// The shore: the pale shallows one tile wide around an island, and the dashed
// foam line at its water line (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Shore" row of the piece
// catalogue). Ported from the mockup generator
// scratch/lls-briefs/gen-a4.mjs line 534 (the two shore paths of
// islandCrooked) and line 495 (dilate).
import type { DrawItem } from '../../drawlist'
import { C, flat } from '../../shapes'
import { coastLoop, dilate, fillLakes, tileAt, tileBounds, tileKey, type Tiles } from './island'

/** The height the shore is painted at: a thin slice under the water line, so it lies below the land and below anything afloat. */
export const SHORE_TOP = -0.01
const SLICE = 0.01
// Stroke widths the generator gave in pixels at 6 pixels per iso unit.
const PX = 1 / 6

/** The sea tiles beside an island, corner neighbours too: its shore. */
export function shoreTiles(tiles: Tiles): Set<string> {
  const out = dilate(tiles)
  for (const k of tiles) out.delete(k) // rule: shore-outside-island
  return out
}

/** Open water: true where a world point is on no island tile and on no shore. */
export function openWater(islands: Tiles[]): (x: number, y: number) => boolean {
  const taken = new Set<string>()
  for (const t of islands) for (const k of dilate(t)) taken.add(k) // rule: open-water-off-shore
  return (x, y) => !taken.has(tileKey(...tileAt(x, y)))
}

/** The shore of one island: one inert item of 2 shapes, a ground sheet under the land. */
export function shore(o: { id: string; tiles: Tiles }): DrawItem[] {
  const wide = fillLakes(dilate(o.tiles))
  const at = (loop: [number, number][]) => flat(loop.map(([x, y]): [number, number, number] => [x, y, SHORE_TOP]))
  const b = tileBounds(wide)
  // The wide round stroke softens the corners of the shallows; the box takes its half width in.
  const m = (9 * PX) / 2
  return [
    {
      id: `shore/${o.id}`,
      box: { x: b.x0 - m, y: b.y0 - m, z: SHORE_TOP - SLICE, w: b.x1 - b.x0 + 2 * m, d: b.y1 - b.y0 + 2 * m, h: SLICE },
      shapes: [
        { kind: 'poly', pts: at(coastLoop(wide)), fill: C.water, stroke: { color: C.water, width: 9 * PX, unit: 'iso', join: 'round' } }, // rule: shore-shallows
        { kind: 'poly', pts: at(coastLoop(o.tiles)), fill: null, stroke: { color: C.paperLight, width: 7 * PX, unit: 'iso', join: 'round', cap: 'round', dash: [15 * PX, 8 * PX, 6 * PX, 8 * PX] } }, // rule: shore-foam
      ],
      inert: true,
    },
  ]
}
