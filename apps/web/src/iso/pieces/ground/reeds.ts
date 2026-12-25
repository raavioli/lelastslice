// Three clumps of reeds on the pond bank (LLS-171 ground slice, spec section 6, "Reeds"). Near band only, like the people standing.
// Each is one upright shape, as a person of slice 2 is: a point (dx, z) is [x + dx / 2, y - dx / 2, ISLAND_TOP + z].
import type { DrawItem } from '../../drawlist'
import { C } from '../../shapes'
import { THIN, sketch, type P3 } from '../movers/sketch'
import { ISLAND_TOP } from './island'
import { onPondBank } from './pond'

export const REEDS: [number, number][] = [[115, 95], [117.1, 89], [130.1, 100.9]]

const BLADES: [number, number][] = [[-0.3, 0], [-0.5, 1.3], [-0.15, 0.6], [0, 1.6], [0.15, 0.6], [0.45, 1.2], [0.3, 0]]

/** The clumps of reeds, leaving out a site that is not on the bank. */
export function reeds(sites: [number, number][] = REEDS): DrawItem[] {
  return sites
    .filter(([x, y]) => onPondBank(x, y)) // rule: reeds-on-the-bank
    .map(([x, y], k) => {
      const s = sketch()
      s.poly(BLADES.map(([dx, z]): P3 => [x + dx / 2, y - dx / 2, ISLAND_TOP + z]), C.olive, THIN)
      return { ...s.item(`reeds/${k + 1}`, 0), inert: true }
    })
}
