// The quay of the harbour basin: one ground sheet of five shapes (LLS-171 slice 1, spec section 6, "quay()"): the stone apron, the
// face toward the water, a stone course, five bollards and a ladder. The east side of the basin faces away from the viewer, so it
// has an apron and no face. Scenery, not depth sorted.
import type { DrawItem } from '../../drawlist'
import { ink } from '../../drawlist'
import { C, faceRect, flat, line, poly } from '../../shapes'
import { ISLAND_TOP, joinRings } from './island'

const BOLLARD = 0.8

/** The quay sheet. */
export function quay(): DrawItem[] {
  const bollards = [-24, -12, 0, 12, 24].map((x) => flat([[x - BOLLARD / 2, 94.5 - BOLLARD / 2, ISLAND_TOP], [x + BOLLARD / 2, 94.5 - BOLLARD / 2, ISLAND_TOP], [x + BOLLARD / 2, 94.5 + BOLLARD / 2, ISLAND_TOP], [x - BOLLARD / 2, 94.5 + BOLLARD / 2, ISLAND_TOP]]))
  return [
    {
      id: 'quay',
      box: { x: -32, y: 92, z: ISLAND_TOP - 0.01, w: 64, d: 42, h: 0.01 },
      shapes: [
        poly([[-32, 92, ISLAND_TOP], [32, 92, ISLAND_TOP], [32, 134, ISLAND_TOP], [28, 134, ISLAND_TOP], [28, 96, ISLAND_TOP], [-32, 96, ISLAND_TOP]], C.stone, ink(0.8)),
        faceRect('y', 96, -28, 28, 0, ISLAND_TOP, C.stoneSide),
        line([[-28, 96, 0.75], [28, 96, 0.75]], { color: C.stoneDark, width: 0.8, unit: 'px' }),
        { kind: 'poly', pts: joinRings(bollards), fill: C.inkSoft, stroke: null },
        line([[19.6, 96, 0], [19.6, 96, 1.5], [20.4, 96, 1.5], [20.4, 96, 0]], ink(0.8)),
      ],
      inert: true,
    },
  ]
}
