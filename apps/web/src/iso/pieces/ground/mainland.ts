// The mainland: three small inert houses on the far side of the neck (LLS-171 slice 1, spec section 6, "Mainland houses"). They carry
// no label, no hit and no door.
import type { DrawItem } from '../../drawlist'
import { block, C, faces } from '../../shapes'
import { ISLAND_TOP, type Rect } from './island'

/** The footprints of the three houses. */
export const HOUSES: readonly Rect[] = [
  { x0: -34, y0: -204, x1: -26, y1: -198 },
  { x0: 12, y0: -196, x1: 20, y1: -190 },
  { x0: 14, y0: -218, x1: 22, y1: -212 },
]

/** The three houses, each one inert item of three shapes. */
export function mainland(): DrawItem[] {
  return HOUSES.map((r, k) => {
    const box = { x: r.x0, y: r.y0, z: ISLAND_TOP, w: r.x1 - r.x0, d: r.y1 - r.y0, h: 2.6 }
    return { id: `mainland/house-${k + 1}`, box, shapes: block(box, faces(C.doughTint, C.roof), { hatch: false }), inert: true }
  })
}
