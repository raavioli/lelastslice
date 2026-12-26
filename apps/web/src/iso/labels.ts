import { bandOf, type Cam } from './camera'
import { trailAt } from './focus'
import { project, screenBounds } from './iso'
import { faceOf, FAR_SCHOOL_PX, LEAST_SCHOOL_PX, FOCUS_HALO, liesAcross, nameBox, nameMasses, NAME_HALO, PLOT_INK, PLOT_PX, plannedInkOf, SETTLED_S, widthOf, type NameBox, type NameMass } from './names'
import type { Label, World } from './world'

/** A label on screen. `planned` marks a planned school's name, and `alt` is its plan code, which it is written as where its title has no clear place; `held` is where a name held by one end starts (or ends) before its own width is added, so `declutter` can stand the code as it stood the title. `px` is its size in pixels, given only where the style sheet's size does not hold: a school name on a small map, or a civic name. `civic` marks the name of the Registrar's Office or a place. */
export type ShownLabel = { id: string; text: string; x: number; y: number; level: string; focus: boolean; px?: number; civic?: boolean; planned?: true; alt?: string; held?: { at: number; side: 1 | -1 } }

// Which labels to show, and where on screen. Each level has its own rule:
// schools at campus zoom, courses while their roof is on, rooms once the roof
// is off, and items only for the room the breadcrumb is in. Course names are near detail: the far zoom band leaves
// them out. A civic name (the Registrar's Office and the places) shows in both bands from the width its building
// has on screen (`minPx`), and `declutter` drops it where it would collide. An empty
// plot's "new school" shows in the near band while its slot is a fair size on screen and the label lies over no road there,
// and in the far band only for the plot that is picked, or whose site holds a planned school (its title, or its code under 600 pixels wide).
// A school name shows in both bands while its island does not fill the view; on a small map it is written at the 12 pixel floor.
// There is no minimum island width any more: at the floor `declutter` is the lower bound, and leaves the name out where it lies across a roof, a road or another name.
export function visibleLabels(w: World, cam: Cam, vw: number, vh: number, open: number[], focus: string): ShownLabel[] {
  const { out, far, across } = candidates(w, cam, vw, vh, open, focus, (ref) => ref === focus)
  return declutter(out, vw, vh, far, across)
}

/**
 * The "new school" label of every plot as it shows when that plot is the picked one, in one pass over the world's roofs
 * (for tests: see plotLabels.testing.ts). The picked label is placed first and a plot name never moves aside, so its place
 * does not depend on any other name: it is decluttered alone, and answers as `visibleLabels` with that plot picked does.
 */
export function pickedPlotLabels(w: World, cam: Cam, vw: number, vh: number, open: number[]): ShownLabel[] {
  const { out, far, across } = candidates(w, cam, vw, vh, open, 'campus', () => true)
  return out.filter((l) => l.level === 'plot').flatMap((l) => declutter([{ ...l, focus: true }], vw, vh, far, across))
}

// A planned school's name shows in the far band whether picked or not: the map names the whole university from the first frame.
const plannedShows = (l: Label): boolean => l.planned === true // rule: planned-name-shows-far

// A planned school's name has no upper width bound: it shows at every zoom where its site is in view, on a phone too, where a site is wider than 1.3 of the view a little way in.
const plannedAtAnyZoom = (l: Label): boolean => l.planned === true // rule: planned-name-shows-at-every-zoom

