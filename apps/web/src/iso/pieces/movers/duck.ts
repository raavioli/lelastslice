// The duck on the pond (LLS-171 ground slice, spec section 6, "Duck"): one straight run on the deep water, near band only. It is two
// shapes in the upright plane through its line, a body and a head, and it paddles at 0.4 units a second, slower than a walker.
import { C } from '../../shapes'
import { ISLAND_TOP } from '../ground/island'
import { onDeepWater } from '../ground/pond'
import { mover, type Axis, type Mover } from './mover'
import { ball, sketch, THIN, type P3 } from './sketch'

/** A duck's route: where it starts and how far it goes along an axis. */
export type DuckRoute = { id: string; axis: Axis; at: [number, number]; by: number }

export const DUCKS: DuckRoute[] = [{ id: 'duck/1', axis: 'x', at: [119.5, 96.5], by: 8 }]

const SPEED = 0.4 // world units a second
const BODY: [number, number][] = [[-0.5, 0], [-0.55, 0.28], [-0.2, 0.4], [0.25, 0.36], [0.45, 0.12], [0.3, 0]]

/** The ducks: one mover each, leaving out a route whose two ends are not both on the deep water. */
export function ducks(opts: { reducedMotion: boolean }, routes: DuckRoute[] = DUCKS): Mover[] {
  return routes
    .filter((r) => onDeepWater(...r.at) && onDeepWater(r.axis === 'x' ? r.at[0] + r.by : r.at[0], r.axis === 'y' ? r.at[1] + r.by : r.at[1])) // rule: duck-stays-on-the-water
    .map((r) => {
      const [x, y] = r.at
      const sign = r.by < 0 ? -1 : 1
      const s = sketch()
      s.poly(BODY.map(([a, z]): P3 => [x + sign * a, y, ISLAND_TOP + z]), C.paperLight, THIN)
      s.poly(ball([x + sign * 0.4, y, ISLAND_TOP + 0.6], 0.2), C.basil, THIN)
      const it = s.item(r.id, 0)
      return mover(r.id, it.box, it.shapes, { axis: r.axis, by: r.by, seconds: Math.abs(r.by) / SPEED, phase: 0.4 }, opts)
    })
}
