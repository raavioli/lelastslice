// No name is drawn across a roof, wherever the camera is and however the campus grows
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Zoom bands and labels"). The cameras of
// view.test.ts never put an island at the viewport edge, and its fixture never has a name with no clear place:
// these tests do both.
import { describe, expect, it } from 'vitest'
import type { Catalogue, Course, School } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import { bandOf, frameCam, type Cam } from './camera'
import { openness } from './fade'
import { targetCam } from './overlay'
import { hitTest } from './hit'
import { pickAt } from './pick'
import { project, screenBounds } from './iso'
import { labelPx, visibleLabels, type ShownLabel } from './labels'
import { labelsWithPlots } from './plotLabels.testing'
import { buildCampusLayout } from './layout'
import { LAND_SLOTS } from './slots'
import { ink } from './drawlist'
import { unionPoly } from './pieces/roads/span'
import type { NameSpot } from './names'
import { plotNameSpots, PLOT_INK, PLOT_NAME_OFF, PLOT_NAME_STEP, PLOT_NAME_STEPS, PLOT_PX, PLOT_SETTLED_S, PLOT_SIDE_OFF, PLOT_SIDE_STEP, PLOT_SIDE_STEPS } from './names'
import { ISLAND_TOP } from './pieces/ground/island'
import { buildingNameSpots, faceOf, widthOf, GROUND_EDGE, inkOf, liesAcross, nameBox, nameMasses, NAME_GAP, NAME_HALO, NAME_INK, NAME_MOVES, schoolNameSpots, settleNames, SCHOOL_NAME_OFF, SCHOOL_NAME_STEP, SCHOOL_NAME_STEPS, SCHOOL_SIDE_OFF, SCHOOL_SIDE_RISE, SCHOOL_SIDE_STEPS } from './names'
import { buildWorld, type Target, type World } from './world'
import { campusTestBudget } from '../test-campus-budget'
import iso from './iso.css?raw'

campusTestBudget()

const build = (cat: Catalogue): World => buildWorld(cat, buildCampusLayout(cat), {}, new Set())
// Every roof and every hall wall, as painted. Smoke, which has no outline, is not a roof.
const roofsOf = (w: World) => w.items.filter((i) => i.id.endsWith('/roof') || /\/wall-f[xy]$/.test(i.id)).map((i) => ({ ...i, shapes: i.shapes.filter((sh) => sh.kind === 'poly' && sh.stroke !== null) }))
// Where a label's anchor is on screen, before any move: the same sum as `visibleLabels`.
const anchorOf = (w: World, l: ShownLabel, cam: Cam, vw: number, vh: number, far: boolean) => {
  const lab = w.labels.find((q) => q.id === l.id)!
  const p = project(lab.at.x, lab.at.y, lab.at.z)
  const f = l.px ?? labelPx(l.level, far)
  // A name held by one end has its middle half its width from its anchor.
  return { x: (p.x - cam.cx) * cam.s + vw / 2 + ((lab.side ?? 0) * widthOf(l.text, faceOf(l.level)) * f) / 2, y: (p.y - cam.cy) * cam.s + vh / 2 + (lab.drop ? f : 0) }
}
// The ground a name must not lie over, as painted: the road ground with its roundabouts, every bridge span and every prerequisite lane.
// Each item carries the box that holds all it paints, in iso screen units, so a name far from it need not ask it.
const groundOf = (w: World) =>
  w.items
    .filter((i) => i.id === 'roads/ground' || i.id.startsWith('road:') || /\/span\/\d+\/(below|far|near)$/.test(i.id))
    .map((i) => {
      const [xs, ys] = [0, 1].map((k) => i.shapes.flatMap((sh) => (sh.kind === 'text' ? [] : sh.pts.filter((_, n) => n % 2 === k)))) as [number[], number[]]
      return { ...i, hit: i.id, held: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } }
    })