// The labels the rules show before `declutter`, and the roof test of this view. `plotPicked` says whether a far band plot name shows.
function candidates(w: World, cam: Cam, vw: number, vh: number, open: number[], focus: string, plotPicked: (ref: string) => boolean) {
  const out: ShownLabel[] = []
  const trail = new Set(trailAt(w.targets, cam, vw, vh))
  const far = bandOf(cam.s) === 'far'
  const sizeOf = (id: string) => {
    const t = w.targets.get(id)
    return t ? screenBounds(t.frame) : null
  }
  for (const l of w.labels) {
    const r = sizeOf(l.ref)
    if (!r) continue
    const width = r.w * cam.s
    const o = l.building >= 0 ? (open[l.building] ?? 0) : 0
    let show = false
    const px = labelPx(l.level, far, cam.s, l.civic === true)
    if (l.level === 'school') show = width < 0.7 * vw // rule: school-name-fair-size
    else if (l.level === 'plot') show = (!far || plannedShows(l) || plotPicked(l.ref)) && width > 60 && (width < 1.3 * vw || plannedAtAnyZoom(l)) // rule: plot-name-fair-size
    else if (l.level === 'course' && far && l.civic !== true) show = false // rule: far-band-no-course-name
    else if (l.level === 'course') show = o < 0.3 && width > (l.minPx ?? 50) && (l.civic === true || width < 0.8 * vw)
    else if (l.level === 'room') show = o > 0.5 && width > (l.minPx ?? 90) && width < 1.3 * vw
    else {
      // Only the room the breadcrumb is in, once it is big on screen.
      const room = w.targets.get(l.ref)?.parent ?? ''
      const rr = sizeOf(room)
      show = o > 0.5 && trail.has(room) && rr !== null && rr.w * cam.s > 420
    }
    if (!show) continue
    const p = project(l.at.x, l.at.y, l.at.z)
    // A name that starts or ends at its anchor has its middle half its width to that side, at the size it is written: the width of the string that is drawn, the code on a narrow view.
    const drawn = l.planned === true && l.code !== undefined && vw < NARROW ? l.code : l.text
    const aside = ((l.side ?? 0) * (widthOf(drawn, faceOf(l.level)) * px)) / 2 // rule: side-name-keeps-its-near-end
    const held = (p.x - cam.cx) * cam.s + vw / 2
    const x = held + aside
    // A name that hangs under its anchor has its top edge there.
    const y = (p.y - cam.cy) * cam.s + vh / 2 + (l.drop ? px : 0)
    if (x < -80 || y < -40 || x > vw + 80 || y > vh + 40) continue
    const own = px === labelPx(l.level, far, SETTLED_S, l.civic === true) ? {} : { px } // rule: school-name-carries-its-size
    const text = l.planned === true && l.code !== undefined && vw < NARROW ? l.code : l.text // rule: planned-name-is-code-when-narrow
    const alt = l.planned === true && l.code !== undefined && text !== l.code ? { alt: l.code } : {}
    out.push({ id: l.id, text, x, y, level: l.level, focus: l.ref === focus, ...(l.planned === true ? { planned: true as const } : {}), ...alt, ...(l.side ? { held: { at: held, side: l.side } } : {}), ...(l.civic === true ? { civic: true } : {}), ...own })
  }
  // A point on screen, in iso screen units.
  const toIso = (x: number, y: number): [number, number] => [(x - vw / 2) / cam.s + cam.cx, (y - vh / 2) / cam.s + cam.cy]
  const masses = massesOf(w)
  // Whether a name whose box on screen is `b`, its ink and its halo, lies across a roof or over blocked ground as painted.
  const across = (b: NameBox): boolean => {
    const [x0, y0] = toIso(b.x0, b.y0)
    const [x1, y1] = toIso(b.x1, b.y1)
    return liesAcross(masses, { x0, x1, y0, y1 })
  }
  return { out, far, across }
}

// The roofs and the blocked ground of a world, found once: the world never changes after it is built.
const MASSES = new WeakMap<World, NameMass[]>()
function massesOf(w: World): NameMass[] {
  let m = MASSES.get(w)
  if (!m) m = nameMasses(w.items) // rule: names-off-the-roads-in-every-view
  MASSES.set(w, m)
  return m
}

