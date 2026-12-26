// Where a name goes on the map (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "The A4 look", item 6).
// A course name and a place name stand just above their building, or just
// under it where a roof or a road is in the way. A school name stands beside
// the roundabout of its island, never on it. The "new school" of an empty
// plot hangs under its plot, on the water at its shore. No name lies across a
// roof, or over a road, a roundabout, a bridge or a prerequisite lane. All of
// it is a pure function of what is drawn.
import type { DrawItem } from './drawlist'
import { project, ZS, type Box3, type Vec3 } from './iso'
import { ISLAND_TOP } from './pieces/ground/island'

/** The gap between the highest, or the lowest, point a building paints and its name, in iso units. */
export const NAME_GAP = 0.7

/**
 * One place a name may take: its anchor, and whether the name hangs under the anchor (its top edge there) or stands
 * on it. With `side` the anchor is an end of the name and not its middle: the name starts there and runs to the
 * right (1), or ends there (-1), so that end stays where it is at every size the name is written.
 */
export type NameSpot = { at: Vec3; drop?: boolean; side?: 1 | -1 }

/**
 * The scale, in pixels for each iso unit, below which a school name is written smaller, in step with the map
 * (`labelPx` in labels.ts). So against the map a school name is never larger than it is here, at its far band size.
 */
export const SETTLED_S = 3.5
/** The size of a school name in the far band, in pixels, from `SETTLED_S` up. */
export const FAR_SCHOOL_PX = 18

/**
 * The ink of a name in Gochi Hand, the font a school, course or place name is written in, in ems from its baseline:
 * how far its letters reach `up`, how far `down` where no letter has a tail, and how far where one has a `tail`.
 * Read from the installed font file (names.ink.test.ts holds every glyph to these): the highest letter reaches 0.69,
 * the deepest tail, of a 'y', a hair past 0.33, and the deepest letter with no tail, an 's', 0.11.
 */
export const NAME_INK = { up: 0.7, down: 0.11, tail: 0.34 } // rule: name-ink
/** The halo round the ink of a name, in pixels: half the outline `iso.css` draws round it, the half outside the letters. */
export const NAME_HALO = 1.5 // rule: name-halo
/** The halo round the name of the picked school or course, in pixels: half the wider cheese outline `iso.css` draws round it (`.lbl-focus`). */
export const FOCUS_HALO = 4.5 // rule: focus-halo
// The letters and marks of the font that reach further under the baseline than `NAME_INK.down`.
const TAILS = /[$%(),;@QY[\]_fgjpqyz{|}]/ // rule: name-tail-by-its-letters
// A letter outside printable ASCII, which the font test does not measure.
const UNMEASURED = /[^ -~]/

/** How far the ink of `text` reaches over and under its baseline, in ems. */
export function inkOf(text: string): { up: number; down: number } {
  if (UNMEASURED.test(text)) return { up: 1, down: NAME_INK.tail } // rule: name-ink-unmeasured-letter
  return { up: NAME_INK.up, down: TAILS.test(text) ? NAME_INK.tail : NAME_INK.down }
}

/** The font a name is written in: `display` is Gochi Hand, `body` is Patrick Hand (`--font-display` and `--font-body` in the design tokens). */
export type Face = 'display' | 'body'
/** The font each level of name is written in, as `iso.css` has it: a school, course, place or room name in Gochi Hand, an item name and "new school" in Patrick Hand. */
export const faceOf = (level: string): Face => (level === 'item' || level === 'plot' ? 'body' : 'display') // rule: name-face-by-level

/**
 * The advance width of each printable ASCII character, from the space to the tilde in the order of their codes, in
 * the units of the font, `em` of them to an em. Read from the installed font files, the ones main.tsx loads
 * (names.width.test.ts holds every number to them). They are the advances alone: what the font moves a pair of
 * letters together or apart is not in them.
 */
