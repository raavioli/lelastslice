// The boats: sailboat, rowing boat, fishing boat and ferry
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue", "Scatter and placement rules",
// "Motion and reduced motion").
//
// Geometry and colours are ported from the A4 mockup generator,
// scratch/lls-briefs/gen-a4.mjs: hullFp and wake lines 373 to 374, rowBoat 375
// to 385, sailBoat 386 to 394, ferry 395 to 410, fishingBoat 619 to 625, the
// ten berths 731 to 734. Where the generator put several parts into one SVG
// path, the parts here share one ring or one line (sketch.ts), so each boat
// keeps the count of its catalogue row.
import { ink, type Stroke } from '../../drawlist'
import type { Box3 } from '../../iso'
import { C, shade } from '../../shapes'
import { mover, type Axis, type Mover } from './mover'
import { ball, chain, hoop, sides, sketch, THIN, type P3, type Sketch } from './sketch'

export type BoatKind = 'sailboat' | 'rowing' | 'fishing' | 'ferry'

// Shapes in one boat, wake or ripple included: its row in the piece catalogue.
export const BOAT_SHAPES: Record<BoatKind, number> = { sailboat: 8, rowing: 7, fishing: 7, ferry: 11 }

// Where a boat starts, which way it heads and how far it runs. `at` is the
// middle of its hull at the water line. `colour` paints a fishing boat's hull.
export type Berth = { id: string; kind: BoatKind; axis: Axis; at: [number, number]; by: number; colour?: string }

// True where a world point is open water: off the land, 2 units off every coast,
// and off every pier, breakwater arm and buoy.
export type Water = (x: number, y: number) => boolean

// The wobble of a boat's lines, in iso units.
export const BOAT_AMP = 0.04

// World units a second: slow enough to be calm.
const SPEED: Record<BoatKind, number> = { sailboat: 0.8, rowing: 0.5, fishing: 0.3, ferry: 0.9 }

const PANEL = shade(C.seaDeep, 0.5)
const WOOD = shade(C.dough, 0.42)
const FOAM: Stroke = { color: C.paperLight, width: 1.6, unit: 'px', dash: [6, 4], join: 'round', cap: 'round' }
const RIPPLE: Stroke = { color: C.paperLight, width: 1.4, unit: 'px', dash: [9, 7], join: 'round', cap: 'round' }
const band = (color: string, width = 1.6): Stroke => ({ color, width, unit: 'px', join: 'round', cap: 'round' })

// The campus fleet: 3 fishing boats, 2 rowing boats and 2 ferries, then 3 sailboats. Fixed data (LLS-171 slice 1, spec section 6,
// "Boats and water"; slice 2, "Boats and the mouth"): three are moored in the harbour basin, one rows off Cove Beach, a ferry runs beside
// the ferry pier and one from the mainland, one sailboat leaves the basin by the mouth (up y), one fishing boat comes home through it
// (down y, `by` below 0) and two sailboats stand out at sea. The mouth buoys stand at (6, 146) and (29, 146), which leaves two lanes
// between them, one for each boat; each boat keeps to its right.
// One berth differs from the slice 1 spec's table, which was measured on a Python model with smaller boxes than the engine's: ferry-1 was
// (128, 6). The engine's ferry box starts 12 units west of its berth and lies 0.1 from the ferry pier; boats() would move it to the place
// given here.
export const BERTHS: Berth[] = [
  { id: 'fishing-boat-1', kind: 'fishing', axis: 'y', at: [-18, 104], by: 6, colour: C.basil },
  { id: 'fishing-boat-2', kind: 'fishing', axis: 'y', at: [21, 166], by: -40, colour: C.tomato },
  { id: 'fishing-boat-3', kind: 'fishing', axis: 'x', at: [-20, 124], by: 6, colour: shade(C.cheese, 0.1) },
  { id: 'row-boat-1', kind: 'rowing', axis: 'x', at: [-3, 122], by: 8 },
  { id: 'row-boat-2', kind: 'rowing', axis: 'y', at: [134, 22], by: 8 },
  { id: 'ferry-1', kind: 'ferry', axis: 'x', at: [136, 10], by: 18 },
  { id: 'ferry-2', kind: 'ferry', axis: 'y', at: [150, -70], by: 18 },
  { id: 'sail-boat-1', kind: 'sailboat', axis: 'y', at: [13, 122], by: 44 },
  { id: 'sail-boat-2', kind: 'sailboat', axis: 'x', at: [-120, 120], by: 16 },
  { id: 'sail-boat-3', kind: 'sailboat', axis: 'y', at: [176, 120], by: 16 },
]

