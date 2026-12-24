// The seats: seven, four on the quay and three beside the south walk, near band only (LLS-171 slice 2, spec section 6, "Seats,
// lamps"). Each is three shapes: the legs, the seat and the back. Scenery, crisp, facing +y.
import type { DrawItem } from '../../drawlist'
import { ink } from '../../drawlist'
import { C, faceRect, line, poly, shade } from '../../shapes'
import { THIN } from '../movers/sketch'
import { ISLAND_TOP } from './island'

/** Where the seats stand, as centres: four on the quay, three beside the south walk. */
export const SEATS: [number, number][] = [[-21, 92.35], [-9, 92.35], [9, 92.35], [21, 92.35], [8, 15.6], [42, 15.6], [54, 15.6]]

const W = 1.6
const D = 0.6

/** One seat at a centre, 1.6 along x and 0.6 deep. */
function seat(n: number, x: number, y: number): DrawItem {
  const z = ISLAND_TOP
  return {
    id: `seat/${n}`,
    box: { x: x - W / 2, y: y - D / 2, z, w: W, d: D, h: 0.9 },
    shapes: [
      line([[x - 0.6, y, z], [x - 0.6, y, z + 0.45], [x + 0.6, y, z + 0.45], [x + 0.6, y, z]], ink(1.2)),
      poly([[x - W / 2, y - D / 2, z + 0.45], [x + W / 2, y - D / 2, z + 0.45], [x + W / 2, y + D / 2, z + 0.45], [x - W / 2, y + D / 2, z + 0.45]], shade(C.dough, 0.42), THIN),
      faceRect('y', y - D / 2, x - W / 2, x + W / 2, z + 0.55, z + 0.9, shade(C.dough, 0.25), THIN),
    ],
    inert: true,
  }
}

/** The seven seats. */
export const seats = (): DrawItem[] => SEATS.map(([x, y], k) => seat(k + 1, x, y))