export const NAME_ADVANCE: Record<Face, { em: number; adv: number[] }> = {
  // prettier-ignore
  display: { em: 2048, adv: [485,520,850,930,920,1319,944,520,580,580,707,995,643,643,643,492,1163,827,1004,1063,969,1077,1038,1065,1122,1026,643,643,670,930,670,1030,2023,1208,1047,1110,1335,1276,1049,1292,1169,492,1085,1128,750,1421,1337,1233,1130,1376,1073,950,788,1182,1139,1741,1085,950,1325,688,602,688,915,1051,868,1137,1081,696,1200,1057,627,1165,1100,444,596,913,451,1454,973,1063,1008,1225,725,754,836,961,903,1587,1077,1008,903,735,512,735,971] }, // rule: name-advance-table
  // prettier-ignore
  body: { em: 1000, adv: [230,247,303,457,507,643,530,164,334,364,404,480,202,404,214,423,448,363,468,448,375,423,399,495,433,367,232,232,396,572,400,368,550,488,507,548,475,442,375,480,468,235,370,523,372,595,532,556,481,655,454,459,468,550,562,616,601,442,507,303,420,296,370,571,220,392,412,388,390,398,359,445,420,224,235,415,266,680,452,403,428,463,385,385,344,400,400,463,448,423,428,339,176,328,529] },
}
// A character outside the table is taken to be as wide as the widest advance of its font, and never less than an em:
// the browser draws it from another font, and the review measured an emoji there at a full em. In the units of the font.
const unmeasured = ({ em, adv }: { em: number; adv: number[] }): number => Math.max(em, ...adv) // rule: name-width-unmeasured-at-least-an-em
const WIDEST: Record<Face, number> = { display: unmeasured(NAME_ADVANCE.display), body: unmeasured(NAME_ADVANCE.body) }

/** How wide `text` is written in the font `face`, in ems: the advance of each of its characters, as the font file has them. */
export function widthOf(text: string, face: Face = 'display'): number {
  const { em, adv } = NAME_ADVANCE[face]
  let units = 0
  for (const ch of text) units += adv[ch.charCodeAt(0) - 32] ?? WIDEST[face] // rule: name-width-unmeasured-letter
  return units / em // rule: name-width-from-its-font
}

export type NameBox = { x0: number; x1: number; y0: number; y1: number }

/**
 * The box of a name as painted: its ink and the halo round it, not its em box. `mid` is the middle of the name and
 * `base` its baseline; `em` is the size it is written at and `halo` the width of its halo, both in the units of the
 * result. `wide` is the width of the name in ems, by default as Gochi Hand writes it (`widthOf`); "new school" and
 * an item name, which are in Patrick Hand, give their own.
 */
export function nameBox(text: string, mid: number, base: number, em: number, halo: number, ink: { up: number; down: number } = inkOf(text), wide = widthOf(text)): NameBox {
  const half = (wide * em) / 2
  return { x0: mid - half - halo, x1: mid + half + halo, y0: base - ink.up * em - halo, y1: base + ink.down * em + halo }
}

/** The least size, in pixels, a school or civic name is written at in the far band; below it the name is not shrunk further, and declutter leaves it out where it collides. */
export const LEAST_SCHOOL_PX = 12

// The height of the line of a name, which is its em, and the width of its halo, in iso units, where each is largest
// against the map. The width of a name is `widthOf` times its line. A course or place name is largest at the first
// scale of the near band, 16 pixels at 5 pixels for each iso unit, and so is its halo. A school name is largest at
// `SETTLED_S`; in the near band it is 23 pixels at 5 or more, which is smaller against the map. Its halo keeps its
// width in pixels while the name shrinks with the map, so it is largest at the smallest scale the name shows at.
const COURSE = { line: 3.2, halo: NAME_HALO / 5 }
const SCHOOL = { line: FAR_SCHOOL_PX / SETTLED_S, halo: NAME_HALO / ((SETTLED_S * LEAST_SCHOOL_PX) / FAR_SCHOOL_PX) } // rule: school-name-box-at-its-largest

/** The size "new school" is written at, in pixels, at every scale (`labelPx` in labels.ts, `.lbl-plot` in iso.css). */
export const PLOT_PX = 13
/**
 * The ink of "new school" in Patrick Hand, the font it is written in, in ems from its baseline. Read from the
 * installed font file (names.ink.test.ts holds each of its letters to these): the 'h' reaches 0.716 over the
 * baseline, and no letter of it more than 0.005 under.
 */
export const PLOT_INK = { up: 0.72, down: 0.01 } // rule: plot-name-ink
/**
 * The ink of a planned school's name or code, written in the same body font as "new school" but with letters of its own, some with a tail: the
 * letters of `inkOf` (which holds every glyph of Gochi Hand, the wider of the two fonts), and over the baseline as far as the 'h' of PLOT_INK.
 */
