// The vans (LLS-171 slice 2, spec section 6, "Van"): the supply van that comes down the trunk from the mainland, and the one parked in
// the bay at the kitchen door of the Pizza Center. Seven shapes each, built like the eco bus (the three helpers q, lq and eq are
// copied from it, not shared). A van heads up its axis, or down it when `by` is below 0; with no `by` it is parked, a plain item.
import type { Stroke } from '../../drawlist'
import { C } from '../../shapes'
import { ISLAND_TOP } from '../ground/island'
import { mover, type Axis, type Mover } from './mover'
import { chain, sketch, THIN, type P3 } from './sketch'

/** A van's site: the middle of the van at the start of its run (or where it stands), on its axis. */
export type VanSite = { id: string; axis: Axis; at: [number, number]; by?: number }

export const VANS: VanSite[] = [
  { id: 'van/supply', axis: 'y', at: [-1, -117], by: 37 },
  { id: 'van/kitchen', axis: 'y', at: [26.4, 6.8] },
]

// Shapes in one van: its row in the piece catalogue.
export const VAN_SHAPES = 7

const HALF_LENGTH = 2.5
const HALF_WIDTH = 0.95
const SPEED = 1.6 // world units a second
const BAND: Stroke = { color: C.tomato, width: 1.6, unit: 'px', join: 'round', cap: 'round' }

/** One van. It is a mover only when the site has a `by`, and then only while motion is on. */
export function van(site: VanSite, opts: { reducedMotion: boolean }): Mover {
  const [ha, hw, z0, z1] = [HALF_LENGTH, HALF_WIDTH, 0.35, 2.6]
  const sign = (site.by ?? 1) < 0 ? -1 : 1
  const base: P3 = [site.at[0], site.at[1], ISLAND_TOP]
  // A point of the van: `a` along its heading, `c` across it, `z` above the road.
  const q = (a: number, c: number, z: number): P3 => (site.axis === 'x' ? [base[0] + sign * a, base[1] + c, base[2] + z] : [base[0] + c, base[1] + sign * a, base[2] + z])
  const lq = (a0: number, a1: number, za: number, zb: number): P3[] => [q(a0, hw, za), q(a0, hw, zb), q(a1, hw, zb), q(a1, hw, za)]
  const eq = (c0: number, c1: number, za: number, zb: number): P3[] => [q(ha, c0, za), q(ha, c0, zb), q(ha, c1, zb), q(ha, c1, za)]
  const wheel = (a: number): P3[] => Array.from({ length: 12 }, (_, i) => q(a + 0.45 * Math.cos((i * Math.PI) / 6), hw, 0.45 + 0.45 * Math.sin((i * Math.PI) / 6)))

  const s = sketch()
  s.poly(chain([wheel(-1.5), wheel(1.5)]), C.ink, null)
  s.poly(lq(-ha, ha, z0, z1), C.paperLight)
  s.poly(eq(-hw, hw, z0, z1), C.paper)
  s.poly([q(-ha, -hw, z1), q(ha, -hw, z1), q(ha, hw, z1), q(-ha, hw, z1)], C.paperLight)
  // The cab window on the long side, round the corner to the windscreen, joined along the sill.
  s.poly(chain([lq(1.2, 2.2, 1.5, 2.3), [q(ha, hw, 1.5)], [q(ha, 0.75, 1.5), q(ha, 0.75, 2.3), q(ha, -0.75, 2.3), q(ha, -0.75, 1.5)]]), C.glass, THIN)
  s.line([q(-ha, hw, 1.2), q(1.0, hw, 1.2)], BAND)
  s.poly([q(-1.6, hw, 1.45), q(-0.4, hw, 1.45), q(-1.0, hw, 2.35)], C.cheese, THIN)

  const drawn = s.item(site.id, 0)
  if (site.by === undefined) return { ...drawn, inert: true }
  return mover(site.id, drawn.box, drawn.shapes, { axis: site.axis, by: site.by, seconds: Math.abs(site.by) / SPEED }, opts)
}

/** The vans: the one that runs and the one that is parked. */
export const vans = (opts: { reducedMotion: boolean }): Mover[] => VANS.map((v) => van(v, opts))