// Font sizes match iso.css. The width of a name is the width its font gives it (`widthOf` in names.ts).
// A school name is larger than a course name, as the A4 stills have them, and smaller in the far band, where the whole
// archipelago is in view.
const FONT: Record<string, number> = { school: 23, course: 16, room: 17, item: 13, plot: PLOT_PX } // rule: school-name-larger
// A school name in the far band at `s` pixels for each iso unit: its far size, and below `SETTLED_S` smaller in step
// with the map, so against the map it is no larger than where `settleNames` found its place clear of the roofs; but
// never below `LEAST_SCHOOL_PX`, so a phone's small map still names its school, and `declutter` leaves it out where
// that size lies across a roof or another name (LLS-163).
const shrunkSchoolPx = (s: number): number => FAR_SCHOOL_PX * Math.min(1, s / SETTLED_S) // rule: school-name-shrinks-with-the-map
const farSchoolPx = (s: number): number => Math.max(LEAST_SCHOOL_PX, shrunkSchoolPx(s)) // rule: school-name-written-at-the-floor-at-least
// A civic name (the Registrar's Office or a place) in the far band at `s` pixels for each iso unit, the same way: its
// size, and below `SETTLED_S` smaller in step with the map, but never below `LEAST_SCHOOL_PX`, so a phone names its
// places too (LLS-163).
const farCivicPx = (s: number): number => Math.max(LEAST_SCHOOL_PX, FONT.course! * Math.min(1, s / SETTLED_S)) // rule: civic-name-shrinks-with-the-map
// The size a name is written at, in pixels, by its level, the zoom band and, for a school or civic name on a small map, the scale.
export const labelPx = (level: string, far: boolean, s = SETTLED_S, civic = false): number =>
  far && level === 'school' ? farSchoolPx(s) : far && civic && level === 'course' ? farCivicPx(s) : (FONT[level] ?? 14)
/** A view narrower than this writes a planned school's code in place of its title: a 52 pixel site can carry a code and not a title. */
const NARROW = 600
const EDGE_MARGIN = 10 // a school, course or plot name keeps this far from every edge of the viewport
const SIDE_PAD = 3 // the room a name keeps past each end of its line, in pixels
const RANK: Record<string, number> = { school: 0, course: 1, room: 2, item: 3, plot: 4 }
// A planned school's name is placed after the names of the open schools and before every civic, course, room and item name: the map names the whole university first.
const rankOf = (l: ShownLabel): number => (l.planned === true ? 0.5 : RANK[l.level]!) // rule: planned-name-outranks-civic-names

// A school or course name that finds its anchor taken moves aside, but never
// further than a line up or down or half its width sideways: past that it would
// float away from its building and name the wrong one. A spot is free where no
// name placed before it is and where the name would lie across no roof and over
// no blocked ground, as it is painted in this view: its ink, tail and halo
// included, not its em box. If none of these spots is free it is dropped in this
// view, and shows when the camera moves or comes closer. The "new school" of an
// empty plot is held to the same roofs and the same ground, but it never moves
// aside: it is drawn at its own place, or kept whole by the viewport edge, or
// left out. The viewport edge moves any of these names inward, down from the
// top and up from the bottom as in from the sides, and the place it is moved to
// is held to the same roofs, ground and names. A name too wide to be whole
// between the two side margins is left out of that view.
const MOVES: [number, number][] = [
  [0, 0],
  [0, -1],
  [0, 1],
  [-0.5, 0],
  [0.5, 0],
  [-0.5, -1],
  [0.5, -1],
  [-0.5, 1],
  [0.5, 1],
]