export const plannedInkOf = (text: string): { up: number; down: number } => ({ up: Math.max(PLOT_INK.up, inkOf(text).up), down: inkOf(text).down }) // rule: planned-name-ink-by-its-letters
/**
 * The scale, in pixels for each iso unit, a plot's "new school" is settled for. It is 13 pixels at every scale, so
 * against the map it is larger the smaller the map is: its place is clear from this scale up. Below it the label is
 * left out of a view where it would lie over a road there (`visibleLabels`).
 */
export const PLOT_SETTLED_S = 2
const PLOT = { line: PLOT_PX / PLOT_SETTLED_S, halo: NAME_HALO / PLOT_SETTLED_S } // rule: plot-name-box-at-its-largest
// "new school" beside a course or place name, which shows only in the near band: there it is at most this large against the map, at 5 pixels for each iso unit.
const PLOT_NEAR = { line: PLOT_PX / 5, halo: NAME_HALO / 5 }
// How much higher a name stands over a roof or a kerb for its tail, in lines: the depth of a tail past a letter with none.
const tailOf = (text: string): number => inkOf(text).down - NAME_INK.down

// The world point at height z whose projection is the screen point (sx, sy), in iso units.
const lift = (sx: number, sy: number, z: number): Vec3 => {
  const m = sy + z * ZS
  return { x: m + sx / 2, y: m - sx / 2, z }
}

/** How far a building's name may move sideways from over the middle of its building, in quarters of its own width: first the near moves, then the far ones. */
export const NAME_MOVES = { near: [-1, 1, -2, 2], far: [-3, 3, -4, 4] }

/**
 * Where a building's name may go, best first. Just above the highest point
 * the building paints, over the middle of its footprint; the same, moved a
 * quarter of its width to the left, then to the right, then half its width.
 * A name with a tail, such as a 'g', has each of those twice: as it is, and
 * then higher by the depth of the tail, for where the tail would hang into
 * the roof.
 * Then just under the lowest point it paints, with the same moves. Only
 * after those the far moves, three quarters of its width and then all of
 * it: above, then under. A far place holds the name by its near end, so the
 * name stays by its building when it is written smaller against the map. A
 * shape with no outline, such as smoke, does not count.
 */
export function buildingNameSpots(items: DrawItem[], box: Box3, text: string): NameSpot[] {
  let top = Infinity
  let foot = -Infinity
  let high = box.z + box.h
  for (const it of items) {
    high = Math.max(high, it.box.z + it.box.h)
    for (const sh of it.shapes) {
      if (sh.kind === 'text' || sh.kind === 'area') continue // the area of a picture paints nothing
      if (sh.kind !== 'image' && sh.stroke === null) continue // an image is painted extent, as an outline is
      for (let k = 0; k < sh.pts.length; k += 2) {
        foot = Math.max(foot, sh.pts[k + 1]!)
        top = Math.min(top, sh.pts[k + 1]!)
      }
    }
  }
  const mid = project(box.x + box.w / 2, box.y + box.d / 2, box.z)
  if (top === Infinity) return [{ at: { x: box.x + box.w / 2, y: box.y + box.d / 2, z: high } }]
  const quarter = (widthOf(text) * COURSE.line) / 4
  // A far move leaves the name's near end a quarter or half its width past the middle: the name is held there.
  const held = (q: number): { dx: number; side?: 1 | -1 } => (Math.abs(q) <= 2 ? { dx: q * quarter } : { dx: (q - 2 * Math.sign(q)) * quarter, side: q > 0 ? 1 : -1 }) // rule: far-name-held-by-its-near-end
  const place = (q: number, y: number, z: number, drop: boolean): NameSpot => {
    const { dx, side } = held(q)
    return { at: lift(mid.x + dx, y, z), ...(drop ? { drop } : {}), ...(side ? { side } : {}) }
  }
  const above = (q: number, raise = 0): NameSpot => place(q, top - NAME_GAP - raise, high, false) // rule: course-name-above-building
  const under = (q: number): NameSpot => place(q, foot + NAME_GAP, box.z, true)
  // The foot of a name with no tail, halo included, is within `NAME_GAP` of its baseline. A name with a tail has each
  // place above twice: as it is, for where the tail hangs clear beside the roof, and then higher by the depth of the tail.
  const raise = tailOf(text) * COURSE.line
  const over = (moves: number[]): NameSpot[] => moves.flatMap((q) => (raise > 0 ? [above(q), above(q, raise)] : [above(q)])) // rule: name-tail-clear-of-its-building
  const near = [0, ...NAME_MOVES.near] // rule: course-name-over-middle
  const spots = [...over(near), ...near.map(under)] // rule: course-name-above-before-under
  spots.push(...over(NAME_MOVES.far), ...NAME_MOVES.far.map(under)) // rule: course-name-far-moves-last
  return spots
}

