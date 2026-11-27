// The eco bus (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue", "Roads and bridges",
// "Motion and reduced motion").
//
// Geometry and colours are ported from the A4 mockup generator,
// scratch/lls-briefs/gen-a4.mjs: bus lines 341 to 361, the four buses and
// where they stand lines 709 to 712. Where the generator put several parts
// into one SVG path (two wheels, six windows, two headlights), the parts here
// share one ring (sketch.ts), so the bus keeps its ten shapes.
import type { Stroke } from '../../drawlist'
import { C, shade } from '../../shapes'
import { PITCH } from '../../slots'
import { mover, type Axis, type Mover } from './mover'
import { chain, sketch, THIN, type P3 } from './sketch'

// Shapes in one bus: its row in the piece catalogue.
export const BUS_SHAPES = 10

// The island top, where every road runs: 1.5 world units above the water.
export const ISLAND_TOP = 1.5

// The wobble of a bus's lines, in iso units.
export const BUS_AMP = 0.04

// A bus on a road: `at` is the middle of the bus at the start of its run, on
// the road's centre line. It heads up `axis` for `by` world units.
export type BusRoute = { id: string; axis: Axis; at: [number, number]; by: number }

// The campus buses. Each runs on a trunk or on a side of ring road 1, which
// are drawn however many schools there are, between two crossings.
export const BUS_ROUTES: BusRoute[] = [
  { id: 'bus-1', axis: 'x', at: [-42, 0], by: 12 },
  { id: 'bus-2', axis: 'y', at: [0, 40], by: 12 },
  { id: 'bus-3', axis: 'y', at: [PITCH, -34], by: 12 },
  { id: 'bus-4', axis: 'x', at: [100, 0], by: 12 },
]

const HALF_LENGTH = 3.2
const HALF_WIDTH = 1.05
const SPEED = 1.5 // world units a second
const CLEAR = 8 // a bus keeps this far from a crossing: a roundabout or the plaza
const PANEL = shade(C.seaDeep, 0.5)
const band = (color: string, width: number): Stroke => ({ color, width, unit: 'px', join: 'round', cap: 'round' })

