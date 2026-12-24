// The delivery scooters (LLS-171 slice 2, spec section 6, "Scooter"): one goes out with its thermal bag up on the rack, one comes back with
// the bag folded flat. Five shapes each, in the upright plane through the line of the ride, on the right of the road's centre line.
import { C, shade } from '../../shapes'
import { ISLAND_TOP } from '../ground/island'
import { mover, type Axis, type Mover } from './mover'
import { ball, chain, sketch, THIN, type P3 } from './sketch'

/** A scooter's run: `at` is on the centre line of the road, `by` below 0 runs it down the axis. */
export type ScooterRun = { id: string; axis: Axis; at: [number, number]; by: number; load: 'out' | 'back' }

export const SCOOTERS: ScooterRun[] = [
  { id: 'scooter/out', axis: 'x', at: [32, 0], by: 22, load: 'out' },
  { id: 'scooter/back', axis: 'x', at: [54, 0], by: -22, load: 'back' },
]

const SPEED = 2.4 // world units a second
const ACROSS = 1.1 // how far right of the centre line it rides

/** One scooter. */
export function scooter(r: ScooterRun, opts: { reducedMotion: boolean }): Mover {
  const sign = r.by < 0 ? -1 : 1
  const across = r.axis === 'x' ? sign * ACROSS : -sign * ACROSS // rule: scooter-keeps-right
  // A point (a, z) of the scooter: `a` along its heading from the middle, `z` above the road.
  const q = (a: number, z: number): P3 =>
    r.axis === 'x' ? [r.at[0] + sign * a, r.at[1] + across, ISLAND_TOP + z] : [r.at[0] + across, r.at[1] + sign * a, ISLAND_TOP + z]
  const pts = (list: [number, number][]): P3[] => list.map(([a, z]) => q(a, z))
  const wheel = (a: number): P3[] => Array.from({ length: 10 }, (_, i) => q(a + 0.28 * Math.cos((i * Math.PI) / 5), 0.28 + 0.28 * Math.sin((i * Math.PI) / 5)))
  const top = r.load === 'out' ? 1.4 : 0.9 // rule: scooter-bag-out-folded-back

  const s = sketch()
  s.poly(chain([wheel(-0.62), wheel(0.62)]), C.ink, null)
  s.poly(pts([[-0.85, 0.45], [-0.85, 0.75], [-0.1, 0.75], [0.05, 0.5], [0.45, 0.5], [0.6, 1.15], [0.75, 1.15], [0.7, 0.4], [0.5, 0.3], [-0.6, 0.3]]), C.paperLight, THIN)
  s.poly(pts([[-0.45, 0.75], [-0.35, 1.5], [0.05, 1.5], [0.3, 1.0], [0.6, 1.05], [0.6, 0.9], [0.15, 0.75]]), shade(C.seaDeep, 0.5), THIN)
  s.poly(ball(q(-0.15, 1.72), 0.26), C.cheese, THIN)
  s.poly(pts([[-0.95, 0.75], [-0.95, top], [-0.45, top], [-0.45, 0.75]]), C.tomato, THIN)
  const it = s.item(r.id, 0)
  return mover(r.id, it.box, it.shapes, { axis: r.axis, by: r.by, seconds: Math.abs(r.by) / SPEED }, opts)
}

export const scooters = (opts: { reducedMotion: boolean }): Mover[] => SCOOTERS.map((r) => scooter(r, opts))