/** How far the near edge of a school name is from the middle of its roundabout, in iso units: past the kerb. */
export const SCHOOL_NAME_OFF = 5.4

/** How much further from the roundabout each later row of places for a school name is, in iso units, and how many such rows there are on each side. */
export const SCHOOL_NAME_STEP = 4
export const SCHOOL_NAME_STEPS = 5

/**
 * A school name to one side of its roundabout stands between the two roads that leave it on that side. It starts,
 * or ends, `SCHOOL_SIDE_OFF` iso units from the middle of the roundabout, the nearest a line of its height fits
 * between two roads, and then `SCHOOL_NAME_STEP` further, `SCHOOL_SIDE_STEPS` places on each side in all. Its line
 * of ink is centred `SCHOOL_SIDE_RISE` above the middle of the roundabout, since the rail of the road under it stands
 * higher on screen than the road.
 */
export const SCHOOL_SIDE_OFF = 16
export const SCHOOL_SIDE_RISE = 1.4
export const SCHOOL_SIDE_STEPS = 3

/**
 * Where a school's name may go, best first: beside the roundabout at
 * `centre`, on the island top `z`. Under the roundabout on screen, above it,
 * then a quarter and then half the name's width to the right or the left of
 * either. Those ten are clear only where no road leaves the roundabout that
 * way. So next come the places to the right and to the left of the
 * roundabout, between two roads, which fit a name of any length. After
 * those, for an island whose halls stand all round the roundabout, the
 * places under and above again, further out: `SCHOOL_NAME_STEP` further,
 * `SCHOOL_NAME_STEPS` times over. Under the roundabout the name hangs from
 * its anchor, so its top edge stays clear of the roundabout at every zoom;
 * above it, it stands on its anchor; beside it, it starts or ends there.
 */
export function schoolNameSpots(centre: { x: number; y: number }, z: number, text: string): NameSpot[] {
  const mid = project(centre.x, centre.y, z)
  const half = (widthOf(text) * SCHOOL.line) / 2
  // Above the roundabout a name with a tail stands higher by the depth of the tail, so the tail is clear of the kerb.
  const tail = tailOf(text) * SCHOOL.line // rule: school-name-tail-clear-of-the-roundabout
  const spot = (dx: number, drop: boolean, out = 0): NameSpot => ({ at: lift(mid.x + dx, mid.y + (drop ? SCHOOL_NAME_OFF + out : -SCHOOL_NAME_OFF - out - tail), z), ...(drop ? { drop } : {}) }) // rule: school-name-beside-roundabout
  const all = [spot(0, true), spot(0, false)]
  for (const dx of [half / 2, -half / 2, half, -half]) all.push(spot(dx, true), spot(dx, false))
  // Between two roads it is the ink that is centred, from the top of the letters to the end of the tails, not the em box.
  const ink = inkOf(text)
  const centred = ((ink.up - ink.down) / 2) * SCHOOL.line // rule: school-name-ink-centred-between-roads
  const beside = (side: 1 | -1, k: number): NameSpot => ({ at: lift(mid.x + side * (SCHOOL_SIDE_OFF + k * SCHOOL_NAME_STEP), mid.y - SCHOOL_SIDE_RISE + centred, z), side })
  for (let k = 0; k < SCHOOL_SIDE_STEPS; k++) all.push(beside(1, k), beside(-1, k)) // rule: school-name-beside-between-roads
  for (let k = 1; k <= SCHOOL_NAME_STEPS; k++) for (const dx of [0, half / 2, -half / 2]) all.push(spot(dx, true, k * SCHOOL_NAME_STEP), spot(dx, false, k * SCHOOL_NAME_STEP)) // rule: school-name-further-out
  return all
}