// A point of the boat: `a` along its heading from the middle of the hull, `c`
// across it, `z` above the water. A boat that runs down its axis (`by` below 0) is drawn heading that way: `a` is turned about the middle.
type Q = (a: number, c: number, z?: number) => P3
const frame = (b: Berth): Q => {
  const dir = b.by < 0 ? -1 : 1 // rule: boat-heads-the-way-it-runs
  return (a, c, z = 0) => (b.axis === 'x' ? [b.at[0] + dir * a, b.at[1] + c, z] : [b.at[0] + c, b.at[1] + dir * a, z])
}
const plan = (list: P3[]): [number, number][] => list.map(([x, y]) => [x, y])
const lift = (list: P3[], z: number): P3[] => list.map(([x, y]) => [x, y, z])
const hull = (q: Q, l0: number, l1: number, w: number, nose: number): P3[] => [q(-l0, -w), q(-l0, w), q(l1 - nose, w), q(l1, 0), q(l1 - nose, -w)]
// Two foam lines spreading from the stern. The stretch that joins them lies under the hull.
const wake = (q: Q, from: number, len: number, w: number): P3[] => [q(from - len, w * 2.4), q(from, w), q(from, -w), q(from - len, -w * 2.4)]

function sailboat(s: Sketch, q: Q): void {
  const fp = hull(q, 3, 3.8, 1.15, 1.8)
  s.line(wake(q, -3, 5, 1.1), FOAM)
  s.poly(sides(plan(fp), 0, 0.9), C.paperLight)
  s.poly(lift(fp, 0.9), C.dough)
  s.line([q(-3, 1.15, 0.5), q(2, 1.15, 0.5)], band(C.tomato))
  s.line([q(0.3, 0, 0.9), q(0.3, 0, 10)], ink())
  s.poly([q(0, 0, 1.7), q(0, 0, 9.6), q(-3.3, 0, 1.7)], C.paperLight)
  s.poly([q(0.6, 0, 1.5), q(0.6, 0, 8.4), q(3.5, 0, 1.3)], C.cheese)
  s.poly([q(0.3, 0, 10), q(-0.9, 0, 9.7), q(0.3, 0, 9.4)], C.tomato, THIN)
}

function rowing(s: Sketch, q: Q): void {
  const fp = [q(-2.4, 0), q(-1.5, 0.95), q(1.3, 0.95), q(2.7, 0), q(1.3, -0.95), q(-1.5, -0.95)]
  s.poly(hoop(q(0, 0), 2.6), null, RIPPLE)
  s.poly(sides(plan(fp), 0, 0.7), C.tomato)
  s.poly(lift(fp, 0.7), C.dough)
  s.poly([q(-1.8, 0, 0.7), q(-1.2, 0.6, 0.7), q(1.1, 0.6, 0.7), q(2, 0, 0.7), q(1.1, -0.6, 0.7), q(-1.2, -0.6, 0.7)], shade(C.dough, 0.3), THIN)
  // Both oars in one line: blade, rowlock, across the rower's hands, rowlock, blade.
  s.line([q(-0.9, 3.1, 0.1), q(0.2, 0.9, 0.8), q(0.2, -0.9, 0.8), q(-0.9, -3.1, 0.1)], band(WOOD, 1.8))
  // The rower, upright on screen: a jumper and a head.
  const [x, y] = q(-0.2, 0)
  const side = (dx: number, z: number): P3 => [x + dx / 2, y - dx / 2, z]
  s.poly([side(-0.46, 0.7), side(-0.39, 1.86), side(0.39, 1.86), side(0.46, 0.7)], C.basil, THIN)
  s.poly(ball([x, y, 2.3], 0.45), C.doughTint, THIN)
}

function fishing(s: Sketch, q: Q, colour: string): void {
  const fp = hull(q, 2.6, 3.2, 1.05, 1.4)
  const cabin = [q(-2.1, -0.7), q(-0.6, -0.7), q(-0.6, 0.7), q(-2.1, 0.7)]
  s.poly(hoop(q(0, 0), 3), null, RIPPLE)
  s.poly(sides(plan(fp), 0, 0.85), colour)
  s.poly(lift(fp, 0.85), C.dough)
  s.poly(sides(plan(cabin), 0.85, 2.3), C.paperLight, THIN)
  s.poly(lift(cabin, 2.3), C.tomato, THIN)
  // Mast and boom in one line: up the mast, back down a little, out along the boom.
  s.line([q(0.6, 0, 0.85), q(0.6, 0, 4.6), q(0.6, 0, 4.2), q(2.9, 0, 2.2)], ink())
  // Three net lines hanging from the boom; the line climbs the boom between them.
  s.line([q(2.6, 0, 1), q(2.9, 0, 2.2), q(2.3, 0, 2.7), q(2, 0, 1), q(2.3, 0, 2.7), q(1.7, 0, 3.2), q(1.5, 0, 1)], band(C.inkSoft, 0.7))
}