// The school and course names in view, each with whether a 9 by 4 grid of points over it touches a roof, and whether it was moved off its anchor.
// With `ground`, every name is also asked whether a point of a 17 by 5 grid over it is on a road, a roundabout, a bridge or a lane: one that
// was moved, and one that kept its place. The box of a name is its ink as painted, tail and halo included (`nameBox`).
const ASKED = new WeakMap<object, Map<string, boolean>>()
function namesAt(w: World, roofs: ReturnType<typeof roofsOf>, cam: Cam, vw: number, vh: number, ground?: ReturnType<typeof groundOf>) {
  const far = bandOf(cam.s) === 'far'
  const shown = visibleLabels(w, cam, vw, vh, w.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').filter((x) => x.level === 'school' || x.level === 'course')
  return shown.map((l) => {
    const f = l.px ?? labelPx(l.level, far)
    const b = nameBox(l.text, l.x, l.y, f, NAME_HALO)
    let across = false
    for (let i = 0; i <= 8 && !across; i++) {
      for (let j = 0; j <= 3 && !across; j++) {
        const [x, y] = [b.x0 + ((b.x1 - b.x0) * i) / 8, b.y0 + ((b.y1 - b.y0) * j) / 3]
        across = hitTest(roofs, (x - vw / 2) / cam.s + cam.cx, (y - vh / 2) / cam.s + cam.cy) !== null
      }
    }
    const a = anchorOf(w, l, cam, vw, vh, far)
    const moved = Math.abs(a.x - l.x) > 0.01 || Math.abs(a.y - l.y) > 0.01
    let over = false
    // A name that kept its place lies on the same ground from every camera at one scale: it is asked once for each size it is written at.
    const key = `${l.id} ${cam.s} ${f}`
    const known = moved ? undefined : ASKED.get(ground ?? [])?.get(key)
    if (known !== undefined) over = known
    else if (ground) {
      // Only the ground within 2 iso units of the name, which is more than half the width of any lane or rail.
      const [ix, iy] = [(x: number) => (x - vw / 2) / cam.s + cam.cx, (y: number) => (y - vh / 2) / cam.s + cam.cy]
      const by = ground.filter((g) => ix(b.x0) - 2 < g.held.x1 && g.held.x0 < ix(b.x1) + 2 && iy(b.y0) - 2 < g.held.y1 && g.held.y0 < iy(b.y1) + 2)
      for (let i = 0; i <= 16 && !over && by.length > 0; i++) for (let j = 0; j <= 4 && !over; j++) over = pickAt(by, cam, vw, vh, b.x0 + ((b.x1 - b.x0) * i) / 16, b.y0 + ((b.y1 - b.y0) * j) / 4, []) !== null
      if (!moved) ASKED.set(ground, (ASKED.get(ground) ?? new Map<string, boolean>()).set(key, over))
    }
    return { text: l.text, level: l.level, across, over, moved, dx: l.x - a.x }
  })
}

// LLS-171 slice 1, W8: the first frame of the peninsula carries no name over a roof, on a phone and on a desktop. A guard, as W4 is: it passes
// at once, and its control is a label moved onto the middle of a hall roof, which must be reported as lying across.
describe('the first frame of the campus', () => {
  const world = build(campusCatalogue)
  const masses = nameMasses(world.items)
  // A shown label's box on screen, in iso screen units, as `visibleLabels` asks it: the ink of the name and its halo.
  const isoBox = (l: ShownLabel, cam: Cam, vw: number, vh: number, far: boolean) => {
    const f = l.px ?? labelPx(l.level, far)
    const b = l.level === 'plot' ? nameBox(l.text, l.x, l.y, f, NAME_HALO, PLOT_INK, widthOf(l.text, 'body')) : nameBox(l.text, l.x, l.y, f, NAME_HALO)
    const [x0, y0, x1, y1] = [(b.x0 - vw / 2) / cam.s + cam.cx, (b.y0 - vh / 2) / cam.s + cam.cy, (b.x1 - vw / 2) / cam.s + cam.cx, (b.y1 - vh / 2) / cam.s + cam.cy]
    return { x0, x1, y0, y1 }
  }

  for (const [vw, vh] of [[390, 844], [1280, 800]] as const) {
    it(`no name lies across a roof at the first frame, at ${vw} by ${vh}`, () => {
      const cam = targetCam(world.targets.get('campus')!, vw, vh)
      const far = bandOf(cam.s) === 'far'
      const shown = visibleLabels(world, cam, vw, vh, world.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus')
      expect(shown.length).toBeGreaterThan(0)
      expect(shown.map((l) => l.text)).toContain('Mathematics')
      const across = shown.filter((l) => liesAcross(masses, isoBox(l, cam, vw, vh, far))).map((l) => l.text)
      expect(across).toEqual([])
    })
  }

  it('reports a name laid on the middle of a hall roof as lying across it (the control)', () => {
    const roof = world.items.find((i) => i.id === 'maths/algebra/roof')!
    const pts = roof.shapes.flatMap((sh) => (sh.kind === 'poly' ? [sh.pts] : []))[0]!
    const xs = pts.filter((_, k) => k % 2 === 0)
    const ys = pts.filter((_, k) => k % 2 === 1)
    const [mx, my] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
    for (const [vw, vh] of [[390, 844], [1280, 800]] as const) {
      const cam = targetCam(world.targets.get('campus')!, vw, vh)
      const far = bandOf(cam.s) === 'far'
      const shown = visibleLabels(world, cam, vw, vh, world.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus')
      // The first shown label, moved to the screen point of the roof middle, goes through the same box mapping as the loop above.
      const moved = { ...shown[0]!, x: (mx - cam.cx) * cam.s + vw / 2, y: (my - cam.cy) * cam.s + vh / 2 }
      expect(liesAcross(masses, isoBox(moved, cam, vw, vh, far)), `${vw} by ${vh}`).toBe(true)
    }
    expect(liesAcross(masses, { x0: mx + 900, x1: mx + 908, y0: my - 1.6, y1: my + 1.6 })).toBe(false)
  })
})

describe('no name is drawn across a roof with an island at the viewport edge', () => {
  const world = build(campusCatalogue)
  const roofs = roofsOf(world)
  const ground = groundOf(world)
  // The full frame, the empty plots included: the farthest the learner can zoom out, wider than the first frame (the built campus).
  const r = screenBounds(buildCampusLayout(campusCatalogue).frame)

  it('the case of the review: 1280 by 800, 3 pixels for each iso unit, the camera at (131.4, -81.9)', () => {
    const got = namesAt(world, roofs, { cx: 131.4, cy: -81.9, s: 3 }, 1280, 800)
    expect(got.filter((n) => n.across).map((n) => n.text)).toEqual([]) // rule: no-name-drawn-across-a-roof
  })

  for (const [vw, vh] of [[1280, 800], [1024, 768], [820, 1180]] as const) {
    it(`a 21 by 21 grid of cameras over the campus, five scales from 2.4 to 8.2 (${vw} by ${vh})`, () => {
      const across: string[] = []
      const over: string[] = []
      let [seen, movedByEdge, schoolAtEdge] = [0, 0, 0]
      for (const s of [2.4, 3, 3.6, 5.6, 8.2]) {
        for (let i = 0; i <= 20; i++) {
          for (let j = 0; j <= 20; j++) {
            const cam = { cx: r.x + (r.w * i) / 20, cy: r.y + (r.h * j) / 20, s }
            for (const n of namesAt(world, roofs, cam, vw, vh, ground)) {
              seen++
              if (n.moved) movedByEdge++
              if (n.moved && n.level === 'school') schoolAtEdge++
              if (n.across) across.push(`${n.text} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)}), moved ${n.dx.toFixed(0)} px`)
              if (n.over) over.push(`${n.text} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)}), moved ${n.dx.toFixed(0)} px`)
            }
          }
        }
      }
      // The grid reaches the case: names in view, some of them moved off their anchor, school names among those.
      expect(seen).toBeGreaterThan(3000)
      expect(movedByEdge).toBeGreaterThan(50)
      expect(schoolAtEdge).toBeGreaterThan(10)
      expect([across.length, ...across.slice(0, 5)]).toEqual([0])
      // Nor is a name drawn over a road, a roundabout, a bridge or a prerequisite lane: not one the viewport edge or another name moved, and not one that kept its place.
      expect([over.length, ...over.slice(0, 5)]).toEqual([0]) // rule: names-off-the-roads-in-every-view
      // 3 seconds alone, 15 to 22 seconds in the full run beside 135 other files on 10 cores, past the 15 second budget of campusTestBudget:
      // a time budget for the busy machine, not a looser check.
    }, 90_000)
  }
})

// The name of the school or course the learner picked is painted with a wider outline, in cheese (`.iso .lbl-focus`).
// Its box is taken here from the style sheet, as painted, and not from the number `declutter` uses.
describe('the name of the picked school or course keeps its cheese outline off the roofs and the roads', () => {
  const world = build(campusCatalogue)
  const roofs = roofsOf(world)
  const ground = groundOf(world)
  const painted = Number(/\.iso \.lbl-focus \{[^}]*stroke-width: (\d+)px/.exec(iso)?.[1]) / 2
  const named = world.labels.filter((l) => l.level === 'school' || l.level === 'course')
  // The picked name in a view, if it shows: whether a 9 by 4 grid of points over its box touches a roof, and a 17 by 5 grid a road, a roundabout, a bridge or a lane.
  function pickedAt(ref: string, cam: Cam, vw: number, vh: number) {
    const far = bandOf(cam.s) === 'far'
    const open = world.buildings.map((b) => openness(b.box, cam, vw, vh))
    const l = visibleLabels(world, cam, vw, vh, open, ref).find((x) => x.id === `${ref}/label`)
    const plain = visibleLabels(world, cam, vw, vh, open, 'campus').find((x) => x.id === `${ref}/label`)
    if (!l) return { shown: false, cheese: false, across: false, over: false, moved: false, lost: plain !== undefined }
    // With its cheese outline the name is boxed as that is painted; where it has none, with the halo of any other name.
    const b = nameBox(l.text, l.x, l.y, l.px ?? labelPx(l.level, far), l.focus ? painted : NAME_HALO)
    const [ix, iy] = [(x: number) => (x - vw / 2) / cam.s + cam.cx, (y: number) => (y - vh / 2) / cam.s + cam.cy]
    let [across, over] = [false, false]
    for (let i = 0; i <= 8 && !across; i++) for (let j = 0; j <= 3 && !across; j++) across = hitTest(roofs, ix(b.x0 + ((b.x1 - b.x0) * i) / 8), iy(b.y0 + ((b.y1 - b.y0) * j) / 3)) !== null
    const by = ground.filter((g) => ix(b.x0) - 2 < g.held.x1 && g.held.x0 < ix(b.x1) + 2 && iy(b.y0) - 2 < g.held.y1 && g.held.y0 < iy(b.y1) + 2)
    for (let i = 0; i <= 16 && !over && by.length > 0; i++) for (let j = 0; j <= 4 && !over; j++) over = pickAt(by, cam, vw, vh, b.x0 + ((b.x1 - b.x0) * i) / 16, b.y0 + ((b.y1 - b.y0) * j) / 4, []) !== null
    return { shown: true, cheese: l.focus, across, over, moved: plain !== undefined && (Math.abs(plain.x - l.x) > 0.01 || Math.abs(plain.y - l.y) > 0.01), lost: false }
  }

  it('reads the outline of a picked name from the style sheet: 4.5 pixels past its ink, three times the halo of any other name', () => {
    expect([painted, painted / NAME_HALO]).toEqual([4.5, 3])
    expect(named.length).toBeGreaterThan(10)
  })

  for (const [vw, vh] of [[1280, 800], [820, 1180]] as const) {
    it(`every school and course picked in turn, a 5 by 5 grid of cameras round its name, five scales from 2.4 to 8.2 (${vw} by ${vh})`, () => {
      const across: string[] = []
      const over: string[] = []
      const lost: string[] = []
      let [seen, cheese, moved, plain] = [0, 0, 0, 0]
      for (const lab of named) {
        const p = project(lab.at.x, lab.at.y, lab.at.z)
        for (const s of [2.4, 3, 3.6, 5.6, 8.2]) {
          for (let i = -2; i <= 2; i++) {
            for (let j = -2; j <= 2; j++) {
              const cam = { cx: p.x + (i * 0.2 * vw) / s, cy: p.y + (j * 0.2 * vh) / s, s }
              const n = pickedAt(lab.ref, cam, vw, vh)
              if (n.shown) seen++
              if (n.cheese) cheese++
              if (n.cheese && n.moved) moved++
              if (n.shown && !n.cheese) plain++
              if (n.lost) lost.push(`${lab.text} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)})`)
              if (n.across) across.push(`${lab.text} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)})`)
              if (n.over) over.push(`${lab.text} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)})`)
            }
          }
        }
      }
      expect(seen).toBeGreaterThan(300)
      expect([across.length, ...across.slice(0, 5)]).toEqual([0])
      expect([over.length, ...over.slice(0, 5)]).toEqual([0]) // rule: focused-name-halo-off-the-roads
      // The grid reaches both cases: names the wider outline moved, and names that had no room for it at any place they may take.
      expect(cheese).toBeGreaterThan(300)
      expect(moved).toBeGreaterThan(50)
      // Picking a school or course never costs it its name: where the wider outline has no room, the name keeps its pale halo.
      expect([lost.length, ...lost.slice(0, 5)]).toEqual([0]) // rule: picked-name-plain-where-no-room
      // The six road network of the peninsula leaves room for every wider outline on the demo campus, so no name here goes plain.
      expect(plain).toBe(0)
      // The reach of the rule rests on a full campus: five schools of four courses, the most the land seats. There some names have no room
      // for the cheese outline and keep the pale halo (fullPlain), and none is lost (fullLost).
      const titles = ['Alpha', 'Bravo', 'Charlie Studies', 'Delta', 'Echo Engineering']
      const seasons = campusCatalogue.schools[1]!.courses[0]!.seasons
      const full = build({
        schools: LAND_SLOTS.map((slot, k) => ({ slug: `s${k}`, title: titles[k]!, slot, courses: Array.from({ length: 4 }, (_, n) => ({ slug: `c${k}-${n}`, title: `${titles[k]} Course ${n + 1}`, seasons })) })),
      })
      let [fullPlain, fullLost] = [0, 0]
      for (const lab of full.labels.filter((l) => l.level === 'school' || l.level === 'course')) {
        const p = project(lab.at.x, lab.at.y, lab.at.z)
        for (const s of [2.4, 3, 3.6, 5.6, 8.2]) {
          for (let i = -2; i <= 2; i++) {
            for (let j = -2; j <= 2; j++) {
              const cam = { cx: p.x + (i * 0.2 * vw) / s, cy: p.y + (j * 0.2 * vh) / s, s }
              const open = full.buildings.map((b) => openness(b.box, cam, vw, vh))
              const mine = visibleLabels(full, cam, vw, vh, open, lab.ref).find((x) => x.id === `${lab.ref}/label`)
              if (mine && !mine.focus) fullPlain++
              if (!mine && visibleLabels(full, cam, vw, vh, open, 'campus').some((x) => x.id === `${lab.ref}/label`)) fullLost++
            }
          }
        }
      }
      expect(fullLost).toBe(0) // the same rule, on the full campus
      expect(fullPlain).toBeGreaterThan(0)
    })
  }
})

describe('a name with no clear place is never drawn across a roof', () => {
  const course = (slug: string, title: string): Course => ({ slug, title, seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }] })
  const school = (title: string, i: number, j: number, courses: Course[]): School => ({ slug: 'new-school', title, slot: { i, j }, courses })
  const two = [course('organic-chemistry', 'Organic Chemistry'), course('ancient-rome', 'Ancient Rome')]
  const slots: [number, number][] = [[-1, -1], [1, 1]] // the two free land slots of the demo
  const SCALES = [3.5, 5, 8.2]

  // Every school and course name, with the camera on its own anchor, at each scale.
  function sweep(w: World) {
    const roofs = roofsOf(w)
    const ground = groundOf(w)
    const across: string[] = []
    const over: string[] = []
    const shownAt = new Map<string, number[]>()
    for (const lab of w.labels.filter((l) => l.level === 'school' || l.level === 'course')) {
      const p = project(lab.at.x, lab.at.y, lab.at.z)
      for (const s of SCALES) {
        for (const n of namesAt(w, roofs, { cx: p.x, cy: p.y, s }, 1280, 800, ground)) {
          if (n.across) across.push(`${n.text} at s=${s}, camera on ${lab.text}`)
          if (n.over) over.push(`${n.text} at s=${s}, camera on ${lab.text}`)
          if (n.text === lab.text) shownAt.set(lab.text, [...(shownAt.get(lab.text) ?? []), s])
        }
      }
    }
    return { across: [...new Set(across)], over: [...new Set(over)], shownAt }
  }

  for (const title of ['History of Art', 'Chemistry', 'Philosophy and Ethics']) {
    for (const courses of [two.slice(0, 1), two]) {
      it(`a school named "${title}" with ${courses.length} ${courses.length === 1 ? 'course' : 'courses'}, on each of the 2 empty plot slots`, () => {
        for (const [i, j] of slots) {
          const w = build({ schools: [...campusCatalogue.schools, school(title, i, j, courses)] })
          const got = sweep(w)
          expect(got.across, `slot (${i}, ${j})`).toEqual([])
          // Nor over a road, a roundabout, a bridge or a prerequisite lane, however the campus grows.
          expect(got.over, `slot (${i}, ${j})`).toEqual([]) // rule: names-off-the-roads-in-every-catalogue
          // Every course name still shows from close by, and the school's name shows at one scale at least.
          for (const c of courses) expect(got.shownAt.get(c.title) ?? [], `${c.title} on slot (${i}, ${j})`).toContain(8.2)
          // Its halls stand above and under its roundabout on some slots: the name then takes a place to one side, or one further out, and shows in the far band and the near.
          expect(got.shownAt.get(title) ?? [], `${title} on slot (${i}, ${j})`).toEqual(expect.arrayContaining([3.5, 5])) // rule: school-name-further-out
        }
      })
    }
  }

  it('gives a school name the places under and above its roundabout first, then the places to its right and its left, between two roads, then under and above again further out, 4 iso units at a time and 5 times over', () => {
    const spots = schoolNameSpots({ x: 0, y: 0 }, 0, 'Chemistry')
    const mid = project(0, 0, 0)
    const at = spots.map((q) => project(q.at.x, q.at.y, q.at.z))
    const dy = at.map((a) => Math.round((a.y - mid.y) * 10) / 10)
    // 'Chemistry' ends in a tail, 0.23 of its line deeper than a letter with none: above the roundabout it stands that much higher, so its tail is clear of the kerb.
    const line = 18 / 3.5
    const lift = Math.round((NAME_INK.tail - NAME_INK.down) * line * 10) / 10
    expect(inkOf('Chemistry').down).toBe(NAME_INK.tail)
    const ring = (off: number) => [off, Math.round((-off - lift) * 10) / 10] // under, then above
    expect(dy.slice(0, 10)).toEqual([...ring(SCHOOL_NAME_OFF), ...ring(SCHOOL_NAME_OFF), ...ring(SCHOOL_NAME_OFF), ...ring(SCHOOL_NAME_OFF), ...ring(SCHOOL_NAME_OFF)]) // rule: school-name-tail-clear-of-the-roundabout
    // A name with no tail stands at the kerb distance itself.
    expect(schoolNameSpots({ x: 0, y: 0 }, 0, 'Stadium').slice(0, 2).map((q) => Math.round((project(q.at.x, q.at.y, q.at.z).y - mid.y) * 10) / 10)).toEqual([SCHOOL_NAME_OFF, -SCHOOL_NAME_OFF])
    expect(spots.slice(0, 10).map((q) => q.side)).toEqual(Array(10).fill(undefined))
    // To one side: the name starts, or ends, at its anchor, 16 iso units from the middle of the roundabout and then 4
    // further each time, right before left. Its ink, from the top of its letters to the end of its tails, is centred 1.4
    // above the middle of the roundabout, since the rail of the road under it stands higher on screen than the road.
    expect([SCHOOL_SIDE_OFF, SCHOOL_SIDE_RISE, SCHOOL_SIDE_STEPS]).toEqual([16, 1.4, 3])
    const side = spots.slice(10, 16)
    expect(side.map((q) => q.side)).toEqual([1, -1, 1, -1, 1, -1])
    expect(side.map((q) => q.drop)).toEqual(Array(6).fill(undefined))
    expect(at.slice(10, 16).map((a) => Math.round((a.x - mid.x) * 10) / 10)).toEqual([16, -16, 20, -20, 24, -24]) // rule: school-name-beside-between-roads
    for (const a of at.slice(10, 16)) expect(a.y - ((NAME_INK.up - NAME_INK.tail) / 2) * line - mid.y).toBeCloseTo(-1.4, 6) // rule: school-name-ink-centred-between-roads
    const out = [1, 2, 3, 4, 5].flatMap((k) => [...ring(SCHOOL_NAME_OFF + 4 * k), ...ring(SCHOOL_NAME_OFF + 4 * k), ...ring(SCHOOL_NAME_OFF + 4 * k)])
    expect([SCHOOL_NAME_STEP, SCHOOL_NAME_STEPS]).toEqual([4, 5])
    expect(dy.slice(16)).toEqual(out)
    // Under the roundabout the name hangs from its anchor; above it or beside it, it stands on it.
    for (const [k, q] of spots.entries()) expect(q.drop === true, `spot ${k}`).toBe(dy[k]! > 3)
  })

  it('settles a name that stands to one side with its near end at its anchor, and shows it so at every size it is written', () => {
    const frame = { x: 0, y: 0, z: 0, w: 20, d: 14, h: 4 }
    const at = { x: 10, y: 7, z: 0 }
    const p = project(at.x, at.y, at.z)
    // A wall over everything left of the anchor, and over the first place too. It ends 1 iso unit short of the anchor: the halo of a name reaches 0.64 past its first letter.
    const wall = { id: 's/c/roof', box: frame, hit: 's/c', shapes: [{ kind: 'poly' as const, pts: [p.x - 200, p.y - 30, p.x - 1, p.y - 30, p.x - 1, p.y + 30, p.x - 200, p.y + 30], fill: '#c4472f', stroke: ink() }] }
    const label = { id: 's/label', level: 'school' as const, text: 'Chemistry', at, ref: 's', building: -1 }
    const places: NameSpot[] = [{ at }, { at, side: -1 }, { at, side: 1 }]
    const settled = settleNames<World['labels'][number]>([{ ...label, spots: places }], [wall])
    expect([settled[0]!.at, settled[0]!.side]).toEqual([at, 1]) // rule: side-name-starts-at-its-anchor
    const world: World = {
      targets: new Map<string, Target>([
        ['campus', { id: 'campus', level: 'campus', name: 'Whole campus', title: 'Campus', frame: { ...frame, w: 400, d: 400 }, parent: null }],
        ['s', { id: 's', level: 'school', name: 'School: Chemistry', title: 'Chemistry', frame, parent: 'campus' }],
      ]),
      items: [],
      ground: 0,
      labels: settled,
      buildings: [],
      buildMs: 0,
    }
    for (const s of [2.8, 3.5, 4.5, 5, 8]) {
      const cam = { cx: p.x, cy: p.y, s }
      const [shown] = visibleLabels(world, cam, 1280, 760, [], 'campus')
      const f = shown!.px ?? labelPx('school', bandOf(s) === 'far')
      // The anchor is at the middle of the view: the name starts there, whatever its size.
      expect(shown!.x - (widthOf('Chemistry') * f) / 2, `s=${s}`).toBeCloseTo(640, 6) // rule: side-name-keeps-its-near-end
    }
  })

  it('gives a course or place name the places above its building first, over its middle and up to half its width to one side, then the same under it, and only then the far moves', () => {
    const box = { x: 0, y: 0, z: 0, w: 20, d: 14, h: 4 }
    // One outlined wall, 30 iso units wide, from 10 above the middle of the footprint to 6 under it.
    const mid = project(10, 7, 0)
    const wall = { id: 's/c/wall', box, shapes: [{ kind: 'poly' as const, pts: [mid.x - 15, mid.y - 10, mid.x + 15, mid.y - 10, mid.x + 15, mid.y + 6, mid.x - 15, mid.y + 6], fill: '#fff', stroke: ink() }] }
    const spots = buildingNameSpots([wall], box, 'Abcd')
    // 'Abcd' is as wide as Gochi Hand writes it, on a line of 3.2 iso units: a quarter of that width.
    const quarter = (widthOf('Abcd') * 3.2) / 4
    expect(Math.round(quarter * 1000) / 1000).toBe(1.635)
    const got = spots.map((q) => {
      const a = project(q.at.x, q.at.y, q.at.z)
      const y = Math.round((a.y - mid.y) * 1000) / 1000
      // The middle of the name as it is settled: a name with `side` has its near end at its anchor.
      return `${q.drop ? 'under' : 'above'} ${Math.round((a.x + (q.side ?? 0) * 2 * quarter - mid.x) / quarter)} ${y}`
    })
    const [up, down] = [-10 - NAME_GAP, 6 + NAME_GAP]
    const row = (where: string, y: number, moves: number[]) => moves.map((q) => `${where} ${q} ${y}`)
    expect(NAME_MOVES).toEqual({ near: [-1, 1, -2, 2], far: [-3, 3, -4, 4] })
    expect(got.slice(0, 5)).toEqual(row('above', up, [0, -1, 1, -2, 2])) // rule: course-name-over-middle
    expect(got.slice(5, 10)).toEqual(row('under', down, [0, -1, 1, -2, 2])) // rule: course-name-above-before-under
    expect(got.slice(10)).toEqual([...row('above', up, [-3, 3, -4, 4]), ...row('under', down, [-3, 3, -4, 4])]) // rule: course-name-far-moves-last
    // A near place holds the name by its middle. A far place holds it by its near end, a quarter or half its width
    // past the middle of the building, so the name does not drift off when it is written smaller against the map.
    expect(spots.slice(0, 10).map((q) => q.side)).toEqual(Array(10).fill(undefined))
    expect(spots.slice(10).map((q) => q.side)).toEqual([-1, 1, -1, 1, -1, 1, -1, 1])
    expect(spots.slice(10, 14).map((q) => Math.round(((project(q.at.x, q.at.y, q.at.z).x - mid.x) / quarter) * 1000) / 1000)).toEqual([-1, 1, -2, 2]) // rule: far-name-held-by-its-near-end
    // A name with a tail, the 'g' of 'Abcg', has each place above its building twice: as a name with none has it, for
    // where the tail hangs clear beside the roof, and then higher by the depth of the tail, 0.23 of its line of 3.2 iso
    // units. There the end of its tail, halo included, is as clear of the roof as the foot of a name with none.
    const tailed = buildingNameSpots([wall], box, 'Abcg').map((q) => Math.round((project(q.at.x, q.at.y, q.at.z).y - mid.y) * 1000) / 1000)
    const higher = Math.round((up - (NAME_INK.tail - NAME_INK.down) * 3.2) * 1000) / 1000
    const twice = (n: number) => Array.from({ length: n }, () => [up, higher]).flat()
    expect(tailed).toEqual([...twice(5), ...Array(5).fill(down), ...twice(4), ...Array(4).fill(down)]) // rule: name-tail-clear-of-its-building
    expect(NAME_INK.down * 3.2 + NAME_HALO / 5).toBeLessThan(NAME_GAP)
  })

  // The ink of a name reaches under its baseline: a third of an em where a letter has a tail, a ninth where none has,
  // and a halo of 1.5 pixels round it. One roof whose top edge is 1 iso unit under the baseline, 5 pixels in the first
  // near view: the em box of a name is clear of it, the tail of a 'g' is not, and the foot of an 'm' is.
  describe('the ink of a name under its baseline counts: a tail does not hang into a roof', () => {
    const frame = { x: 0, y: 0, z: 0, w: 20, d: 14, h: 4 }
    const at = { x: 10, y: 7, z: 2 }
    const p = project(at.x, at.y, at.z)
    const roof = { id: 's/c/roof', box: frame, hit: 's/c', shapes: [{ kind: 'poly' as const, pts: [p.x - 30, p.y + 1, p.x + 30, p.y + 1, p.x + 30, p.y + 20, p.x - 30, p.y + 20], fill: '#c4472f', stroke: ink() }] }
    const label = (text: string) => ({ id: 's/c/label', level: 'course' as const, text, at, ref: 's/c', building: 0 })
    const higher = { at: { ...at, z: at.z + 4 } }

    it('settles a name with a tail off the place where its tail would hang into a roof, and leaves a name with none there', () => {
      const settle = (text: string) => settleNames([{ ...label(text), spots: [{ at }, higher] }], [roof])[0]!.at
      expect(settle('Stadium')).toEqual(at)
      expect(settle('Algebra')).toEqual(higher.at) // rule: name-box-is-its-ink
    })

    it('draws a name with a tail clear of the roof in the view too, where the world gave it no better place', () => {
      const world = (text: string): World => ({
        targets: new Map<string, Target>([
          ['campus', { id: 'campus', level: 'campus', name: 'Whole campus', title: 'Campus', frame: { ...frame, w: 400, d: 400 }, parent: null }],
          ['s/c', { id: 's/c', level: 'course', name: `Course: ${text}`, title: text, frame, parent: 'campus' }],
        ]),
        items: [roof],
        ground: 0,
        labels: [label(text)],
        buildings: [],
        buildMs: 0,
      })
      const cam = { cx: p.x, cy: p.y, s: 5 }
      const roofs = roofsOf(world('Algebra'))
      for (const text of ['Algebra', 'Stadium']) {
        const got = namesAt(world(text), roofs, cam, 1280, 800)
        expect(got.map((n) => [n.text, n.across]), text).toEqual([[text, false]]) // rule: name-ink-off-the-roofs-in-every-view
      }
      // The name with no tail kept its place; the one with a tail was moved a line up.
      expect(namesAt(world('Stadium'), roofs, cam, 1280, 800)[0]!.moved).toBe(false)
      expect(namesAt(world('Algebra'), roofs, cam, 1280, 800)[0]!.moved).toBe(true)
    })
  })

  it('a name the world found no clear place for keeps its first place, and is left out of every view where it would lie across a roof there', () => {
    const frame = { x: 0, y: 0, z: 0, w: 20, d: 14, h: 4 }
    const at = { x: 10, y: 7, z: 2 }
    const p = project(at.x, at.y, at.z)
    // One roof, 120 iso units wide and 60 high, over every place the name could take or be moved to.
    const roof = { id: 's/c/roof', box: frame, hit: 's/c', shapes: [{ kind: 'poly' as const, pts: [p.x - 60, p.y - 30, p.x + 60, p.y - 30, p.x + 60, p.y + 30, p.x - 60, p.y + 30], fill: '#c4472f', stroke: ink() }] }
    const label = { id: 's/label', level: 'school' as const, text: 'Long School Name', at, ref: 's', building: -1 }
    const spots = [{ at }, { at: { ...at, x: at.x + 4 } }]
    const settled = settleNames([{ ...label, spots }], [roof])
    expect(settled[0]!.at).toEqual(at)
    const world = (items: World['items']): World => ({
      targets: new Map<string, Target>([
        ['campus', { id: 'campus', level: 'campus', name: 'Whole campus', title: 'Campus', frame: { ...frame, w: 400, d: 400 }, parent: null }],
        ['s', { id: 's', level: 'school', name: 'School: Long School Name', title: 'Long School Name', frame, parent: 'campus' }],
      ]),
      items,
      ground: 0,
      labels: settled,
      buildings: [],
      buildMs: 0,
    })
    const names = (w: World, s: number) => visibleLabels(w, { ...frameCam({ ...frame, x: -40, y: -40, w: 100, d: 100 }, 1280, 760, 1), s }, 1280, 760, [], 'campus').map((x) => x.text)
    for (const s of [3, 3.5, 5, 8]) {
      expect(names(world([roof]), s), `s=${s}`).toEqual([])
      // The control: with no roof there, the same name shows in the same view.
      expect(names(world([]), s), `s=${s}, no roof`).toEqual(['Long School Name'])
    }
  })
})

describe('roads, roundabouts, bridges and prerequisite lanes are blocked ground for a name', () => {
  const box = { x: 0, y: 0, z: 0, w: 1, d: 1, h: 0 }
  // Three stretches of road in one outline, as the road ground has them, the third far from the first.
  const stretches = [
    [0, 0, 20, 4],
    [8, -30, 12, 30],
    [100, 100, 140, 104],
  ] as const
  const ground = { id: 'roads/ground', box, shapes: [unionPoly(stretches, 0, '#9d9993')] }
  const name = (x: number, y: number, z = 0) => {
    const p = project(x, y, z)
    return { x0: p.x - 4, x1: p.x + 4, y0: p.y - 1.6, y1: p.y + 1.6 }
  }

  it('blocks every stretch of a road layer, the last as the first, and nothing between them', () => {
    const masses = nameMasses([ground])
    expect(masses).toHaveLength(3)
    expect(stretches.map(([x0, y0, x1, y1]) => liesAcross(masses, name((x0 + x1) / 2, (y0 + y1) / 2)))).toEqual([true, true, true]) // rule: names-off-every-stretch
    // Open ground between the stretches, where the outline only steps from one to the next.
    expect(liesAcross(masses, name(60, 60))).toBe(false)
    expect(liesAcross(masses, name(40, -20))).toBe(false)
  })

  it('counts a name as over a road where its box comes within the kerb margin of it, though no point of a grid over it is on the road', () => {
    const masses = nameMasses([{ ...ground, shapes: [unionPoly([[100, 100, 140, 104]], 0, '#9d9993')] }])
    const edge = project(100, 104, 0) // the left corner of the stretch on screen
    const at = (gap: number) => ({ x0: edge.x - gap - 8, x1: edge.x - gap, y0: edge.y - 1.6, y1: edge.y + 1.6 })
    expect([GROUND_EDGE, liesAcross(masses, at(GROUND_EDGE - 0.05)), liesAcross(masses, at(GROUND_EDGE + 0.05))]).toEqual([0.3, true, false])
  })

  it('blocks a prerequisite lane and a bridge rail, which are lines, at their own width, and leaves a tree or a lawn open', () => {
    const lane = { id: 'road:a->b', box, shapes: [{ kind: 'line' as const, pts: [0, 0, 40, 20], stroke: { ...ink(), width: 1.2, unit: 'iso' as const } }] }
    const rail = { id: 'trunk/x/span/0/near', box, shapes: [{ kind: 'line' as const, pts: [0, 40, 40, 60], stroke: ink() }] }
    const lawn = { id: 'tree/3', box, shapes: [{ kind: 'poly' as const, pts: [0, 80, 40, 80, 40, 100, 0, 100], fill: '#7fb069', stroke: ink() }] }
    const masses = nameMasses([lane, rail, lawn])
    expect(masses).toHaveLength(2)
    const over = (x: number, y: number) => liesAcross(masses, { x0: x - 4, x1: x + 4, y0: y - 1.6, y1: y + 1.6 })
    expect([over(20, 10), over(20, 50), over(20, 90)]).toEqual([true, true, false])
    // Clear of the lane: the box ends 1.2 above the line, twice the half width of the lane.
    expect(liesAcross(masses, { x0: 16, x1: 24, y0: 2, y1: 8 - 1.2 })).toBe(false)
  })
})

// The "new school" of an empty plot is a name on the map as any other: a road runs through the centre of every slot,
// and half the time it leaves that centre down the screen, where the label used to stand.
describe('the "new school" label of an empty plot lies over no road, roundabout, bridge or lane, and across no roof', () => {
  // It is written in Patrick Hand at 13 pixels. Its letters reach 0.72 of an em over the baseline and 0.01 under it
  // (names.ink.test.ts reads both from the font file), with the pale halo of every name round them. It is as wide as
  // that font writes it, 3.808 ems (names.width.test.ts holds the advances to the font file).
  const PX = 13
  const HALF = (widthOf('new school', 'body') * PX) / 2
  const boxOf = (l: ShownLabel) => ({ x0: l.x - HALF - NAME_HALO, x1: l.x + HALF + NAME_HALO, y0: l.y - 0.72 * PX - NAME_HALO, y1: l.y + 0.01 * PX + NAME_HALO })
  type Seen = Map<string, string>
  // The plot labels in a view, each with what a 17 by 5 grid of points over it as painted touches: 'road', 'roof' or nothing.
  function plotsAt(w: World, roofs: ReturnType<typeof roofsOf>, ground: ReturnType<typeof groundOf>, cam: Cam, vw: number, vh: number, seen: Seen) {
    const shown = labelsWithPlots(w, cam, vw, vh, w.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').filter((x) => x.level === 'plot')
    return shown.map((l) => {
      const a = anchorOf(w, l, cam, vw, vh, false)
      const moved = Math.abs(a.x - l.x) > 0.01 || Math.abs(a.y - l.y) > 0.01
      // A label that kept its place lies on the same ground from every camera at one scale.
      const key = `${l.id} ${cam.s}`
      let on = moved ? undefined : seen.get(key)
      if (on === undefined) {
        on = ''
        const b = boxOf(l)
        const [ix, iy] = [(x: number) => (x - vw / 2) / cam.s + cam.cx, (y: number) => (y - vh / 2) / cam.s + cam.cy]
        const by = ground.filter((g) => ix(b.x0) - 2 < g.held.x1 && g.held.x0 < ix(b.x1) + 2 && iy(b.y0) - 2 < g.held.y1 && g.held.y0 < iy(b.y1) + 2)
        for (let i = 0; i <= 16 && on === ''; i++) {
          for (let j = 0; j <= 4 && on === ''; j++) {
            const [x, y] = [b.x0 + ((b.x1 - b.x0) * i) / 16, b.y0 + ((b.y1 - b.y0) * j) / 4]
            if (by.length > 0 && pickAt(by, cam, vw, vh, x, y, []) !== null) on = 'road'
            else if (hitTest(roofs, ix(x), iy(y)) !== null) on = 'roof'
          }
        }
        if (!moved) seen.set(key, on)
      }
      return { id: l.id, on, moved }
    })
  }
  const world = build(campusCatalogue)
  const roofs = roofsOf(world)
  const ground = groundOf(world)
  const frame = buildCampusLayout(campusCatalogue).frame // the full frame: what the zoom floor allows, as far out as a view goes
  const r = screenBounds(frame)

  it('the case of the review: the full frame at 1280 by 760, where the labels of the plots lay over a road', () => {
    const cam = frameCam(frame, 1280, 760, 1)
    const got = plotsAt(world, roofs, ground, cam, 1280, 760, new Map())
    expect(got.filter((n) => n.on !== '').map((n) => `${n.id} on a ${n.on}`)).toEqual([]) // rule: plot-name-off-the-roads
    // Both still show there.
    expect(got).toHaveLength(2)
  })

  for (const [vw, vh] of [[1280, 800], [820, 1180]] as const) {
    it(`a 21 by 21 grid of cameras over the campus, nine scales from 1.2 to 8.2 (${vw} by ${vh})`, () => {
      const bad: string[] = []
      const seen: Seen = new Map()
      let [count, moved] = [0, 0]
      for (const s of [1.2, 2, 2.4, 3, 3.95, 4.5, 5, 6, 8.2]) {
        for (let i = 0; i <= 20; i++) {
          for (let j = 0; j <= 20; j++) {
            const cam = { cx: r.x + (r.w * i) / 20, cy: r.y + (r.h * j) / 20, s }
            for (const n of plotsAt(world, roofs, ground, cam, vw, vh, seen)) {
              count++
              if (n.moved) moved++
              if (n.on !== '') bad.push(`${n.id} on a ${n.on} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)})${n.moved ? ', moved' : ''}`)
            }
          }
        }
      }
      // The grid reaches the case: plot labels in view, some of them moved by the viewport edge.
      expect(count).toBeGreaterThan(3000)
      expect(moved).toBeGreaterThan(50)
      expect([bad.length, ...bad.slice(0, 5)]).toEqual([0]) // rule: plot-name-off-the-roads-in-every-view
    })
  }

  it('a campus grown by one school on each of the 2 plot slots in turn: every plot label, with the camera on it, four scales from 2.4 to 8.2', () => {
    const course: Course = { slug: 'ancient-rome', title: 'Ancient Rome', seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }] }
    const slots: [number, number][] = [[-1, -1], [1, 1]]
    for (const [i, j] of slots) {
      const w = build({ schools: [...campusCatalogue.schools, { slug: 'new-school', title: 'Chemistry', slot: { i, j }, courses: [course] }] })
      const [wr, wg] = [roofsOf(w), groundOf(w)]
      const bad: string[] = []
      const lost: string[] = []
      const seen: Seen = new Map()
      const plots = w.labels.filter((l) => l.level === 'plot')
      expect(plots).toHaveLength(1) // the school takes one of the two plots
      for (const lab of plots) {
        const p = project(lab.at.x, lab.at.y, lab.at.z)
        for (const s of [2.4, 3.5, 5, 8.2]) {
          const got = plotsAt(w, wr, wg, { cx: p.x, cy: p.y, s }, 1280, 800, seen)
          for (const n of got) if (n.on !== '') bad.push(`${n.id} on a ${n.on} at s=${s}`)
          if (!got.some((n) => n.id === lab.id)) lost.push(`${lab.id} at s=${s}`)
        }
      }
      expect([...new Set(bad)], `a school on slot (${i}, ${j})`).toEqual([]) // rule: plot-name-off-the-roads-in-every-catalogue
      // The rule costs no plot its label: each shows, with the camera on it, from 2.4 pixels for each iso unit up.
      expect(lost, `a school on slot (${i}, ${j})`).toEqual([])
    }
  })

  for (const [vw, vh] of [[1280, 760], [1280, 800], [1024, 768], [820, 1180]] as const) {
    it(`shows "new school" at each of the 2 plots in the full frame, none over a road (${vw} by ${vh})`, () => {
      const got = plotsAt(world, roofs, ground, frameCam(frame, vw, vh, 1), vw, vh, new Map())
      expect(got.map((n) => `${n.id}${n.on}`)).toEqual([1, 2].map((n) => `plot:${n}/label`))
    })
  }

  it('on the smallest maps shows "new school" at both plots: on a phone 390 by 844, on one 360 by 740, and at 1.1 with the camera on the middle of the campus at 1280 by 800', () => {
    const plots = (cam: Cam, vw: number, vh: number) => labelsWithPlots(world, cam, vw, vh, world.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').flatMap((l) => (l.level === 'plot' ? [Number(l.id.replace(/\D/g, ''))] : []))
    const [phone, small] = [frameCam(frame, 390, 844, 1), frameCam(frame, 360, 740, 1)]
    // The mainland makes the full frame taller than a phone fits at the smallest scale the camera takes (MIN_S, 1).
    expect([phone.s, small.s]).toEqual([1, 1])
    expect(plots(phone, 390, 844)).toEqual([1, 2])
    expect(plots(small, 360, 740)).toEqual([1, 2])
    expect(plots({ cx: r.x + r.w / 2, cy: r.y + r.h / 2, s: 1.1 }, 1280, 800)).toEqual([1, 2])
  })

  // Below 2 the count falls with the width of the view as well as with the scale (spec, "Zoom bands and labels").
  it('at 1.25 pixels for each iso unit, the camera on the middle of the campus, shows "new school" at both plots in a view 768 wide or wider, and on a phone 390 by 844', () => {
    const plots = (vw: number, vh: number) => {
      const cam = { cx: r.x + r.w / 2, cy: r.y + r.h / 2, s: 1.25 }
      return labelsWithPlots(world, cam, vw, vh, world.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').flatMap((l) => (l.level === 'plot' ? [Number(l.id.replace(/\D/g, ''))] : []))
    }
    for (const [vw, vh] of [[1920, 1080], [1440, 900], [1280, 800], [1280, 760], [1024, 768], [820, 1180], [768, 1024]] as const) expect(plots(vw, vh), `${vw} by ${vh}`).toEqual([1, 2])
    expect(plots(390, 844)).toEqual([1, 2])
  })

  it('hangs "new school" 12 iso units from the middle of its plot rect, above it at plot 1 and under it at plot 2 of the demo campus', () => {
    const layout = buildCampusLayout(campusCatalogue)
    for (const [k, p] of layout.plots.entries()) {
      const lab = world.labels.find((l) => l.ref === p.hit)!
      const r = layout.plotRects[k]!
      const [a, mid] = [project(lab.at.x, lab.at.y, lab.at.z), project((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, 0)]
      // Measured on the peninsula: plot 1 settles on its place above its rect, where plot 2 keeps the one under its rect.
      const want = p.n === 1 ? [0, -PLOT_NAME_OFF, undefined, undefined] : [0, PLOT_NAME_OFF, true, undefined]
      expect([Math.round((a.x - mid.x) * 1e6) / 1e6 + 0, Math.round((a.y - mid.y) * 1e6) / 1e6 + 0, lab.drop, lab.side], p.hit).toEqual(want) // rule: plot-name-meets-a-near-name-at-its-near-size
    }
  })

  it('gives "new school" the places under its plot first, from its shore out, then the places above it, then those to its right and its left, between two roads', () => {
    const spots = plotNameSpots({ x: 64, y: -64 })
    const mid = project(64, -64, 0)
    const at = spots.map((q) => project(q.at.x, q.at.y, q.at.z))
    const d = at.map((a) => [Math.round((a.x - mid.x) * 100) / 100, Math.round((a.y - mid.y) * 100) / 100])
    expect([PLOT_NAME_OFF, PLOT_NAME_STEP, PLOT_NAME_STEPS, PLOT_SIDE_OFF, PLOT_SIDE_STEP, PLOT_SIDE_STEPS]).toEqual([12, 2, 5, 16, 4, 3])
    expect(spots.every((q) => q.at.z === ISLAND_TOP)).toBe(true)
    // Under: the label hangs from its anchor, 12 iso units under the middle of the plot, where the shore of a plot ends.
    expect(d.slice(0, 5)).toEqual([12, 14, 16, 18, 20].map((y) => [0, y]))
    expect(spots.slice(0, 5).map((q) => [q.drop, q.side])).toEqual(Array(5).fill([true, undefined])) // rule: plot-name-under-its-plot
    // Above: it stands on its anchor, as far from the plot.
    expect(d.slice(5, 10)).toEqual([12, 14, 16, 18, 20].map((y) => [0, -y])) // rule: plot-name-under-before-above
    expect(spots.slice(5, 10).map((q) => [q.drop, q.side])).toEqual(Array(5).fill([undefined, undefined]))
    // Beside: it starts, or ends, at its anchor, right before left, its ink centred 1.4 above the middle of the plot as a school name's is.
    const centred = Math.round((((PLOT_INK.up - PLOT_INK.down) / 2) * PLOT_PX) / PLOT_SETTLED_S * 100) / 100
    expect(d.slice(10)).toEqual([16, -16, 20, -20, 24, -24].map((x) => [x, Math.round((centred - SCHOOL_SIDE_RISE) * 100) / 100]))
    expect(spots.slice(10).map((q) => [q.drop, q.side])).toEqual([1, -1, 1, -1, 1, -1].map((side) => [undefined, side]))
    expect(spots).toHaveLength(16)
  })

  // One plot label and what is drawn near it, with no campus round them. A screen point (sx, sy) is the world point (sy + sx / 2, sy - sx / 2, 0).
  describe('settled and shown, one label at a time', () => {
    const box = { x: 0, y: 0, z: 0, w: 1, d: 1, h: 0 }
    const world0 = (sx: number, sy: number) => ({ x: sy + sx / 2, y: sy - sx / 2, z: 0 })
    const A: NameSpot = { at: world0(0, 0), drop: true }
    const B: NameSpot = { at: world0(0, 40), drop: true }
    const plot = { id: 'plot:1/label', level: 'plot' as const, text: 'new school', at: A.at, ref: 'plot:1', building: -1, spots: [A, B] }
    // A yellow lane 0.2 iso units wide, from one screen point to another.
    const lane = (x0: number, y0: number, x1: number, y1: number) => ({ id: 'road:a->b', box, shapes: [{ kind: 'line' as const, pts: [x0, y0, x1, y1], stroke: { ...ink(), width: 0.2, unit: 'iso' as const } }] })
    const settled = (items: World['items']) => (settleNames<World['labels'][number]>([plot], items)[0]!.at === A.at ? 'A' : 'B')

    it('settles the label for the size it has against the map at 2 pixels for each iso unit, where it is largest', () => {
      expect(PLOT_SETTLED_S).toBe(2)
      // At that scale it reaches 13.13 iso units to each side of its middle: half of 3.808 ems of 13 pixels, and its halo.
      expect(Math.round(((widthOf('new school', 'body') * PLOT_PX) / 2 / PLOT_SETTLED_S + NAME_HALO / PLOT_SETTLED_S) * 100) / 100).toBe(13.13)
      expect([settled([]), settled([lane(12.6, 2, 12.6, 5)]), settled([lane(13.6, 2, 13.6, 5)])]).toEqual(['A', 'B', 'A']) // rule: plot-name-box-at-its-largest
    })

    it('takes the room from the anchor the label hangs from down, since its ink is nearer the anchor the nearer the camera comes', () => {
      // A lane 0.5 under the anchor: at 2 pixels for each iso unit the top of the ink is 1.07 under it, and from 8 up it is within 0.3.
      expect(settled([lane(-5, 0.5, 5, 0.5)])).toBe('B') // rule: plot-name-hangs-clear-at-every-size
    })

    it('settles "new school" after every other name, wherever it is in the list, and meets a course or place name at the size it has in the near band', () => {
      const first = world0(6, 2.9)
      const course = (at: { x: number; y: number; z: number }) => ({ id: 's/c/label', level: 'course' as const, text: 'Abc', at, ref: 's/c', building: 0, spots: [{ at }, { at: world0(0, -40) }] })
      // 'Abc' with its middle 6 to the right: from 3.3 to 8.7, inside the 6.8 the label reaches at 5 pixels for each iso unit.
      const got = settleNames<World['labels'][number]>([plot, course(first)], [])
      expect([got[0]!.id, got[0]!.at === B.at, got[1]!.at === first]).toEqual(['plot:1/label', true, true]) // rule: plot-names-settle-last
      // With its middle 12 to the right, from 9.3 to 14.7: past the label as it is in the near band, though inside the 17 it reaches at 2.
      const far = world0(12, 2.9)
      const apart = settleNames<World['labels'][number]>([plot, course(far)], [])
      expect([apart[0]!.at === A.at, apart[1]!.at === far]).toEqual([true, true])
    })

    const view = (items: World['items'], focus: string) => {
      const frame0 = { x: -28, y: -28, z: 0, w: 56, d: 56, h: 1.5 }
      const w: World = {
        targets: new Map<string, Target>([
          ['campus', { id: 'campus', level: 'campus', name: 'Whole campus', title: 'Campus', frame: { ...frame0, x: -200, y: -200, w: 400, d: 400 }, parent: null }],
          ['plot:1', { id: 'plot:1', level: 'plot', name: 'New school plot 1', title: 'New school plot 1', frame: frame0, parent: 'campus' }],
        ]),
        items,
        ground: 0,
        labels: [{ id: 'plot:1/label', level: 'plot', text: 'new school', at: A.at, ref: 'plot:1', building: -1 }],
        buildings: [],
        buildMs: 0,
      }
      // The label's baseline is at the middle of a view 1280 by 760, at 4 pixels for each iso unit.
      return visibleLabels(w, { cx: 0, cy: 0, s: 4 }, 1280, 760, [], focus).map((l) => [l.text, l.x, l.y, l.focus])
    }

    it('shows a label settled on a side place with its near end at its anchor, as wide as Patrick Hand writes it and not Gochi Hand', () => {
      // A lane down the screen through the middle of the plot, far past every place under it and above it: only the places beside it are clear.
      const spots = plotNameSpots({ x: 0, y: 0 })
      const [got] = settleNames<World['labels'][number]>([{ ...plot, at: spots[0]!.at, spots }], [lane(0, -60, 0, 60)])
      expect([got!.at, got!.side, got!.drop]).toEqual([spots[10]!.at, 1, undefined])
      const frame0 = { x: -28, y: -28, z: 0, w: 56, d: 56, h: 1.5 }
      const w: World = {
        targets: new Map<string, Target>([
          ['campus', { id: 'campus', level: 'campus', name: 'Whole campus', title: 'Campus', frame: { ...frame0, x: -200, y: -200, w: 400, d: 400 }, parent: null }],
          ['plot:1', { id: 'plot:1', level: 'plot', name: 'New school plot 1', title: 'New school plot 1', frame: frame0, parent: 'campus' }],
        ]),
        items: [],
        ground: 0,
        labels: [got!],
        buildings: [],
        buildMs: 0,
      }
      const a = project(got!.at.x, got!.at.y, got!.at.z)
      // The two fonts write it at different widths, so the check tells them apart: 3.808 ems in Patrick Hand, 4.506 in Gochi Hand.
      expect([widthOf('new school', 'body'), widthOf('new school', 'display')].map((v) => Math.round(v * 1000) / 1000)).toEqual([3.808, 4.506])
      for (const s of [2.4, 4, 8.2]) {
        // The anchor is at the middle of a view 1280 by 760.
        // In the far band only the picked plot shows its name, so the plot is the picked one.
        const [shown] = visibleLabels(w, { cx: a.x, cy: a.y, s }, 1280, 760, [], 'plot:1')
        const b = nameBox('new school', shown!.x, shown!.y, PLOT_PX, 0, PLOT_INK, widthOf('new school', 'body'))
        // The first letter starts at the anchor, at every scale: the label is 13 pixels at each.
        expect([b.x0, b.x1].map((v) => Math.round(v * 1000) / 1000), `s=${s}`).toEqual([640, Math.round((640 + widthOf('new school', 'body') * PLOT_PX) * 1000) / 1000]) // rule: side-plot-name-in-its-own-font
      }
    })

    it('leaves the label out of a view where it would lie over a lane, and never moves it aside', () => {
      // The view is in the far band, where only the picked plot shows its name.
      expect(view([], 'plot:1')).toEqual([['new school', 640, 380, true]])
      expect(view([lane(-5, -1, 5, -1)], 'plot:1')).toEqual([])
    })

    it('draws the label of the picked plot with its cheese outline where that has room, and with its pale halo where only that has', () => {
      expect(view([], 'plot:1')).toEqual([['new school', 640, 380, true]]) // rule: picked-plot-name-halo-off-the-roads
      // A lane 3.5 pixels under the baseline: the pale halo ends 1.6 pixels under it and the cheese outline 4.6.
      expect(view([lane(-5, 0.875, 5, 0.875)], 'plot:1')).toEqual([['new school', 640, 380, false]]) // rule: picked-plot-name-plain-where-no-room
      // Not picked, in the far band: no name at all.
      expect(view([], 'campus')).toEqual([])
    })
  })

  // The label of the picked plot has the cheese outline of any picked name (`.iso .lbl-focus`), read here from the style sheet.
  it('every plot picked in turn, a 5 by 5 grid of cameras round its label, six scales from 2.4 to 10.3: its cheese outline lies over no road, and picking never costs the plot its label', () => {
    const painted = Number(/\.iso \.lbl-focus \{[^}]*stroke-width: (\d+)px/.exec(iso)?.[1]) / 2
    expect(painted).toBe(4.5)
    const [vw, vh] = [1280, 800]
    const bad: string[] = []
    const lost: string[] = []
    let [cheese, plain] = [0, 0]
    for (const lab of world.labels.filter((l) => l.level === 'plot')) {
      const p = project(lab.at.x, lab.at.y, lab.at.z)
      for (const s of [2.4, 3, 3.95, 5, 8.2, 10.3]) {
        for (let i = -2; i <= 2; i++) {
          for (let j = -2; j <= 2; j++) {
            const cam = { cx: p.x + (i * 0.2 * vw) / s, cy: p.y + (j * 0.2 * vh) / s, s }
            const open = world.buildings.map((b) => openness(b.box, cam, vw, vh))
            const l = visibleLabels(world, cam, vw, vh, open, lab.ref).find((x) => x.id === lab.id)
            const unpicked = visibleLabels(world, cam, vw, vh, open, 'campus').some((x) => x.id === lab.id)
            if (!l) {
              if (unpicked) lost.push(`${lab.id} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)})`)
              continue
            }
            if (l.focus) cheese++
            else plain++
            const halo = l.focus ? painted : NAME_HALO
            const b = { x0: l.x - HALF - halo, x1: l.x + HALF + halo, y0: l.y - 0.72 * PX - halo, y1: l.y + 0.01 * PX + halo }
            const [ix, iy] = [(x: number) => (x - vw / 2) / cam.s + cam.cx, (y: number) => (y - vh / 2) / cam.s + cam.cy]
            const by = ground.filter((g) => ix(b.x0) - 2 < g.held.x1 && g.held.x0 < ix(b.x1) + 2 && iy(b.y0) - 2 < g.held.y1 && g.held.y0 < iy(b.y1) + 2)
            let over = false
            for (let u = 0; u <= 16 && !over && by.length > 0; u++) for (let v = 0; v <= 4 && !over; v++) over = pickAt(by, cam, vw, vh, b.x0 + ((b.x1 - b.x0) * u) / 16, b.y0 + ((b.y1 - b.y0) * v) / 4, []) !== null
            if (over) bad.push(`${lab.id} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)})${l.focus ? ', cheese' : ''}`)
          }
        }
      }
    }
    expect([bad.length, ...bad.slice(0, 5)]).toEqual([0])
    expect([lost.length, ...lost.slice(0, 5)]).toEqual([0])
    // In every one of these views the cheese has room: 2 plots, 6 scales, 25 cameras. The label with no room for it is the case of the lane above.
    expect([cheese, plain]).toEqual([300, 0])
  })
})

// A name is painted inside the stage, which hides what passes its edge (`.iso .stage` in iso.css): a name whose ink
// crossed the top or the bottom of the view would be cut through its letters, and one that crossed a side would lose them.
describe('no school, course or plot name is cut off at an edge of the view, plain or picked', () => {
  const world = build(campusCatalogue)
  const [vw, vh] = [1280, 800]
  const MARGIN = 10
  // The room a shown name takes as painted: its ink and the halo it is drawn with.
  const paintedBox = (l: ShownLabel, far: boolean) => nameBox(l.text, l.x, l.y, l.px ?? labelPx(l.level, far), l.focus ? 4.5 : NAME_HALO, l.level === 'plot' ? PLOT_INK : undefined, widthOf(l.text, faceOf(l.level)))
  const levels = ['school', 'course', 'plot']
  // Every label of the three levels, at four scales, with the camera putting its anchor at each of these heights on screen.
  const heights = [-30, -12, 4, 12, 24, vh - 24, vh - 12, vh - 4, vh + 12, vh + 30]
  function sweep(focusOf: (ref: string) => string) {
    const cut: string[] = []
    const far: string[] = []
    let [shown, moved] = [0, 0]
    for (const lab of world.labels.filter((l) => levels.includes(l.level))) {
      const p = project(lab.at.x, lab.at.y, lab.at.z)
      for (const s of [2.4, 3.95, 5, 8.2]) {
        for (const h of heights) {
          const cam = { cx: p.x, cy: p.y - (h - vh / 2) / s, s }
          const isFar = bandOf(s) === 'far'
          const open = world.buildings.map((b) => openness(b.box, cam, vw, vh))
          for (const l of visibleLabels(world, cam, vw, vh, open, focusOf(lab.ref)).filter((x) => levels.includes(x.level))) {
            shown++
            const b = paintedBox(l, isFar)
            const at = `${l.id} at s=${s}, anchor of ${lab.id} at y=${h}`
            if (b.y0 < MARGIN - 0.01 || b.y1 > vh - MARGIN + 0.01) cut.push(`${at}: ink from ${b.y0.toFixed(1)} to ${b.y1.toFixed(1)}`)
            const a = anchorOf(world, l, cam, vw, vh, isFar)
            // A line, and the halo of both names: the name's own is the cheese outline only where it is painted with it.
            const line = (l.px ?? labelPx(l.level, isFar)) + 4 + NAME_HALO + (l.focus ? 4.5 : NAME_HALO)
            if (Math.abs(a.y - l.y) > 0.01) moved++
            // A course or place name is never further from its anchor than one move of `declutter`, a line up or down, and the half pixel `declutter` allows past it.
            if (l.level === 'course' && Math.abs(a.y - l.y) > line + 0.5) far.push(`${at}: ${(l.y - a.y).toFixed(1)} from its anchor`)
          }
        }
      }
    }
    return { cut, far, shown, moved }
  }

  it('the case of the review: a "new school" whose baseline would be 4 pixels under the top edge is whole inside the view, or left out', () => {
    const lab = world.labels.find((l) => l.level === 'plot')!
    const p = project(lab.at.x, lab.at.y, lab.at.z)
    const s = 3.95
    // The label hangs under its anchor by its line, so the anchor is 13 pixels over the baseline.
    const cam = { cx: p.x, cy: p.y - (4 - PLOT_PX - vh / 2) / s, s }
    const got = visibleLabels(world, cam, vw, vh, world.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').filter((l) => l.id === lab.id)
    expect(got.map((l) => paintedBox(l, false).y0 >= MARGIN - 0.01)).not.toContain(false) // rule: name-whole-at-the-top-and-bottom-edge
  })

  it('every school, course and plot name, its anchor at ten heights round the top and the bottom edge, four scales: its ink and halo stay 10 pixels inside the view', () => {
    const got = sweep(() => 'campus')
    expect([got.cut.length, ...got.cut.slice(0, 5)]).toEqual([0])
    expect([got.far.length, ...got.far.slice(0, 5)]).toEqual([0]) // rule: course-name-stays-by-its-building-up-and-down
    // Not an empty pass: names show in these views, and the edge moved some of them.
    expect(got.shown).toBeGreaterThan(1000)
    expect(got.moved).toBeGreaterThan(20)
  })

  it('the same with each name picked: its cheese outline stays inside the view too', () => {
    const got = sweep((ref) => ref)
    expect([got.cut.length, ...got.cut.slice(0, 5)]).toEqual([0])
    expect([got.far.length, ...got.far.slice(0, 5)]).toEqual([0])
  })

  // The sides, with the same names: the anchor of each at ten places round the left and the right edge.
  const sides = [-30, -12, 4, 12, 24, vw - 24, vw - 12, vw - 4, vw + 12, vw + 30]
  function sideSweep(focusOf: (ref: string) => string) {
    const cut: string[] = []
    let [shown, held, cheese] = [0, 0, 0]
    for (const lab of world.labels.filter((l) => levels.includes(l.level))) {
      const p = project(lab.at.x, lab.at.y, lab.at.z)
      for (const s of [2.4, 3.95, 5, 8.2]) {
        for (const h of sides) {
          const cam = { cx: p.x - (h - vw / 2) / s, cy: p.y, s }
          const isFar = bandOf(s) === 'far'
          const open = world.buildings.map((b) => openness(b.box, cam, vw, vh))
          for (const l of visibleLabels(world, cam, vw, vh, open, focusOf(lab.ref)).filter((x) => levels.includes(x.level))) {
            shown++
            const b = paintedBox(l, isFar)
            if (b.x0 < MARGIN - 0.01 || b.x1 > vw - MARGIN + 0.01) cut.push(`${l.id}${l.focus ? ', picked,' : ''} at s=${s}, anchor of ${lab.id} at x=${h}: painted from ${b.x0.toFixed(1)} to ${b.x1.toFixed(1)}`)
            // At its anchor it would have crossed a side: the edge holds it inside.
            const a = anchorOf(world, l, cam, vw, vh, isFar)
            const at = paintedBox({ ...l, x: a.x, y: a.y }, isFar)
            if (at.x0 < MARGIN || at.x1 > vw - MARGIN) {
              held++
              if (l.focus) cheese++
            }
          }
        }
      }
    }
    return { cut, shown, held, cheese }
  }

  it('every school, course and plot name, its anchor at ten places round the left and the right edge, four scales: its ink and halo stay 10 pixels inside the view', () => {
    const got = sideSweep(() => 'campus')
    expect([got.cut.length, ...got.cut.slice(0, 5)]).toEqual([0])
    // Not an empty pass: names show in these views, and the edge held some of them.
    expect(got.shown).toBeGreaterThan(1000)
    expect(got.held).toBeGreaterThan(20)
  })

  it('the same with each name picked: its cheese outline, 4.5 pixels past its ink, stays inside the left and the right edge too', () => {
    const got = sideSweep((ref) => ref)
    expect([got.cut.length, ...got.cut.slice(0, 5)]).toEqual([0]) // rule: picked-name-outline-inside-the-sides
    // Not an empty pass: the edge held names that kept their cheese outline.
    expect(got.cheese).toBeGreaterThan(20)
  })
})

// The stage hides what passes its sides as it does its top and its bottom. A course or place name shows only in the
// near band, where an island is wider than the view, so its building is often at an edge of it.
describe('no course or place name is cut off at any edge of the view, in the near band', () => {
  const world = build(campusCatalogue)
  // The full frame, the empty plots included: the farthest the learner can zoom out, wider than the first frame (the built campus).
  const r = screenBounds(buildCampusLayout(campusCatalogue).frame)
  const MARGIN = 10

  for (const [vw, vh] of [[1280, 800], [1024, 768], [820, 1180], [390, 844]] as const) {
    it(`a 21 by 21 grid of cameras over the campus, three scales from 5 to 8.2: every name shown lies whole inside the margin on all four sides (${vw} by ${vh})`, () => {
      const cut: string[] = []
      let [seen, held] = [0, 0]
      for (const s of [5, 5.6, 8.2]) {
        for (let i = 0; i <= 20; i++) {
          for (let j = 0; j <= 20; j++) {
            const cam = { cx: r.x + (r.w * i) / 20, cy: r.y + (r.h * j) / 20, s }
            const open = world.buildings.map((b) => openness(b.box, cam, vw, vh))
            for (const l of visibleLabels(world, cam, vw, vh, open, 'campus').filter((x) => x.level === 'course')) {
              seen++
              // The name as painted: its ink in Gochi Hand, as wide as that font writes it, and its pale halo.
              const b = nameBox(l.text, l.x, l.y, labelPx('course', false), NAME_HALO)
              const a = anchorOf(world, l, cam, vw, vh, false)
              // At its anchor it would have crossed the left or the right margin: the edge holds it inside.
              const at = nameBox(l.text, a.x, a.y, labelPx('course', false), NAME_HALO)
              if (at.x0 < MARGIN || at.x1 > vw - MARGIN) held++
              if (b.x0 < MARGIN - 0.01 || b.x1 > vw - MARGIN + 0.01 || b.y0 < MARGIN - 0.01 || b.y1 > vh - MARGIN + 0.01)
                cut.push(`${l.text} at s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)}): ink from (${b.x0.toFixed(1)}, ${b.y0.toFixed(1)}) to (${b.x1.toFixed(1)}, ${b.y1.toFixed(1)})`)
            }
          }
        }
      }
      // Not an empty pass: names show in these views, and some have their anchor where the name would cross a side.
      expect(seen).toBeGreaterThan(1000)
      expect(held).toBeGreaterThan(20)
      expect([cut.length, ...cut.slice(0, 5)]).toEqual([0]) // rule: name-whole-at-the-left-and-right-edge
    })
  }

  // A name wider than the view less its two margins cannot be held inside it: whichever side it is held to, the other
  // side cuts it. "Mathematical Methods of Classical Mechanics" is 297 pixels of ink at 16, and a view 320 wide has 300.
  describe('a course name too wide for the view is left out of it, and never cut off', () => {
    const titled = (title: string): World => {
      const cat: Catalogue = { schools: campusCatalogue.schools.map((sc) => ({ ...sc, courses: sc.courses.map((c) => (c.title === 'Algebra' ? { ...c, title } : c)) })) }
      return build(cat)
    }
    // Every view of a 41 by 41 grid of cameras at 5 pixels for each iso unit where the name shows, and those where its ink and halo cross a side margin.
    const views = (w: World, title: string, vw: number, vh: number) => {
      const cut: string[] = []
      let shown = 0
      for (let i = 0; i <= 40; i++) {
        for (let j = 0; j <= 40; j++) {
          const cam = { cx: r.x + (r.w * i) / 40, cy: r.y + (r.h * j) / 40, s: 5 }
          for (const l of visibleLabels(w, cam, vw, vh, w.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').filter((x) => x.text === title)) {
            shown++
            const b = nameBox(l.text, l.x, l.y, labelPx('course', false), NAME_HALO)
            if (b.x0 < MARGIN - 0.01 || b.x1 > vw - MARGIN + 0.01) cut.push(`camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)}): painted from ${b.x0.toFixed(1)} to ${b.x1.toFixed(1)} in a view ${vw} wide`)
          }
        }
      }
      return { shown, cut }
    }

    it('leaves "Mathematical Methods of Classical Mechanics" out of a view 320 by 600, where its ink is wider than the view less its margins and side pads (more than 294 pixels at 320 wide), and shows it whole at 1280 by 800', () => {
      const title = 'Mathematical Methods of Classical Mechanics'
      const w = titled(title)
      // As painted it is 300 pixels wide, all the room a view 320 wide has inside its margins, and the 3 pixels kept on each side make it 306.
      const b = nameBox(title, 0, 0, 16, NAME_HALO)
      expect(Math.round(b.x1 - b.x0)).toBe(300)
      const narrow = views(w, title, 320, 600)
      expect([narrow.cut.length, ...narrow.cut.slice(0, 3)]).toEqual([0]) // rule: name-too-wide-for-the-view-left-out
      expect(narrow.shown).toBe(0)
      // The rule takes the name from the narrow view only.
      const wide = views(w, title, 1280, 800)
      expect(wide.shown).toBeGreaterThan(20)
      expect(wide.cut).toEqual([])
    })

    it('still shows a name that fits: "Introduction to the Theory of Computation" is whole in a view 320 by 600', () => {
      const title = 'Introduction to the Theory of Computation'
      const got = views(titled(title), title, 320, 600)
      expect(got.shown).toBeGreaterThan(20)
      expect(got.cut).toEqual([])
    })
  })

  // The same rule for a school name. It is written larger as the map grows, from 12 pixels up to 18 in the far band,
  // so a long one fits a narrow view on a small map and is too wide for it on a larger one.
  describe('a school name too wide for the view is left out of it, and never cut off', () => {
    const title = 'School of Computational Linguistics and Cognitive Science'
    const w = build({ schools: campusCatalogue.schools.map((sc) => (sc.title === 'AI Engineering' ? { ...sc, title } : sc)) })
    const SCALES = [2.4, 2.6, 2.8, 3, 3.2, 3.5, 4]
    // Every view of a 21 by 21 grid of cameras at `s` where the name shows, and those where its ink and halo cross a side margin.
    const views = (s: number, vw: number, vh: number) => {
      const cut: string[] = []
      let shown = 0
      const far = bandOf(s) === 'far'
      for (let i = 0; i <= 20; i++) {
        for (let j = 0; j <= 20; j++) {
          const cam = { cx: r.x + (r.w * i) / 20, cy: r.y + (r.h * j) / 20, s }
          for (const l of visibleLabels(w, cam, vw, vh, w.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus').filter((x) => x.text === title)) {
            shown++
            const b = nameBox(l.text, l.x, l.y, l.px ?? labelPx('school', far), NAME_HALO)
            if (b.x0 < MARGIN - 0.01 || b.x1 > vw - MARGIN + 0.01) cut.push(`s=${s}, camera (${cam.cx.toFixed(1)}, ${cam.cy.toFixed(1)}): painted from ${b.x0.toFixed(1)} to ${b.x1.toFixed(1)} in a view ${vw} wide`)
          }
        }
      }
      return { shown, cut }
    }
    // The ink of the name at `s`, in pixels: the view must hold it, 3 pixels past each end and a margin of 10 at each side.
    const inkAt = (s: number) => widthOf(title, faceOf('school')) * labelPx('school', bandOf(s) === 'far', s)

    // The scales of the seven that write the name too wide for each view. Its ink is 120.02 pixels for each pixel of scale
    // up to 18 at 3.5, and a view holds 26 pixels less than its width: 364 at 390 wide, 294 at 320.
    const TOO_WIDE = [
      [390, 844, [3.2, 3.5, 4]],
      [320, 600, [2.6, 2.8, 3, 3.2, 3.5, 4]],
    ] as const
    for (const [vw, vh, tooWide] of TOO_WIDE) {
      it(`"${title}", a 21 by 21 grid of cameras at seven scales from 2.4 to 4: shown whole at every scale where it fits, left out where its ink is wider than the view less 26 pixels (${vw} by ${vh})`, () => {
        const cut: string[] = []
        const wide: number[] = []
        for (const s of SCALES) {
          const got = views(s, vw, vh)
          cut.push(...got.cut)
          if (inkAt(s) > vw - 2 * MARGIN - 6) {
            wide.push(s)
            expect([s, got.shown]).toEqual([s, 0])
          } else expect([s, got.shown > 20]).toEqual([s, true]) // every scale where it fits shows it: a rule too eager by a few pixels takes it from one of them
        }
        // The same rule as the course name above, where the test carries its tag: no view cuts the name.
        expect([cut.length, ...cut.slice(0, 3)]).toEqual([0])
        // Not an empty pass: these are the scales that write it too wide, and the others showed it.
        expect(wide).toEqual([...tooWide])
      })
    }

    // The scale where the name leaves each view, to a hundredth: the last that holds it and the first that does not.
    for (const [vw, vh, last, first] of [[390, 844, 3.03, 3.04], [320, 600, 2.44, 2.45]] as const) {
      it(`in a view ${vw} wide it is whole up to ${last} pixels for each iso unit and left out from ${first} (${vw} by ${vh})`, () => {
        expect(inkAt(last)).toBeLessThanOrEqual(vw - 2 * MARGIN - 6)
        expect(inkAt(first)).toBeGreaterThan(vw - 2 * MARGIN - 6)
        const held = views(last, vw, vh)
        expect(held.shown).toBeGreaterThan(20)
        expect(held.cut).toEqual([])
        expect(views(first, vw, vh).shown).toBe(0)
      })
    }

    it('the rule takes the name from the narrow views only: at 1280 by 800 it shows whole at every one of the seven scales', () => {
      for (const s of SCALES) {
        const got = views(s, 1280, 800)
        expect([s, got.shown > 20]).toEqual([s, true])
        expect(got.cut).toEqual([])
      }
    })
  })
})