/**
 * "new school" hangs `PLOT_NAME_OFF` iso units under the middle of its plot, where the shore of a plot ends, and
 * then `PLOT_NAME_STEP` further, `PLOT_NAME_STEPS` rows in all; the rows above the plot are as far from it. To one
 * side it starts, or ends, `PLOT_SIDE_OFF` from the middle and then `PLOT_SIDE_STEP` further, `PLOT_SIDE_STEPS`
 * places on each side.
 */
export const PLOT_NAME_OFF = 12
export const PLOT_NAME_STEP = 2
export const PLOT_NAME_STEPS = 5
export const PLOT_SIDE_OFF = 16
export const PLOT_SIDE_STEP = 4
export const PLOT_SIDE_STEPS = 3

/**
 * Where the "new school" of an empty plot may go, best first; `centre` is the middle of the plot's rect, and the spots stand at the island top. A road runs
 * through the centre of every slot, so no place is on the plot itself. Under the plot on screen, on the water at
 * its shore, between the two roads that may leave it down the screen: the label hangs from its anchor, so its top
 * edge stays there at every zoom. Then further under, row by row. Then above the plot, as far from it, standing on
 * its anchor. Last to the right and to the left of the plot, between two roads, as a school name stands beside its
 * roundabout.
 */
export function plotNameSpots(centre: { x: number; y: number }): NameSpot[] {
  const mid = project(centre.x, centre.y, 0)
  const rows = Array.from({ length: PLOT_NAME_STEPS }, (_, k) => PLOT_NAME_OFF + k * PLOT_NAME_STEP)
  const under = rows.map((off): NameSpot => ({ at: lift(mid.x, mid.y + off, ISLAND_TOP), drop: true })) // rule: plot-name-under-its-plot
  const above = rows.map((off): NameSpot => ({ at: lift(mid.x, mid.y - off, ISLAND_TOP) }))
  const centred = ((PLOT_INK.up - PLOT_INK.down) / 2) * PLOT.line
  const beside = (side: 1 | -1, k: number): NameSpot => ({ at: lift(mid.x + side * (PLOT_SIDE_OFF + k * PLOT_SIDE_STEP), mid.y - SCHOOL_SIDE_RISE + centred, ISLAND_TOP), side })
  const sides = Array.from({ length: PLOT_SIDE_STEPS }, (_, k) => [beside(1, k), beside(-1, k)]).flat()
  return [...under, ...above, ...sides] // rule: plot-name-under-before-above
}

