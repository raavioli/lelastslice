// The crates by the kitchen door of the Pizza Center: one block of tomatoes in wooden crates, near band only (LLS-171 slice 2, spec
// section 6, "Van"). Three shapes. Scenery, crisp.
import type { DrawItem } from '../../drawlist'
import { block, C, shade } from '../../shapes'
import { ISLAND_TOP } from './island'

/** The crates at the kitchen door. */
export function crates(): DrawItem[] {
  const b = { x: 23.5, y: 8.7, z: ISLAND_TOP, w: 1, d: 1.6, h: 1 }
  return [{ id: 'crates/kitchen', box: b, shapes: block(b, { top: C.tomato, left: shade(C.dough, 0.42), right: shade(C.dough, 0.25) }, { hatch: false }), inert: true }]
}
