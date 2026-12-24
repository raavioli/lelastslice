// The breakwater of the harbour mouth: two stone arms and a beacon (LLS-171 slice 1, spec section 6, "Breakwater arm" and "Beacon").
// They are standing items, depth sorted: boats in the basin sort after the far arm and before the near one.
import type { DrawItem } from '../../drawlist'
import { ink } from '../../drawlist'
import { project } from '../../iso'
import { hash3 } from '../../jitter'
import type { Box3 } from '../../iso'
import { C, disc, flat, flatRect, line } from '../../shapes'
import { joinRings } from './island'

const TOP = 1.2 // the height of an arm
const STONE = 0.6 // the radius of a stone on the top
const GAP = 4 // a stone every this many units along the arm

// One flat disc of `n` points, as a ring in iso units.
function ring(x: number, y: number, z: number, rad: number, n: number): number[] {
  const c = project(x, y, z)
  const out: number[] = []
  for (let k = 0; k < n; k++) out.push(Math.round((c.x + rad * Math.SQRT2 * Math.cos((2 * Math.PI * k) / n)) * 1000) / 1000, Math.round((c.y + (rad * Math.SQRT2 * Math.sin((2 * Math.PI * k) / n)) / 2) * 1000) / 1000)
  return out
}

function arm(id: string, b: Box3, along: 'x' | 'y'): DrawItem {
  const [x0, y0, x1, y1] = [b.x, b.y, b.x + b.w, b.y + b.d]
  const stones: number[][] = []
  const len = along === 'x' ? b.w : b.d
  for (let k = 0, t = 2; t < len; k++, t += GAP) {
    const across = (hash3(k, 0, 41) - 0.5) * 2 // rule: breakwater-stones-by-hash
    const [cx, cy] = along === 'x' ? [x0 + t, (y0 + y1) / 2 + across] : [(x0 + x1) / 2 + across, y0 + t]
    stones.push(ring(cx, cy, TOP, STONE, 8))
  }
  return {
    id,
    box: b,
    shapes: [
      // The two faces the viewer sees, toward +y and toward +x, as one ring.
      { kind: 'poly', pts: flat([[x0, y1, 0], [x1, y1, 0], [x1, y0, 0], [x1, y0, TOP], [x1, y1, TOP], [x0, y1, TOP]]), fill: C.stoneSide, stroke: ink(0.8) },
      flatRect(x0, y0, x1, y1, TOP, C.stone),
      { kind: 'poly', pts: joinRings(stones), fill: C.stoneDark, stroke: null },
    ],
    inert: true,
  }
}

/** The two arms and the beacon: three inert items. */
export function breakwater(): DrawItem[] {
  return [
    arm('breakwater/arm-y', { x: -33, y: 94, z: 0, w: 5, d: 40, h: TOP }, 'y'),
    arm('breakwater/arm-x', { x: -33, y: 134, z: 0, w: 41, d: 5, h: TOP }, 'x'),
    {
      id: 'breakwater/beacon',
      box: { x: 5.5, y: 136, z: TOP, w: 1, d: 1, h: 2.8 },
      shapes: [line([[6, 136.5, TOP], [6, 136.5, 3.6]], ink()), disc(6, 136.5, 3.8, 0.5, C.cheese, ink(0.8))],
      inert: true,
    },
  ]
}