// Greedy map labelling: place the focused label, then by level. A school or
// course name that would overlap one already placed moves to the nearest free
// spot; a room or item name there is dropped.
function declutter(list: ShownLabel[], vw: number, vh: number, far: boolean, across: (b: NameBox) => boolean): ShownLabel[] {
  const order = [...list].sort((a, b) => Number(b.focus) - Number(a.focus) || rankOf(a) - rankOf(b))
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = []
  const keep = new Map<ShownLabel, ShownLabel>()
  // Places `l` as the text of `l`, remembered under `orig`; whether a place was found.
  const attempt = (orig: ShownLabel, l: ShownLabel): boolean => {
    const f = l.px ?? labelPx(l.level, far, SETTLED_S, l.civic === true)
    // As wide as its font writes it, Gochi Hand or Patrick Hand by its level, and 3 pixels on each side.
    const ems = widthOf(l.text, faceOf(l.level))
    const w = ems * f + 2 * SIDE_PAD
    const named = l.level === 'school' || l.level === 'course'
    const plot = l.level === 'plot'
    const moves = named ? MOVES : MOVES.slice(0, 1)
    // The first free spot for the name painted with a halo of `halo` pixels: it is taken, and the name kept there.
    const place = (halo: number, focus: boolean): boolean => {
      for (const [mx, my] of moves) {
        // A school, course or plot name stays inside the viewport, never cut off at an edge of it: left, right, top or bottom.
        const edge = l.level === 'school' || l.level === 'course' || l.level === 'plot'
        // At the sides it keeps the room of its line and of the outline it is painted with: 3 pixels, or the cheese outline of a picked name.
        const half = w / 2 - SIDE_PAD + Math.max(SIDE_PAD, halo) // rule: picked-name-outline-inside-the-sides
        // A name wider than the view less its two margins cannot be whole in it: it waits for a wider view.
        if (edge && 2 * (half + EDGE_MARGIN) > vw) continue // rule: name-too-wide-for-the-view-left-out
        const x = edge ? Math.max(half + EDGE_MARGIN, Math.min(vw - half - EDGE_MARGIN, l.x + mx * w)) : l.x + mx * w // rule: name-whole-at-the-left-and-right-edge
        // A course or place name whose middle is further than half its width from its anchor, after this move and the hold of the edge, has left its building: it waits for a view that holds it.
        if (l.level === 'course' && Math.abs(x - l.x) > w / 2 + 0.5) continue // rule: course-name-stays-by-its-building
        // A line up or down, and the halo of both names: so a name moved under a larger one clears its tail.
        const line = f + 4 + NAME_HALO + halo
        const free = l.y + my * line // rule: moved-name-clears-a-tail
        // A school, course or place name takes the room of its ink and halo: a tail reaches under the baseline. So does "new school", with the ink of its own font. A room or item name takes its line.
        const roomAt = (y: number): NameBox => (named || plot ? nameBox(l.text, x, y, f, halo, plot ? (l.planned === true ? plannedInkOf(l.text) : PLOT_INK) : undefined, ems) : { x0: x - w / 2, x1: x + w / 2, y0: y - f - 2, y1: y + 2 }) // rule: name-ink-off-the-roofs-in-every-view
        // The stage hides what passes its top and its bottom as it does its sides: the name moves down or up until its ink and halo are inside.
        const at = roomAt(free)
        const y = edge ? free + Math.max(EDGE_MARGIN - at.y0, Math.min(vh - EDGE_MARGIN - at.y1, 0)) : free // rule: name-whole-at-the-top-and-bottom-edge
        // A course or place name the edge pushes further than a line up or down has left its building too.
        if (l.level === 'course' && Math.abs(y - l.y) > line + 0.5) continue // rule: course-name-stays-by-its-building-up-and-down
        const r = roomAt(y)
        if (placed.some((p) => r.x0 < p.x1 && p.x0 < r.x1 && r.y0 < p.y1 && p.y0 < r.y1)) continue
        // A school, course or place name is never drawn across a roof: not where the viewport edge or another name moved it, and not at its own anchor when the world found it no clear place.
        if (named && across(r)) continue // rule: no-name-drawn-across-a-roof
        // Nor is the "new school" of an empty plot: a road runs through the centre of every slot.
        if (plot && across(r)) continue // rule: plot-name-off-the-roads-in-every-view
        placed.push(r)
        keep.set(orig, { ...l, x, y, focus })
        return true
      }
      return false
    }
    // The name of the picked school or course is painted with a wider outline, in cheese, and takes the room of that
    // outline. Where no spot it may take has that room, it is drawn with the pale halo of any other name instead, and
    // without the cheese: picking a school or course never costs it its name.
    let wide = false
    if (l.focus && named) wide = place(FOCUS_HALO, true) // rule: focused-name-halo-off-the-roads
    // The label of the picked plot has the same cheese outline, and is held to the same rule.
    if (l.focus && plot) wide = place(FOCUS_HALO, true) // rule: picked-plot-name-halo-off-the-roads
    return wide || place(NAME_HALO, l.focus && !named && !plot) // rule: picked-name-plain-where-no-room
  }
  for (const l of order) {
    // A planned name whose title has no clear place is written as its code, which is narrower, before it is dropped.
    if (!attempt(l, l) && l.alt !== undefined) attempt(l, { ...l, text: l.alt, ...(l.held ? { x: l.held.at + (l.held.side * (widthOf(l.alt, faceOf(l.level)) * (l.px ?? labelPx(l.level, far, SETTLED_S, l.civic === true)))) / 2 } : {}) }) // rule: planned-name-falls-back-to-its-code
  }
  return list.flatMap((l) => keep.get(l) ?? [])
}