function inside(pts: number[], x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [pts[i]!, pts[i + 1]!, pts[j]!, pts[j + 1]!]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

// What a name must not lie across: a roof, a hall's front wall, a dome, a clock tower, the plaza's fountain. Smoke, which has no outline, does not count.
const isMass = (id: string) => id === 'fountain' || /\/(roof|wall-f[xy]|dome|clock)$/.test(id)
// The ground a name must not lie over: the road ground with its roundabouts, each item of a bridge span, a yellow prerequisite lane.
const isGround = (id: string) => id === 'roads/ground' || id.startsWith('road:') || /\/span\/\d+\/(below|far|near)$/.test(id)

/** A name keeps this far from the edge of a road, a roundabout or a bridge, in iso units: the ink of a kerb is not road, but a name on it reads as on the road. */
export const GROUND_EDGE = 0.3
// Half the width a rail is taken to have, in iso units. A rail is 1.6 pixels wide at every scale, so 0.4 covers it from 2 pixels for each iso unit up, below which no name of these shows.
const RAIL_HALF = 0.4

/**
 * What a name must not lie across, as painted: an outline in iso screen units, with the box that holds it. A roof has
 * no `edge`, and a name lies across it where a point of the name's grid is inside it. A stretch of blocked ground has
 * one: a name lies over it where the name's box comes within `edge` of its outline or is inside it. `open` is a line,
 * such as a lane or a rail, which has no inside.
 */
export type NameMass = { pts: number[]; x0: number; x1: number; y0: number; y1: number; edge?: number; open?: boolean }

function massOf(pts: number[], ground?: { edge: number; open?: boolean }): NameMass {
  const m: NameMass = { pts, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, ...ground }
  for (let k = 0; k < pts.length; k += 2) {
    m.x0 = Math.min(m.x0, pts[k]!)
    m.x1 = Math.max(m.x1, pts[k]!)
    m.y0 = Math.min(m.y0, pts[k + 1]!)
    m.y1 = Math.max(m.y1, pts[k + 1]!)
  }
  const e = ground?.edge ?? 0
  return { ...m, x0: m.x0 - e, x1: m.x1 + e, y0: m.y0 - e, y1: m.y1 + e }
}

// The closed rings of an outline. A whole road layer is one outline that walks each stretch of road round to its
// first corner and then steps on to the next (`unionPoly` in pieces/roads/span.ts): each walk is a ring, and the
// steps between them, which paint nothing, are none. An outline that never comes back to a corner is one ring.
function ringsOf(pts: number[]): number[][] {
  const rings: number[][] = []
  let from = 0
  for (let k = 2; k < pts.length; k += 2) {
    if (k === from) continue // rule: names-off-every-stretch
    if (pts[k] !== pts[from] || pts[k + 1] !== pts[from + 1]) continue
    if (k - from >= 6) rings.push(pts.slice(from, k))
    from = k + 2
  }
  return rings.length > 0 ? rings : [pts]
}

// The blocked ground one item paints: each filled outline, ring by ring, and each line at its own width.
function groundOf(it: DrawItem): NameMass[] {
  const out: NameMass[] = []
  for (const sh of it.shapes) {
    if (sh.kind === 'poly' && sh.fill !== null) for (const ring of ringsOf(sh.pts)) out.push(massOf(ring, { edge: GROUND_EDGE }))
    if (sh.kind === 'line' && sh.stroke !== null) out.push(massOf(sh.pts, { edge: sh.stroke.unit === 'iso' ? sh.stroke.width / 2 : RAIL_HALF, open: true }))
  }
  return out
}

/** Every roof, hall wall, dome, clock tower and fountain among `items`, and every road, roundabout, bridge and prerequisite lane, for `liesAcross`. */
export function nameMasses(items: DrawItem[]): NameMass[] {
  const out: NameMass[] = []
  for (const it of items) {
    if (isGround(it.id)) out.push(...groundOf(it)) // rule: names-off-the-roads
    if (it.id.endsWith('/picture')) {
      // A picture is a mass by its area, the hexagon of its box, never by the image rectangle, whose corners are empty.
      for (const sh of it.shapes) if (sh.kind === 'area') out.push(massOf(sh.pts)) // rule: names-off-the-picture
      continue
    }
    if (!isMass(it.id)) continue
    for (const sh of it.shapes) {
      if (sh.kind !== 'poly' || sh.fill === null || sh.stroke === null) continue
      out.push(massOf(sh.pts))
    }
  }
  return out
}

// Whether the segment from (ax, ay) to (bx, by) reaches into the box `b` grown by `e` on every side.
function segmentInBox(ax: number, ay: number, bx: number, by: number, b: NameBox, e: number): boolean {
  let [t0, t1] = [0, 1]
  for (const [d, lo, hi] of [
    [bx - ax, b.x0 - e - ax, b.x1 + e - ax],
    [by - ay, b.y0 - e - ay, b.y1 + e - ay],
  ] as const) {
    if (d === 0) {
      if (lo > 0 || hi < 0) return false
      continue
    }
    t0 = Math.max(t0, Math.min(lo / d, hi / d))
    t1 = Math.min(t1, Math.max(lo / d, hi / d))
    if (t0 > t1) return false
  }
  return true
}

// Whether a name's box lies over one stretch of blocked ground: an edge of its outline comes within its `edge` of the box, or the box is inside it.
function liesOver(m: NameMass, b: NameBox): boolean {
  const n = m.pts.length / 2
  for (let k = 0; k < (m.open ? n - 1 : n); k++) {
    const j = (k + 1) % n
    if (segmentInBox(m.pts[2 * k]!, m.pts[2 * k + 1]!, m.pts[2 * j]!, m.pts[2 * j + 1]!, b, m.edge ?? 0)) return true
  }
  return !m.open && inside(m.pts, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2)
}

/**
 * Whether a name whose box is `b`, in iso screen units, lies across one of `masses`. Across a roof: any of a 9 by 4
 * grid of points over the box is inside it. Over a road, a roundabout, a bridge or a prerequisite lane: the box
 * touches it anywhere, since a lane is narrower than the grid is fine.
 */
export function liesAcross(masses: NameMass[], b: NameBox): boolean {
  const near = masses.filter((m) => b.x0 <= m.x1 && m.x0 <= b.x1 && b.y0 <= m.y1 && m.y0 <= b.y1)
  if (near.length === 0) return false
  if (near.some((m) => m.edge !== undefined && liesOver(m, b))) return true
  const roofs = near.filter((m) => m.edge === undefined)
  for (let i = 0; i <= 8; i++) {
    for (let j = 0; j <= 3; j++) {
      const [x, y] = [b.x0 + ((b.x1 - b.x0) * i) / 8, b.y0 + ((b.y1 - b.y0) * j) / 3]
      if (roofs.some((m) => inside(m.pts, x, y))) return true
    }
  }
  return false
}

type Named = { level: string; text: string; code?: string; at: Vec3; drop?: boolean; side?: 1 | -1; spots?: NameSpot[] }

/**
 * Gives each name that has several places the first of them where it lies
 * across no roof and no hall wall, of its own building or of another, and
 * over no name settled before it. A name with no free place keeps its first:
 * `visibleLabels` then leaves it out at every scale where it would lie across
 * a roof there. The box of a name is its ink as painted, tail and halo
 * included (`nameBox`), sized as it is largest against the map, so a free
 * place holds at every scale the name shows at. The "new school" of every
 * empty plot is settled after all the other names, whatever its place in
 * `labels`: a school, course or place name never gives way to it.
 */
export function settleNames<L extends Named>(labels: L[], items: DrawItem[]): L[] {
  const mass = nameMasses(items)
  type Box = { x0: number; x1: number; y0: number; y1: number }
  const taken: { box: Box; near: boolean }[] = []
  const boxOf = (l: L, s: NameSpot, near = false): Box => {
    const plot = l.level === 'plot'
    const size = l.level === 'school' ? SCHOOL : !plot ? COURSE : near ? PLOT_NEAR : PLOT
    const wide = widthOf(l.text, faceOf(l.level))
    const half = (wide * size.line) / 2
    const a = project(s.at.x, s.at.y, s.at.z)
    const mid = a.x + (s.side ?? 0) * half // rule: side-name-starts-at-its-anchor
    // A name that hangs under its anchor has the top of its line there, and its baseline a line lower.
    const b = nameBox(l.text, mid, s.drop ? a.y + size.line : a.y, size.line, size.halo, plot ? (l.code !== undefined ? plannedInkOf(l.text) : PLOT_INK) : inkOf(l.text), wide) // rule: name-box-is-its-ink
    // "new school" keeps its size in pixels, so the nearer the camera the nearer its ink is to the anchor it hangs from: its box starts there.
    if (plot && s.drop) b.y0 = Math.min(b.y0, a.y) // rule: plot-name-hangs-clear-at-every-size
    return b
  }
  const free = (l: L, s: NameSpot): boolean => {
    const b = boxOf(l, s)
    // A course name is in view only in the near band, so "new school" meets it at the size it has there.
    const small = l.level === 'plot' ? boxOf(l, s, true) : b // rule: plot-name-meets-a-near-name-at-its-near-size
    const meets = (t: { box: Box; near: boolean }): boolean => {
      const [a, o] = [t.near ? small : b, t.box]
      return a.x0 < o.x1 && o.x0 < a.x1 && a.y0 < o.y1 && o.y0 < a.y1
    }
    if (taken.some(meets)) return false // rule: names-settle-apart
    return !liesAcross(mass, b) // rule: names-off-the-roofs
  }
  const settle = (l: L): L => {
    if (!l.spots) return l
    const { spots, drop: _was, side: _side, ...rest } = l
    // A planned school's name with no free place as its title takes the first place free for its plan code, which `visibleLabels` writes there instead.
    const own = spots.find((q) => free(l, q))
    const coded = own !== undefined || l.code === undefined ? undefined : spots.find((q) => free({ ...l, text: l.code! }, q)) // rule: planned-name-settles-on-its-code
    const s = own ?? coded ?? spots[0]!
    // The room kept is the room of the name as it will be written: the code only where no place was free for the title.
    taken.push({ box: boxOf(coded === s ? { ...l, text: l.code! } : l, s), near: l.level === 'course' }) // rule: planned-code-reserved-only-when-written
    return { ...rest, at: s.at, ...(s.drop ? { drop: true } : {}), ...(s.side ? { side: s.side } : {}) } as L
  }
  const last = (l: L): boolean => l.level === 'plot' // rule: plot-names-settle-last
  const first = labels.map((l) => (last(l) ? l : settle(l)))
  return first.map((l) => (last(l) ? settle(l) : l))
}
