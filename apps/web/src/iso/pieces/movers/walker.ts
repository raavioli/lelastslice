// People on the campus (LLS-171 slice 2, spec section 6, "Walkers and people standing"). A person is two shapes: a body in a jumper and a
// head, upright in the plane that faces the viewer. This file holds the people standing and the walkers, who run at 0.7 units a second
// along the south walk, the quay and the plaza and nowhere else.
import type { DrawItem } from '../../drawlist'
import { C, shade } from '../../shapes'
import { hash3 } from '../../jitter'
import { ISLAND_TOP } from '../ground/island'
import { walkable } from '../ground/paths'
import { mover, type Axis, type Mover } from './mover'
import { ball, sketch, THIN } from './sketch'

// The jumpers, by a person's number modulo 5.
const JUMPERS = [C.tomato, C.basil, shade(C.seaDeep, 0.5), C.cheese, C.olive]

/** One person: body and head, standing at (x, y) on the island top, as an item with no run. */
export function person(id: string, n: number, x: number, y: number): DrawItem {
  const up = (dx: number, z: number): [number, number, number] => [x + dx / 2, y - dx / 2, ISLAND_TOP + z]
  const s = sketch()
  s.poly([up(-0.16, 0), up(-0.32, 1.2), up(0.32, 1.2), up(0.16, 0)], JUMPERS[n % 5]!, THIN)
  s.poly(ball([x, y, ISLAND_TOP + 1.5], 0.28), C.doughTint, THIN)
  return { ...s.item(id, 0), inert: true }
}

/** Where people stand: customers at the Pizza Center door, the cook at the kitchen door, two on the quay edge. */
export const STANDERS: [number, number][] = [[16.5, 14.6], [17.5, 14.9], [24.2, 6.4], [-16.5, 95.3], [-15.5, 95.2]]

/** The five people standing, near band only. */
export const standers = (): DrawItem[] => STANDERS.map(([x, y], k) => person(`stander/${k + 1}`, k + 1, x, y))

/** A walker's route: where it starts and how far it goes along an axis (down it when `by` is below 0). */
export type WalkRoute = { id: string; axis: Axis; at: [number, number]; by: number }

export const WALKS: WalkRoute[] = [
  { id: 'walker/1', axis: 'x', at: [4, 17.4], by: 18 },
  { id: 'walker/2', axis: 'x', at: [58, 16.6], by: -24 },
  { id: 'walker/3', axis: 'x', at: [33, 17.4], by: 24 },
  { id: 'walker/4', axis: 'x', at: [-5, 16.6], by: -33 },
  { id: 'walker/5', axis: 'x', at: [-36, 17.4], by: 30 },
  { id: 'walker/6', axis: 'y', at: [29.3, 97], by: 32 },
  { id: 'walker/7', axis: 'y', at: [30.5, 130], by: -30 },
  { id: 'walker/8', axis: 'x', at: [-26, 93.1], by: 22 },
  { id: 'walker/9', axis: 'x', at: [26, 93.8], by: -22 },
  { id: 'walker/10', axis: 'x', at: [-5, 8.4], by: 10 },
  { id: 'walker/11', axis: 'y', at: [8.4, -5], by: 10 },
]

/** The walkers of the plaza: near band only, like the people standing. */
export const isNearWalker = (id: string): boolean => id === 'walker/10' || id === 'walker/11'

const SPEED = 0.7 // world units a second

/** The walkers: one mover each, leaving out a route that is not walk ground at both ends. */
export function walkers(opts: { reducedMotion: boolean }, routes: WalkRoute[] = WALKS): Mover[] {
  return routes
    .filter((r) => walkable(...r.at) && walkable(r.axis === 'x' ? r.at[0] + r.by : r.at[0], r.axis === 'y' ? r.at[1] + r.by : r.at[1])) // rule: walker-on-walk-ground
    .map((r) => {
      const n = Number(r.id.split('/')[1])
      const it = person(r.id, n, r.at[0], r.at[1])
      // Rounded to 3 places, not the 2 of the spec: at 2 places walkers 6 and 8, and 9 and 10, would start in step (measured).
      const phase = Math.min(0.99, Math.round(hash3(n, 0, 71) * 1000) / 1000)
      return mover(r.id, it.box, it.shapes, { axis: r.axis, by: r.by, seconds: Math.abs(r.by) / SPEED, phase }, opts)
    })
}
