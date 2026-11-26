// The buoy: one beside each empty plot, on water (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Buoy" row of the piece catalogue and the buoys rule). Ported from the
// mockup generator scratch/lls-briefs/gen-a4.mjs lines 626 to 629 (buoy) and
// its placing at line 740.
import type { DrawItem } from '../../drawlist'
import { ink } from '../../drawlist'
import { project, ZS } from '../../iso'
import { C } from '../../shapes'
import { slotCentre, type Point, type Slot } from '../../slots'

// The generator drew the buoy in pixels at 6 pixels per iso unit.
const PX = 1 / 6
const BODY = 1.6 // the height of the float, in world units
const REACH = 0.75 // half the side of the buoy's box

/** Where the buoy of an empty plot floats: the plot's slot centre plus (11, 7). */
export function buoySite(plot: Slot): Point {
  const c = slotCentre(plot)
  return { x: c.x + 11, y: c.y + 7 } // rule: buoy-beside-plot
}

const r3 = (v: number) => Math.round(v * 1000) / 1000

/** One buoy floating at a world point: one inert item of 4 shapes (ripple, float, mast, lamp). */
export function buoy(o: { id: string; x: number; y: number }): DrawItem {
  const foot = project(o.x, o.y, 0)
  const top = -BODY * ZS // the top of the float, in iso units above the foot
  const at = (pts: number[]) => pts.map((v, k) => r3((k % 2 === 0 ? foot.x : foot.y) + v))
  const round = (cx: number, cy: number, rx: number, ry: number, n: number) => {
    const out: number[] = []
    for (let k = 0; k < n; k++) out.push(cx + rx * Math.cos((2 * Math.PI * k) / n), cy + ry * Math.sin((2 * Math.PI * k) / n))
    return out
  }
  // The float: wide at the water, narrow at the top, with a round belly below the water line.
  const belly: number[] = []
  for (let k = 1; k < 6; k++) {
    const t = k / 6
    belly.push((4 - 8 * t) * PX, 2 * t * (1 - t) * 2.5 * PX)
  }
  return {
    id: o.id,
    box: { x: o.x - REACH, y: o.y - REACH, z: 0, w: 2 * REACH, d: 2 * REACH, h: BODY + (8.3 * PX) / ZS },
    shapes: [
      { kind: 'poly', pts: at(round(0, 0, Math.SQRT2, Math.SQRT1_2, 14)), fill: null, stroke: { color: C.paperLight, width: 1.3, unit: 'px', join: 'round' } }, // rule: buoy-ripple
      { kind: 'poly', pts: at([-4 * PX, 0, -2.4 * PX, top, 2.4 * PX, top, 4 * PX, 0, ...belly]), fill: C.tomato, stroke: ink(0.8) }, // rule: buoy-float
      { kind: 'line', pts: at([0, top, 0, top - 5 * PX]), stroke: ink() }, // rule: buoy-mast
      { kind: 'poly', pts: at(round(0, top - 6.5 * PX, 1.8 * PX, 1.8 * PX, 12)), fill: C.cheese, stroke: ink(0.8) }, // rule: buoy-lamp
    ],
    inert: true,
  }
}

/** One buoy for each empty plot, and no other. */
export function buoys(plots: readonly Slot[]): DrawItem[] {
  return plots.map((plot) => buoy({ id: `buoy/${plot.i},${plot.j}`, ...buoySite(plot) })) // rule: buoy-for-each-plot
}
