// The gulls (LLS-171 slice 2, spec section 6, "Gulls"): one line each, a bird in flight upright in the plane that faces the viewer, crossing
// the map high above every mast and roof.
import { ink } from '../../drawlist'
import { hash3 } from '../../jitter'
import { mover, type Axis, type Mover } from './mover'
import { sketch, type P3 } from './sketch'

/** A gull's route: the middle of the bird at the start of its run, its height above the water and how far it flies along an axis. */
export type GullRoute = { id: string; axis: Axis; at: [number, number]; z: number; by: number }

export const GULLS: GullRoute[] = [
  { id: 'gull/1', axis: 'x', at: [-24, 112], z: 14, by: 40 },
  { id: 'gull/2', axis: 'y', at: [23, 168], z: 15.5, by: -40 },
  { id: 'gull/3', axis: 'y', at: [-60, 96], z: 16.5, by: 30 },
]

/** The lowest a gull flies: the lighthouse tops out at 13.55. */
export const GULL_FLOOR = 14

const SPEED = 2.5 // world units a second
const WING: [number, number][] = [[-0.8, 0.25], [-0.35, 0.45], [0, 0.2], [0.35, 0.45], [0.8, 0.25]]

export function gulls(opts: { reducedMotion: boolean }, routes: GullRoute[] = GULLS): Mover[] {
  return routes
    .filter((g) => g.z >= GULL_FLOOR) // rule: gull-above-the-masts
    .map((g) => {
      const n = Number(g.id.split('/')[1])
      const [x, y] = g.at
      const s = sketch()
      s.line(WING.map(([dx, dz]): P3 => [x + dx / 2, y - dx / 2, g.z + dz]), ink(1.2))
      const it = s.item(g.id, 0)
      return mover(g.id, it.box, it.shapes, { axis: g.axis, by: g.by, seconds: Math.abs(g.by) / SPEED, phase: Math.min(0.99, hash3(n, 0, 73)) }, opts)
    })
}