function ferry(s: Sketch, q: Q): void {
  const fp = hull(q, 5, 5.6, 1.8, 2)
  const cabin = [q(-3.9, -1.25), q(2.3, -1.25), q(2.3, 1.25), q(-3.9, 1.25)]
  const roof = [q(-4.2, -1.5), q(2.6, -1.5), q(2.6, 1.5), q(-4.2, 1.5)]
  s.line(wake(q, -5, 7, 1.7), FOAM)
  s.poly(sides(plan(fp), 0, 1.2), C.basil)
  s.poly(lift(fp, 1.2), C.paperLight)
  s.line([q(-5, 1.8, 0.75), q(3.6, 1.8, 0.75)], band(C.cheese))
  s.poly(sides(plan(cabin), 1.2, 3), C.paper)
  // Five side windows and the front one in one ring, joined along their sill and round the corner.
  const panes: P3[][] = []
  for (let i = 0; i < 5; i++) {
    const a = -3.5 + i * 1.15
    panes.push([q(a, 1.25, 1.8), q(a, 1.25, 2.6), q(a + 0.75, 1.25, 2.6), q(a + 0.75, 1.25, 1.8)])
  }
  panes.push([q(2.3, 1.25, 1.8)], [q(2.3, 0.9, 1.8), q(2.3, 0.9, 2.6), q(2.3, -0.9, 2.6), q(2.3, -0.9, 1.8)])
  s.poly(chain(panes), C.glass, THIN)
  s.poly(sides(plan(roof), 3, 3.25), C.tomato)
  s.poly(lift(roof, 3.25), C.paperLight)
  s.poly([q(-3.6, -1, 3.3), q(1.9, -1, 3.3), q(1.9, 1, 3.3), q(-3.6, 1, 3.3)], PANEL, THIN)
  s.line([q(-4.4, 0, 1.2), q(-4.4, 0, 4.4)], ink())
  s.poly([q(-4.4, 0, 4.4), q(-5.5, 0, 4.1), q(-4.4, 0, 3.8)], C.leaf, THIN)
}

// One boat at its berth: a single inert item whose box holds its whole run.
export function boat(b: Berth, opts: { reducedMotion: boolean }): Mover {
  const s = sketch()
  const q = frame(b)
  if (b.kind === 'sailboat') sailboat(s, q)
  else if (b.kind === 'rowing') rowing(s, q)
  else if (b.kind === 'fishing') fishing(s, q, b.colour ?? C.basil)
  else ferry(s, q)
  const drawn = s.item(b.id, BOAT_AMP)
  return mover(b.id, drawn.box, drawn.shapes, { axis: b.axis, by: b.by, seconds: Math.abs(b.by) / SPEED[b.kind] }, opts)
}

// Open water under the whole box and one unit around it, checked every unit.
function afloat(b: Box3, water: Water): boolean {
  const x1 = b.x + b.w + 1
  const y1 = b.y + b.d + 1
  for (let x = b.x - 1; x < x1 + 1; x++) for (let y = b.y - 1; y < y1 + 1; y++) if (!water(Math.min(x, x1), Math.min(y, y1))) return false
  return true
}

// Two runs with two units of water between them.
const GAP = 2
const clear = (a: Box3, b: Box3) => a.x + a.w + GAP <= b.x || b.x + b.w + GAP <= a.x || a.y + a.d + GAP <= b.y || b.y + b.d + GAP <= a.y

// Places to try for a boat, as steps from its berth: the berth, then outward
// one coast tile at a time, nearest first. Always the same order.
const STEP = 4
const REACH = 40
function nearby(): [number, number][] {
  const out: [number, number][] = []
  for (let i = -REACH; i <= REACH; i++) for (let j = -REACH; j <= REACH; j++) out.push([i * STEP, j * STEP])
  return out.sort((p, r) => Math.hypot(p[0], p[1]) - Math.hypot(r[0], r[1]) || p[1] - r[1] || p[0] - r[0])
}

// The campus boats. Each takes the place nearest its berth where its whole run
// is open water and clear of the boats placed before it, so the fleet is the
// same size however many schools there are. A boat with no such place inside
// 160 world units of its berth is left out.
export function boats(opts: { water: Water; reducedMotion: boolean; berths?: Berth[] }): Mover[] {
  const out: Mover[] = []
  const steps = nearby()
  for (const b of opts.berths ?? BERTHS) {
    const home = boat(b, opts).box
    for (const [dx, dy] of steps) {
      const box = { ...home, x: home.x + dx, y: home.y + dy }
      if (!afloat(box, opts.water)) continue // rule: boat-on-water
      if (out.some((o) => !clear(o.box, box))) continue // rule: boat-runs-apart
      out.push(boat({ ...b, at: [b.at[0] + dx, b.at[1] + dy] }, opts))
      break
    }
  }
  return out
}
