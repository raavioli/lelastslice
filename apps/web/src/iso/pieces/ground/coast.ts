// The coast of the peninsula: five ground sheets round the land ring, painted in order (LLS-171 slice 1, spec section 6, rows 1,
// 3, 4, 6 and 9): the shallows with the foam line, the cliff on the near coasts, the sand rim, Cove Beach and the crust
// promenade. All are scenery. The cliff, like the other ground sheets, is not depth sorted.
import type { DrawItem, Stroke } from '../../drawlist'
import { ink } from '../../drawlist'
import { project } from '../../iso'
import { C, flat, flatRect, shade } from '../../shapes'
import { ISLAND_TOP, joinRings, ribbon } from './island'
import { BASIN, BEACH_BAND, CRUST_BAND, LAND_RING, sheetBox } from './land'

const PX = 1 / 6
const CLIFF = shade(C.dough, 0.2)
const CRUST_TICK = shade(C.dough, 0.16)
const soft: Stroke = { color: CLIFF, width: 0.6, unit: 'px', join: 'round' }
// The shallows are a wide stroke round the ring, and the foam is the dashed line of today's shore, on the water line.
const SHALLOW_STROKE: Stroke = { color: C.shallows, width: 12, unit: 'iso', join: 'round' }
const FOAM: Stroke = { color: C.paperLight, width: 7 * PX, unit: 'iso', join: 'round', cap: 'round', dash: [15 * PX, 8 * PX, 6 * PX, 8 * PX] }
const WATER = -0.01

const ringAt = (ring: readonly { x: number; y: number }[], z: number): number[] => flat(ring.map((p): [number, number, number] => [p.x, p.y, z]))

/** The cliff: the land ring dropped to the water along every edge that faces the viewer, as one ring, and its water line. */
function cliff(): { side: number[] } {
  const n = LAND_RING.length
  const faces = LAND_RING.map((p, k) => {
    const b = LAND_RING[(k + 1) % n]!
    return b.y - p.y - (b.x - p.x) > 0 // the outward normal (dy, -dx) points at the viewer, who looks along +x and +y
  })
  const side: [number, number, number][] = []
  LAND_RING.forEach((p, k) => {
    const [before, after] = [faces[(k + n - 1) % n]!, faces[k]!]
    if (!before) side.push([p.x, p.y, ISLAND_TOP])
    if (before || after) side.push([p.x, p.y, 0]) // rule: cliff-on-near-coasts-only
    if (before && !after) side.push([p.x, p.y, ISLAND_TOP])
  })
  return { side: flat(side) }
}

/** The five ground sheets of the coast, in paint order. */
export function coast(): DrawItem[] {
  const { side } = cliff()
  const tick = (k: number): number[] => {
    const p = CRUST_BAND[k]!
    const sg = (k / 2) & 1 ? 1 : -1
    const [a, b] = [project(p.x - 0.9, p.y - 0.4 * sg, ISLAND_TOP), project(p.x + 0.9, p.y + 0.4 * sg, ISLAND_TOP)]
    return ribbon([a.x, a.y, b.x, b.y], 1.6 * PX)
  }
  const outer = CRUST_BAND.length / 2 // the first half of a band is the coast itself, the rest its inner edge
  const ticks: number[][] = []
  for (let k = 0; k < outer; k += 2) ticks.push(tick(k))
  return [
    {
      id: 'coast/shallows',
      box: sheetBox(LAND_RING, WATER),
      shapes: [
        { kind: 'poly', pts: ringAt(LAND_RING, WATER), fill: C.shallows, stroke: SHALLOW_STROKE },
        flatRect(BASIN.x0, BASIN.y0, BASIN.x1, BASIN.y1, WATER, C.shallows, null),
        { kind: 'poly', pts: ringAt(LAND_RING, WATER), fill: null, stroke: FOAM },
      ],
      inert: true,
    },
    {
      id: 'coast/cliff',
      box: { ...sheetBox(LAND_RING, ISLAND_TOP), z: 0, h: ISLAND_TOP },
      shapes: [
        { kind: 'poly', pts: side, fill: CLIFF, stroke: soft },
        { kind: 'line', pts: [...side, side[0]!, side[1]!], stroke: ink() },
      ],
      inert: true,
    },
    {
      id: 'coast/sand',
      box: sheetBox(LAND_RING, ISLAND_TOP),
      shapes: [{ kind: 'poly', pts: ringAt(LAND_RING, ISLAND_TOP), fill: C.sand, stroke: ink() }],
      inert: true,
    },
    {
      id: 'coast/beach',
      box: sheetBox(BEACH_BAND, ISLAND_TOP),
      shapes: [{ kind: 'poly', pts: ringAt(BEACH_BAND, ISLAND_TOP), fill: C.sand, stroke: null }],
      inert: true,
    },
    {
      id: 'crust',
      box: sheetBox(CRUST_BAND, ISLAND_TOP, 1),
      shapes: [
        { kind: 'poly', pts: ringAt(CRUST_BAND, ISLAND_TOP), fill: C.dough, stroke: ink(0.8) },
        { kind: 'poly', pts: joinRings(ticks), fill: CRUST_TICK, stroke: null },
      ],
      inert: true,
    },
  ]
}