// One bus: a single inert item whose box holds its whole run. It is 2.1 world
// units wide on the centre line of a carriageway 4 wide, so it stays between
// the kerbs, and nothing of it is below the island top.
export function ecoBus(r: BusRoute, opts: { reducedMotion: boolean }): Mover {
  const base: P3 = [r.at[0], r.at[1], ISLAND_TOP] // rule: bus-stands-on-island-top
  const [ha, hw, z0, z1] = [HALF_LENGTH, HALF_WIDTH, 0.4, 2.7]
  // A point of the bus: `a` along its heading, `c` across it, `z` above the road.
  const q = (a: number, c: number, z: number): P3 => (r.axis === 'x' ? [base[0] + a, base[1] + c, base[2] + z] : [base[0] + c, base[1] + a, base[2] + z])
  // A rectangle on the long side the viewer sees, and one on the front.
  const lq = (a0: number, a1: number, za: number, zb: number): P3[] => [q(a0, hw, za), q(a0, hw, zb), q(a1, hw, zb), q(a1, hw, za)]
  const eq = (c0: number, c1: number, za: number, zb: number): P3[] => [q(ha, c0, za), q(ha, c0, zb), q(ha, c1, zb), q(ha, c1, za)]
  const wheel = (a: number): P3[] => Array.from({ length: 12 }, (_, i) => q(a + 0.5 * Math.cos((i * Math.PI) / 6), hw, 0.5 + 0.5 * Math.sin((i * Math.PI) / 6)))
  const [long, front] = r.axis === 'x' ? [C.leaf, C.basil] : [C.basil, C.leaf]

  const s = sketch()
  s.poly(chain([wheel(-1.9), wheel(1.9)]), C.ink, null)
  s.poly(lq(-ha, ha, z0, z1), long)
  s.poly(eq(-hw, hw, z0, z1), front)
  s.poly([q(-ha, -hw, z1), q(ha, -hw, z1), q(ha, hw, z1), q(-ha, hw, z1)], C.paperLight)
  s.poly([q(-2.5, -0.65, z1 + 0.05), q(1.9, -0.65, z1 + 0.05), q(1.9, 0.65, z1 + 0.05), q(-2.5, 0.65, z1 + 0.05)], PANEL, THIN)
  // All the glass in one ring: four side windows joined along their sill, the
  // door glass with its hand rail, then round the corner to the windscreen.
  const glass: P3[][] = []
  for (let i = 0; i < 4; i++) glass.push(lq(-2.85 + i * 1.2, -1.9 + i * 1.2, 1.5, 2.4))
  glass.push([q(2.05, hw, 1.5), q(2.05, hw, 2.4), q(2.85, hw, 2.4), q(2.85, hw, 0.6), q(2.05, hw, 0.6), q(2.05, hw, 1.5)])
  glass.push([q(ha, hw, 1.5)])
  glass.push([q(ha, 0.8, 1.5), q(ha, 0.8, 2.4), q(ha, -0.8, 2.4), q(ha, -0.8, 1.35), q(ha, 0.8, 1.35), q(ha, 0.8, 1.5)])
  s.poly(chain(glass), C.glass, THIN)
  s.line([q(-ha, hw, 1.28), q(1.9, hw, 1.28)], band(C.cheese, 1.6))
  // The leaf mark and its vein.
  const leaf: [number, number][] = [[-0.75, 0], [-0.3, 0.3], [0.3, 0.32], [0.75, 0.08], [0.3, -0.24], [-0.3, -0.22]]
  s.poly(leaf.map(([a, z]) => q(a - 0.6, hw, z + 0.82)), C.paperLight, null)
  s.line([q(-1.35, hw, 0.82), q(0.1, hw, 0.9)], band(C.basil, 0.9))
  s.poly(chain([eq(-0.85, -0.5, 0.65, 0.95), eq(0.5, 0.85, 0.65, 0.95)]), C.cheese, null)

  const drawn = s.item(r.id, BUS_AMP)
  return mover(r.id, drawn.box, drawn.shapes, { axis: r.axis, by: r.by, seconds: r.by / SPEED }, opts)
}

const split = (r: BusRoute): { across: number; from: number; to: number } =>
  r.axis === 'x' ? { across: r.at[1], from: r.at[0] - HALF_LENGTH, to: r.at[0] + r.by + HALF_LENGTH } : { across: r.at[0], from: r.at[1] - HALF_LENGTH, to: r.at[1] + r.by + HALF_LENGTH }

// A trunk (the lattice line through the plaza) or a side of ring road 1.
function onRoadLine(r: BusRoute): boolean {
  const { across, from, to } = split(r)
  if (across === 0) return true
  return Math.abs(across) === PITCH && from > -PITCH && to < PITCH
}

// Roads meet only where lattice lines cross, and a roundabout or the plaza
// stands there. A run between two crossings meets no other road.
function clearOfCrossings(r: BusRoute): boolean {
  const { from, to } = split(r)
  for (let k = Math.floor(from / PITCH); k <= Math.ceil(to / PITCH); k++) if (from <= k * PITCH + CLEAR && to >= k * PITCH - CLEAR) return false
  return true
}

// The campus buses: four, however many schools there are. A route that is not
// on a road line, or that runs through a crossing, gets no bus.
export function ecoBuses(opts: { reducedMotion: boolean; routes?: BusRoute[] }): Mover[] {
  const out: Mover[] = []
  for (const r of opts.routes ?? BUS_ROUTES) {
    if (!onRoadLine(r)) continue // rule: bus-on-road-line
    if (!clearOfCrossings(r)) continue // rule: bus-clear-of-crossings
    out.push(ecoBus(r, opts))
  }
  return out
}
