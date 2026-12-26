import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue, campusDone } from './campusFixture'
import { bandOf, frameCam, LOD_FAR, type Cam } from './camera'
import { fadeOf, openness } from './fade'
import { trailAt, trailTo } from './focus'
import { buildCampusLayout } from './layout'
import { labelPx, visibleLabels, type ShownLabel } from './labels'
import { labelsWithPlots } from './plotLabels.testing'
import iso from './iso.css?raw'
import { ISLAND_TOP } from './pieces/ground/island'
import { slotCentre } from './slots'
import { hitTest } from './hit'
import { pickAt } from './pick'
import { project, screenBounds } from './iso'
import { NAME_GAP, NAME_HALO, NAME_INK, NAME_MOVES, PLOT_INK, SCHOOL_NAME_OFF, SETTLED_S, faceOf, inkOf, nameBox, widthOf } from './names'
import { targetCam } from './overlay'
import { PLACES } from './placeSpecs'
import { buildWorld, type Target, type World } from './world'

const VW = 1280
const VH = 760
const layout = buildCampusLayout(campusCatalogue)
const LARGE = 'ai-engineering/large-course'
// Two bookmarked folders on the Large Course desk.
const world = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: { [LARGE]: [{ episode: 's1-e5', part: 'handout' }, { episode: 's1-e5', part: 'deck' }] } })
const LECTURE = `${LARGE}/room/lecture`
const DESKS = `${LARGE}/room/desks`
const TEACHER = `${LARGE}/room/teacher`
const camOn = (id: string, fill = 0.9): Cam => frameCam(world.targets.get(id)!.frame, VW, VH, fill)
const openAll = (cam: Cam) => world.buildings.map((b) => openness(b.box, cam, VW, VH))
const campus = camOn('campus', 1)

describe('roof and wall fade', () => {
  it('keeps every roof on at campus zoom and opens the building you fly into', () => {
    expect(openAll(campus).every((t) => t === 0)).toBe(true)
    const large = world.buildings.findIndex((b) => b.id === LARGE)
    const o = openAll(camOn(LARGE))
    expect(o[large]).toBe(1)
    expect(o.filter((t, i) => i !== large && t > 0)).toEqual([])
  })

  it('lifts and fades the roof first, then the front walls, and stops catching clicks', () => {
    expect(fadeOf('roof', 0)).toEqual({ opacity: 1, lift: 0, interactive: true })
    const roofOpen = fadeOf('roof', 1)
    expect(roofOpen.opacity).toBe(0)
    expect(roofOpen.lift).toBeGreaterThan(0)
    expect(roofOpen.interactive).toBe(false)
    expect(fadeOf('front', 0.3).opacity).toBe(1)
    expect(fadeOf('roof', 0.3).opacity).toBeLessThan(1)
    expect(fadeOf('front', 1)).toMatchObject({ opacity: 0, interactive: false })
  })
})

describe('breadcrumb follows the camera', () => {
  it('builds the trail to any target', () => {
    const cards = `${LARGE}/desks/s1/s1-e5/cards`
    expect(trailTo(world.targets, cards)).toEqual(['campus', 'ai-engineering', LARGE, DESKS, cards])
    expect(trailTo(world.targets, 'campus')).toEqual(['campus'])
  })

  it('names the campus, a school, a course, a room or an item, whichever fills the view', () => {
    expect(trailAt(world.targets, campus, VW, VH)).toEqual(['campus'])
    expect(trailAt(world.targets, camOn('maths'), VW, VH)).toEqual(['campus', 'maths'])
    expect(trailAt(world.targets, camOn(LARGE), VW, VH)).toEqual(['campus', 'ai-engineering', LARGE])
    expect(trailAt(world.targets, camOn(LECTURE), VW, VH)).toEqual(['campus', 'ai-engineering', LARGE, LECTURE])
    for (const part of [DESKS, TEACHER, `${LARGE}/room/whiteboard`, `${LARGE}/room/ta`]) expect(trailAt(world.targets, camOn(part), VW, VH), part).toEqual(['campus', 'ai-engineering', LARGE, part])
    const sheet = `${LARGE}/desks/s1/s1-e5/sheet`
    expect(trailAt(world.targets, camOn(sheet, 0.7), VW, VH)).toEqual(['campus', 'ai-engineering', LARGE, DESKS, sheet])
  })

  it('climbs back out after a drag to empty ground or a wheel out', () => {
    const c = camOn(LARGE)
    const dragged: Cam = { ...c, cx: c.cx + 4000 / c.s }
    expect(trailAt(world.targets, dragged, VW, VH)).toEqual(['campus'])
    const wheeled: Cam = { ...camOn(LECTURE), s: camOn(LECTURE).s / 3 }
    expect(trailAt(world.targets, wheeled, VW, VH).length).toBeLessThan(4)
  })
})

describe('label level of detail', () => {
  const shown = (cam: Cam, focus = 'campus') => visibleLabels(world, cam, VW, VH, openAll(cam), focus)

  it('shows school names at campus zoom and nothing inside buildings', () => {
    const l = shown(campus)
    expect(l.filter((x) => x.level === 'school').map((x) => x.text).sort()).toEqual(['AI Engineering', 'Mathematics', 'Sample School'])
    expect(l.filter((x) => x.level === 'room' || x.level === 'item')).toEqual([])
  })

  it('in the far band shows every school name, no "new school" and no course name; a picked plot shows its own', () => {
    expect(bandOf(campus.s)).toBe('far')
    const l = shown(campus)
    expect(l.filter((x) => x.level === 'plot')).toEqual([]) // rule: plot-name-fair-size
    expect(l.filter((x) => x.level === 'school').map((x) => x.text).sort(), 'every school name shows').toEqual(campusCatalogue.schools.map((x) => x.title).sort())
    expect(l.filter((x) => x.level === 'course').map((x) => x.text).filter((t) => !['Registrar\'s Office', ...PLACES.map((p) => p.title)].includes(t))).toEqual([])
    const plot = layout.plots[1]!.hit
    const picked = shown(campus, plot).filter((x) => x.level === 'plot')
    expect(picked.map((x) => x.focus)).toEqual([true])
  })

  it('shows "new school" only while the plot is a fair size on screen, 60 pixels wide at least and below 1.3 of the viewport, and a school name only while its island is below 0.7 of the viewport, written 12 pixels high at least', () => {
    // The camera looks at the label itself, so only the size rule decides: for a plot, one whose label has no road near it at any scale.
    const shown = (ref: string, width: number) => {
      const lab = world.labels.find((x) => x.ref === ref)!
      const p = project(lab.at.x, lab.at.y, lab.at.z)
      const w = screenBounds(world.targets.get(ref)!.frame).w
      const cam = { cx: p.x, cy: p.y, s: width / w }
      // In the far band only the picked plot shows its name, so the label's own thing is the picked one.
      return visibleLabels(world, cam, VW, VH, openAll(cam), ref).some((x) => x.id === lab.id)
    }
    // Plot 2, on slot (1, 1): no road leaves it down the screen, where its label hangs.
    const plot = layout.plots[1]!.hit
    expect(layout.plots[1]!.slot).toEqual({ i: 1, j: 1 })
    expect(screenBounds(world.targets.get(plot)!.frame).w).toBeCloseTo(112, 5)
    expect([shown(plot, 59), shown(plot, 61), shown(plot, 1.29 * VW), shown(plot, 1.31 * VW)]).toEqual([false, true, true, false])
    // A school name is 12 pixels high at 3.5 * 12 / 18 pixels for each iso unit, and stays 12 below that (LLS-163): it is left out then only where
    // it would lie across a roof or another name, so a map too small for it at 61 pixels wide still has no room, and one a little below the
    // old threshold still shows it.
    const legible = (3.5 * 12) / 18
    const wide = screenBounds(world.targets.get('maths')!.frame).w
    expect([shown('maths', 61), shown('maths', (legible - 0.01) * wide), shown('maths', (legible + 0.01) * wide), shown('maths', 0.69 * VW), shown('maths', 0.71 * VW)]).toEqual([false, true, true, true, false])
    // Flying to a plot frames it at 0.9 of the viewport at most, so its label shows there.
    expect(visibleLabels(world, camOn(plot), VW, VH, openAll(camOn(plot)), plot).some((x) => x.id === world.labels.find((l) => l.ref === plot)!.id)).toBe(true)
  })

  it('in the far band shows a civic name (the Registrar or a place) once its building is as wide on screen as its minPx, never a course name, and never one that is narrower', () => {
    const civic = world.labels.filter((l) => l.civic === true)
    expect(civic.map((l) => l.text).sort()).toEqual(["Registrar's Office", ...PLACES.map((p) => p.title)].sort())
    const widthOn = (l: (typeof civic)[number], s: number) => screenBounds(world.targets.get(l.ref)!.frame).w * s
    // The camera on the middle of the campus at 4 pixels for each iso unit, still in the far band.
    const at = (s: number): Cam => ({ cx: campus.cx, cy: campus.cy, s })
    const names = (s: number) => shown(at(s)).filter((x) => x.level === 'course').map((x) => x.text)
    expect(bandOf(4)).toBe('far')
    const got = names(4)
    expect(got.length).toBeGreaterThan(0) // rule: far-band-no-course-name
    const wide = civic.filter((l) => widthOn(l, 4) > (l.minPx ?? 50)).map((l) => l.text)
    for (const n of got) expect(wide, n).toContain(n)
    expect(got.filter((n) => !civic.some((l) => l.text === n))).toEqual([])
    // Narrower than minPx every one of them is gone: the widest civic building is 26 world units, 52 iso units across.
    // The scale just under which every building is narrower than its own minPx (minPx can differ between buildings).
    const under = Math.min(...civic.map((l) => (l.minPx ?? 50) / widthOn(l, 1))) * 0.99
    expect(names(under)).toEqual([])
    // And each name is gone below its own minPx, not only below the largest one.
    for (const l of civic) expect(names(((l.minPx ?? 50) * 0.99) / widthOn(l, 1)), `${l.text} below its own minPx`).not.toContain(l.text)
  })

  it('from the near band up (5 pixels for each iso unit) shows course and place names too, and still the school names and the plots in view', () => {
    const near: Cam = { cx: campus.cx, cy: campus.cy, s: LOD_FAR }
    expect(bandOf(near.s)).toBe('near')
    const l = shown(near)
    const names = l.filter((x) => x.level === 'course').map((x) => x.text)
    // The peninsula frame centre and size moved with the six road network, so the first two buildings named are the ones that clear roofs there.
    expect(names).toEqual(expect.arrayContaining(["Registrar's Office", 'Algebra', 'Geometry', 'Library']))
    expect(l.filter((x) => x.level === 'school').map((x) => x.text).sort()).toEqual(['AI Engineering', 'Mathematics', 'Sample School'])
    expect(l.some((x) => x.level === 'plot')).toBe(true)
    // A hair below the split the names are gone again.
    expect(shown({ ...near, s: LOD_FAR - 0.01 }).filter((x) => x.level === 'course' && !["Registrar's Office", ...PLACES.map((p) => p.title)].includes(x.text))).toEqual([])
  })

  it('shows the names of the classroom parts and both tests when a course opens, but not its other items', () => {
    const l = shown(camOn(LARGE))
    expect(l.filter((x) => x.level === 'room').map((x) => x.text).sort()).toEqual(['Final exam', 'Roadmap', 'Season test', 'TA room', 'Tests', 'Whiteboard', 'Your desk'])
    expect(l.filter((x) => x.level === 'item')).toEqual([])
    expect(l.filter((x) => x.level === 'school')).toEqual([])
  })

  it('names the tests on a phone too, where the other small parts go unnamed', () => {
    const t = world.targets.get(LARGE)!
    const cam = targetCam(t, 390, 776)
    const l = visibleLabels(world, cam, 390, 776, world.buildings.map((b) => openness(b.box, cam, 390, 776)), LARGE)
    expect(l.filter((x) => x.level === 'room').map((x) => x.text)).toContain('Tests')
  })

  it('floats no item labels over the roadmap or the desk: they carry their own text, the folders a tooltip', () => {
    for (const id of [LECTURE, DESKS]) expect(shown(camOn(id)).filter((x) => x.level === 'item'), id).toEqual([])
    expect(world.targets.get(`${LARGE}/desks/s1/s1-e5/sheet`)!.tip).toBe('1.5: Maths of S1 E5')
  })

  it('marks the focused thing', () => {
    const l = shown(camOn(LARGE), TEACHER)
    expect(l.filter((x) => x.focus).map((x) => x.id)).toEqual([`${TEACHER}/label`])
  })
})

// The box of a label on screen: its font size by level, as wide as its font writes it (`widthOf`, whose numbers
// names.width.test.ts reads from the font files). A school, course or
// place name is boxed as it is painted: its ink over and under the baseline, tail and halo included (`nameBox`,
// whose numbers names.ink.test.ts reads from the font). Every camera of these tests is in the near band or shows no
// school name where the size matters, but for the campus frame, which is far.
function boxOf(l: ShownLabel, far = false) {
  const f = l.px ?? labelPx(l.level, far)
  if (l.level === 'school' || l.level === 'course') return nameBox(l.text, l.x, l.y, f, NAME_HALO)
  // "new school" is written in the body font: its ink is that font's.
  if (l.level === 'plot') return nameBox(l.text, l.x, l.y, f, NAME_HALO, PLOT_INK, widthOf(l.text, 'body'))
  const w = widthOf(l.text, faceOf(l.level)) * f
  return { x0: l.x - w / 2, x1: l.x + w / 2, y0: l.y - f, y1: l.y }
}

describe('label placement', () => {
  for (const [name, cam] of [
    ['campus', campus],
    ['the Mathematics district', camOn('maths')],
    ['an open course', camOn(LARGE)],
    ['the lecture screen', camOn(LECTURE)],
    ['the desks', camOn(DESKS)],
    ["the teacher's desk", camOn(TEACHER)],
  ] as const) {
    it(`never overlaps two labels (${name})`, () => {
      const l = visibleLabels(world, cam, VW, VH, openAll(cam), 'campus')
      const clash: string[] = []
      for (let i = 0; i < l.length; i++) {
        for (let j = i + 1; j < l.length; j++) {
          const a = boxOf(l[i]!)
          const b = boxOf(l[j]!)
          if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) clash.push(`${l[i]!.text} x ${l[j]!.text}`)
        }
      }
      expect(clash).toEqual([])
    })
  }

  // School names sit on their signboards and course names on their roofs; where
  // two would still collide, one moves aside rather than vanishing.
  const arts = { slug: 'arts', title: 'Arts', slot: { i: -1, j: -1 }, courses: [{ slug: 'drawing', title: 'Drawing', seasons: campusCatalogue.schools[1]!.courses[0]!.seasons, prerequisites: ['algebra'] }] }
  const labelCases: [string, Catalogue][] = [
    ['3 schools', campusCatalogue],
    ['4 schools', { schools: [...campusCatalogue.schools, arts] }],
  ]
  for (const [name, cat] of labelCases) {
    it(`shows every school name and no plot at the campus frame, with the civic names that clear each other, and with the built campus in the near band the Registrar, every amenity and every course too, none overlapping (${name})`, () => {
      const w = buildWorld(cat, buildCampusLayout(cat), {}, campusDone)
      const far = frameCam(w.targets.get('campus')!.frame, VW, VH, 1)
      // The built campus (302 by 280 iso units) fills a window of 1600 by 1420 at 5 pixels for each iso unit (the frame centre and size moved with the peninsula).
      const [nw, nh] = [1600, 1420]
      const near: Cam = { cx: far.cx, cy: far.cy, s: LOD_FAR }
      const schools = cat.schools.map((s) => s.title)
      const built = ["Registrar's Office", ...PLACES.map((p) => p.title), ...cat.schools.flatMap((s) => s.courses.map((c) => c.title))]
      const civic = ["Registrar's Office", ...PLACES.map((p) => p.title)]
      for (const [cam, vw, vh, want] of [
        [far, VW, VH, [...schools]],
        [near, nw, nh, [...schools, ...built]],
      ] as const) {
        const open = w.buildings.map((b) => openness(b.box, cam, vw, vh))
        const l = visibleLabels(w, cam, vw, vh, open, 'campus')
        if (cam === far) {
          // The far band: every school name, no plot, no course name, and the civic names that clear each other.
          expect(l.filter((x) => x.level === 'school').map((x) => x.text).sort()).toEqual([...want].sort())
          expect(l.filter((x) => x.level === 'plot')).toEqual([])
          const named = l.filter((x) => x.level === 'course')
          expect(named.length, 'a civic name is drawn in the far band').toBeGreaterThan(0)
          expect(named.every((x) => civic.includes(x.text))).toBe(true)
        } else expect(l.filter((x) => x.level !== 'plot').map((x) => x.text).sort()).toEqual([...want].sort())
        for (let i = 0; i < l.length; i++) {
          for (let j = i + 1; j < l.length; j++) {
            const a = boxOf(l[i]!, cam === far)
            const b = boxOf(l[j]!, cam === far)
            expect(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1, `${l[i]!.text} x ${l[j]!.text}`).toBe(false)
          }
        }
      }
    })
  }

  it('moves a school or course name aside, within a line of its anchor, when two share a spot; one that still cannot fit is dropped', () => {
    const frame = { x: 0, y: 0, z: 0, w: 20, d: 14, h: 4 }
    const at = { x: 10, y: 7, z: 2 }
    const w: World = {
      targets: new Map<string, Target>([
        ['campus', { id: 'campus', level: 'campus', name: 'Whole campus', title: 'Campus', frame: { ...frame, w: 400, d: 400 }, parent: null }],
        ['s', { id: 's', level: 'school', name: 'School: Long School Name', title: 'Long School Name', frame, parent: 'campus' }],
        ['s/c', { id: 's/c', level: 'course', name: 'Course: Course Name', title: 'Course Name', frame, parent: 's' }],
        ['s/d', { id: 's/d', level: 'course', name: 'Course: Other Course', title: 'Other Course', frame, parent: 's' }],
        ['s/e', { id: 's/e', level: 'course', name: 'Course: Third Course', title: 'Third Course', frame, parent: 's' }],
      ]),
      items: [],
      ground: 0,
      labels: [
        { id: 's/label', level: 'school', text: 'Long School Name', at, ref: 's', building: -1 },
        { id: 's/c/label', level: 'course', text: 'Course Name', at, ref: 's/c', building: 0 },
        { id: 's/d/label', level: 'course', text: 'Other Course', at, ref: 's/d', building: 1 },
        { id: 's/e/label', level: 'course', text: 'Third Course', at, ref: 's/e', building: 2 },
      ],
      buildings: [],
      buildMs: 0,
    }
    const cam = frameCam({ ...frame, x: -40, y: -40, w: 100, d: 100 }, VW, VH, 1)
    const l = visibleLabels(w, cam, VW, VH, [0, 0, 0], 'campus')
    // Four names on one anchor: the school, one course a line above it and one a line under it, clear of the tail of its 'g'; the fourth would float away, so it waits for a closer view.
    expect(l.map((x) => x.text).sort()).toEqual(['Course Name', 'Long School Name', 'Other Course']) // rule: moved-name-clears-a-tail
    for (let i = 0; i < l.length; i++) {
      for (let j = i + 1; j < l.length; j++) {
        const a = boxOf(l[i]!)
        const b = boxOf(l[j]!)
        expect(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1, `${l[i]!.text} x ${l[j]!.text}`).toBe(false)
      }
    }
    // The school keeps its spot; the courses moved, but stayed close by.
    const p = project(at.x, at.y, at.z)
    const sx = (p.x - cam.cx) * cam.s + VW / 2
    const sy = (p.y - cam.cy) * cam.s + VH / 2
    expect(l.find((x) => x.level === 'school')).toMatchObject({ x: sx, y: sy })
    for (const x of l) expect(Math.hypot(x.x - sx, x.y - sy), x.text).toBeLessThan(120)
  })

  it('keeps the classroom names off the test papers, the whiteboard and the TA cubicle', () => {
    const cam = camOn(LARGE)
    const l = visibleLabels(world, cam, VW, VH, openAll(cam), 'campus').filter((x) => x.level === 'room')
    const things = world.items.filter((i) => i.primary && (i.id.startsWith(`${LARGE}/teacher/`) || i.hit === `${LARGE}/room/whiteboard` || i.hit === `${LARGE}/room/ta`))
    expect(things).toHaveLength(5) // the desk, its two tests, the whiteboard, the TA desk
    expect(l.length).toBe(7)
    for (const x of l) {
      const ix = (x.x - VW / 2) / cam.s + cam.cx
      const iy = (x.y - VH / 2) / cam.s + cam.cy
      expect(hitTest(things, ix, iy), x.text).toBeNull()
    }
  })
})

// The A4 look of the names (spec, "The A4 look", item 6): a school name larger than a course name, each name by its
// own thing and on no roof.
describe('names in the A4 look', () => {
  const size = (cls: string, band = '') => Number(new RegExp(`${band ? `svg\\[data-band='${band}'\\] ` : '\\.iso '}\\.${cls} \\{[^}]*font-size: (\\d+)px`).exec(iso)?.[1])

  it('writes a school name larger than a course name, in both bands, and the style sheet has the sizes the placement uses', () => {
    expect([labelPx('school', false), labelPx('school', true), labelPx('course', false), labelPx('plot', true)]).toEqual([23, 18, 16, 13])
    expect(labelPx('school', true)).toBeGreaterThan(labelPx('course', false)) // rule: school-name-larger
    expect([size('lbl-school'), size('lbl-school', 'far'), size('lbl-course'), size('lbl-plot')]).toEqual([23, 18, 16, 13])
  })

  it('writes a school name smaller in step with the map below 3.5 pixels for each iso unit, down to 12 pixels, so it is never larger against the map than where its place was settled unless the floor holds it', () => {
    expect([3.95, 3.5, 2.8, 2.4, 1.75, 1].map((s) => Math.round(labelPx('school', true, s) * 1000) / 1000)).toEqual([18, 18, 14.4, 12.343, 12, 12]) // rule: school-name-shrinks-with-the-map
    expect([2.33, 1.75, 1].map((s) => labelPx('school', true, s))).toEqual([12, 12, 12]) // rule: school-name-written-at-the-floor-at-least
    // Against the map: never more than 18 pixels at 3.5, from where the floor of 12 pixels stops holding it.
    for (const s of [2.4, 3, 3.5, 4, 4.99]) expect(labelPx('school', true, s) / s).toBeLessThanOrEqual(18 / 3.5 + 1e-9)
    // A civic name (the Registrar's Office or a place) does the same from 16 pixels, in the far band only.
    expect([5, 3.95, 3.5, 2.8, 2, 1].map((s) => Math.round(labelPx('course', true, s, true) * 1000) / 1000)).toEqual([16, 16, 16, 12.8, 12, 12]) // rule: civic-name-shrinks-with-the-map
    expect([labelPx('course', true, 1, false), labelPx('course', false, 1, true)]).toEqual([16, 16])
    // No other name changes with the scale.
    expect([labelPx('school', false, 5), labelPx('course', false, 5), labelPx('plot', true, 2), labelPx('plot', true, 1)]).toEqual([23, 16, 13, 13])
    // The label carries its size only where the style sheet's does not hold.
    const at = (s: number) => visibleLabels(world, { cx: far.cx, cy: far.cy, s }, 1280, 800, world.buildings.map(() => 0), 'campus').filter((x) => x.level === 'school').map((x) => x.px)
    expect(at(3.95)).toEqual([undefined, undefined, undefined])
    expect(at(2.8).map((v) => Math.round(v! * 10) / 10)).toEqual([14.4, 14.4, 14.4]) // rule: school-name-carries-its-size
  })

  it('outlines a name thinly: a halo of 3 pixels, where it was 4', () => {
    expect(/\.iso \.lbl \{[^}]*stroke-width: (\d+)px/.exec(iso)?.[1]).toBe('3')
  })

  const far = frameCam(world.targets.get('campus')!.frame, 1280, 800, 1)
  const hubAt = project(-30, 0, ISLAND_TOP)
  const frame = world.targets.get('campus')!.frame
  // The learner's first frame at 1280 by 800, 'far', is the built frame at 2.86 pixels for each iso unit (the full frame is 2.76); a narrower window and a phone start lower.
  const cams: [string, Cam, number, number][] = [
    ['far', far, 1280, 800],
    ['mid', { cx: far.cx, cy: far.cy, s: 5.6 }, 1280, 800],
    ['near', { cx: hubAt.x, cy: hubAt.y, s: 8.2 }, 1280, 800],
    ['1024 by 768', frameCam(frame, 1024, 768, 1), 1024, 768],
    ['a tablet, 820 by 1180', frameCam(frame, 820, 1180, 1), 820, 1180],
    ['the smallest scale a school name shows at', { cx: far.cx, cy: far.cy, s: 2.34 }, 1280, 800],
    ['a phone, 390 by 844', frameCam(frame, 390, 844, 1), 390, 844],
  ]
  // Every roof and every hall wall, as painted. Smoke, which has no outline, is not a roof.
  const roofs = world.items.filter((i) => i.id.endsWith('/roof') || /\/wall-f[xy]$/.test(i.id)).map((i) => ({ ...i, shapes: i.shapes.filter((sh) => sh.kind === 'poly' && sh.stroke !== null) }))
  expect(roofs.length).toBeGreaterThanOrEqual(3 * layout.buildings.length + 4)
  // The ground a name must not lie over, as painted: the road ground with its roundabouts and
  // every yellow prerequisite lane. Strokes count, since a lane is a wide line.
  const blocked = world.items.filter((i) => i.id === 'roads/ground' || i.id.startsWith('road:') || /\/span\/\d+\/(below|far|near)$/.test(i.id)).map((i) => ({ ...i, hit: i.id }))
  expect(blocked.length).toBeGreaterThanOrEqual(1 + layout.roads.length)
  // What of that ground a name lies over: a point every 2 pixels over its box, each asked what is painted there.
  const groundUnder = (l: ShownLabel, isFar: boolean, cam: Cam, vw: number, vh: number): string[] => {
    const b = boxOf(l, isFar)
    const hit = new Set<string>()
    for (let x = b.x0; x <= b.x1; x += 2) {
      for (let y = b.y0; y <= b.y1; y += 2) {
        const id = pickAt(blocked, cam, vw, vh, x, y, [])
        if (id) hit.add(id.startsWith('road:') ? 'a prerequisite lane' : id === 'roads/ground' ? 'a road or a roundabout' : 'a bridge')
      }
    }
    return [...hit].sort()
  }
  // Points over the box of a name: its corners, and a grid between them.
  const pointsOf = (l: ShownLabel, isFar: boolean): [number, number][] => {
    const b = boxOf(l, isFar)
    const out: [number, number][] = []
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 3; j++) out.push([b.x0 + ((b.x1 - b.x0) * i) / 8, b.y0 + ((b.y1 - b.y0) * j) / 3])
    return out
  }

  it('stands a course or place name over the middle of its building, or a whole number of quarters of its width to one side, all of its width at most, and never leans toward a chimney', () => {
    const labs = world.labels.filter((q) => q.level === 'course')
    expect(labs.length).toBeGreaterThan(4)
    const off = labs.map((lab) => {
      const box = world.targets.get(lab.ref)!.frame
      const mid = project(box.x + box.w / 2, box.y + box.d / 2, box.z).x
      // The settling works with the width of the name as Gochi Hand writes it, on a line of 3.2 iso units.
      const wide = widthOf(lab.text) * 3.2
      // A name held by its near end has its middle half its width further on.
      const at = project(lab.at.x, lab.at.y, lab.at.z).x + ((lab.side ?? 0) * wide) / 2
      return [lab.text, Math.round((at - mid) / (wide / 4) / 0.001) * 0.001 + 0] as const
    })
    const moves = [0, ...NAME_MOVES.near, ...NAME_MOVES.far]
    expect(off.filter(([, q]) => !moves.includes(q))).toEqual([]) // rule: course-name-over-middle
    // Over the middle is the rule and to one side the exception.
    expect(off.filter(([, q]) => q === 0).length).toBeGreaterThan(labs.length / 2)
  })

  // The places just above a building, as the settling sizes a name: its box for each of `moves`, in quarters of its width.
  const placesAbove = (lab: World['labels'][number], moves: number[]) => {
    const box = world.targets.get(lab.ref)!.frame
    const mid = project(box.x + box.w / 2, box.y + box.d / 2, box.z).x
    const half = (widthOf(lab.text) * 3.2) / 2
    let top = Infinity
    for (const i of world.items.filter((q) => q.hit === lab.ref || q.id.startsWith(`${lab.ref}/`))) {
      if (/\/(canopy|board|pot)/.test(i.id)) continue
      for (const sh of i.shapes) if (sh.kind !== 'text' && sh.kind !== 'image' && sh.kind !== 'area' && sh.stroke !== null) for (let k = 1; k < sh.pts.length; k += 2) top = Math.min(top, sh.pts[k]!)
    }
    // Its box is its ink, with a halo of 1.5 pixels at 5 pixels for each iso unit. A name with a tail has each place twice: as it is, and higher by the depth of the tail, 0.23 of its line of 3.2 iso units.
    const tail = (inkOf(lab.text).down - NAME_INK.down) * 3.2
    return moves.flatMap((q) => (tail > 0 ? [0, tail] : [0]).map((up) => ({ q, ...nameBox(lab.text, mid + (q * half) / 2, top - NAME_GAP - up, 3.2, NAME_HALO / 5) })))
  }
  // What stands in the way of a name's box, in iso units: a roof, blocked ground, or a name settled before it.
  const inTheWay = (lab: World['labels'][number], b: { x0: number; x1: number; y0: number; y1: number }): string => {
    const at = (x: number, y: number) => hitTest(roofs, x, y) !== null || pickAt(blocked, { cx: 0, cy: 0, s: 1 }, 0, 0, x, y, []) !== null
    for (let x = b.x0; x <= b.x1 + 1e-9; x += (b.x1 - b.x0) / 64) for (let y = b.y0; y <= b.y1 + 1e-9; y += (b.y1 - b.y0) / 8) if (at(x, y)) return 'roof or road'
    for (const o of world.labels) {
      if (o === lab) break
      if (o.level !== 'school' && o.level !== 'course') continue
      const p = project(o.at.x, o.at.y, o.at.z)
      // A school name is settled at SETTLED_S (3.5) with the halo it has at its smallest size, 12 pixels, which is at the scale SETTLED_S * 12 / 18.
      const [h, line, halo] = o.level === 'school' ? [(widthOf(o.text) * 18) / 2 / SETTLED_S, 18 / SETTLED_S, NAME_HALO / ((SETTLED_S * 12) / 18)] : [(widthOf(o.text) * 3.2) / 2, 3.2, NAME_HALO / 5]
      const t = nameBox(o.text, p.x + (o.side ?? 0) * h, o.drop ? p.y + line : p.y, line, halo)
      if (b.x0 < t.x1 && t.x0 < b.x1 && b.y0 < t.y1 && t.y0 < b.y1) return `the name ${o.text}`
    }
    return ''
  }

  it('hangs a course or place name under its building only where every near place above it is taken: over its middle, and a quarter and half its width to each side', () => {
    const under = world.labels.filter((q) => q.level === 'course' && q.drop)
    expect(under.map((q) => q.text).sort()).toEqual(['Coffee Shop', 'Geometry', 'Hang Out', 'Pizza Center', 'Second Course', 'Swimming Pool'])
    const clear: string[] = []
    for (const lab of under) for (const b of placesAbove(lab, [0, ...NAME_MOVES.near])) if (inTheWay(lab, b) === '') clear.push(`${lab.text} above, ${b.q} quarters aside`)
    expect(clear).toEqual([]) // rule: course-name-above-before-under
  })

  it('leaves Geometry and the Pizza Center their names under them, since every place above each, near or far, lies across a roof or over a road', () => {
    for (const text of ['Geometry', 'Pizza Center']) {
      const lab = world.labels.find((q) => q.text === text)!
      expect(lab.drop, text).toBe(true)
      // Each has a tail, so 9 places twice over.
      expect(placesAbove(lab, [0, ...NAME_MOVES.near, ...NAME_MOVES.far]).map((b) => inTheWay(lab, b)), text).toEqual(Array(18).fill('roof or road'))
      // And under its middle, not to one side.
      const box = world.targets.get(lab.ref)!.frame
      expect(project(lab.at.x, lab.at.y, lab.at.z).x, text).toBeCloseTo(project(box.x + box.w / 2, box.y + box.d / 2, box.z).x, 6)
    }
  })

  it('takes a far move, three quarters or all of its width aside, only where no near place above or under is clear', () => {
    const moved = world.labels.filter((q) => q.level === 'course' && q.side !== undefined)
    // The six road network of the peninsula leaves the Stadium a free near place, so only two names take a far move.
    expect(moved.map((q) => q.text).sort()).toEqual(["Registrar's Office", 'Second Course'])
    const clear: string[] = []
    for (const lab of moved) for (const b of placesAbove(lab, [0, ...NAME_MOVES.near])) if (inTheWay(lab, b) === '') clear.push(`${lab.text} above, ${b.q} quarters aside`)
    expect(clear).toEqual([]) // rule: course-name-far-moves-last
  })

  for (const [name, cam, vw, vh] of cams) {
    const isFar = bandOf(cam.s) === 'far'
    const shown = () => labelsWithPlots(world, cam, vw, vh, world.buildings.map((b) => openness(b.box, cam, vw, vh)), 'campus')
    const toIso = ([x, y]: [number, number]): [number, number] => [(x - vw / 2) / cam.s + cam.cx, (y - vh / 2) / cam.s + cam.cy]

    it(`lays no school, course or place name across a roof or a hall's wall (${name})`, () => {
      const l = shown().filter((x) => x.level === 'school' || x.level === 'course')
      // On a phone's first frame the map is small, and a school name is written at the 12 pixel floor, not left out; a civic name may show with it (LLS-163).
      // "new school" is as large against that map, and shows at the two plots of this campus.
      if (cam.s < 2.33) {
        expect(l.filter((x) => x.level === 'school').map((x) => x.text)).toContain('Mathematics')
        // The places that stand clear of the roofs and roads at that size are named, among them the Registrar's Office.
        // Founder ruling of 2026-12-24 (first frame about 1.29 on a phone): the Library's name would lie across a roof at this size and waits
        // for a closer view; the Registrar's Office now shows; both plots show their name.
        expect(l.filter((x) => x.level === 'course' && x.civic === true).map((x) => x.text)).toEqual(expect.arrayContaining(['Stadium', 'Swimming Pool']))
        expect(shown().filter((x) => x.level === 'plot').map((x) => x.id)).toEqual([1, 2].map((k) => `plot:${k}/label`))
      }
      else expect(l.length).toBeGreaterThan(2)
      const across: string[] = []
      for (const x of l) if (pointsOf(x, isFar).some((p) => hitTest(roofs, ...toIso(p)) !== null)) across.push(x.text)
      expect(across).toEqual([]) // rule: names-off-the-roofs
    })

    it(`lays no school, course or place name and no "new school" over a road, a roundabout, a bridge or a prerequisite lane (${name})`, () => {
      const l = shown().filter((x) => x.level === 'school' || x.level === 'course' || x.level === 'plot')
      // Measured cause: the near camera (hub, 8.2 pixels per iso unit) spans iso y -65.6 to 31.9, and the two plot names stand at iso y -88.7
      // (plot 1, above its rect) and 77.3 (plot 2, under its rect), outside it, because plotNameSpots anchors on the middle of the plot rect.
      expect(l.some((x) => x.level === 'plot')).toBe(name !== 'near')
      const over: string[] = []
      for (const x of l) for (const g of groundUnder(x, isFar, cam, vw, vh)) over.push(`${x.text} over ${g}`)
      expect(over).toEqual([]) // rule: names-off-the-roads
    })

    it(`stands each school name beside or under its roundabout, not on it, to its right where it fits and under it where it is written there (${name})`, () => {
      const l = shown().filter((x) => x.level === 'school')
      for (const x of l) {
        const d = layout.districts.find((q) => q.title === x.text)!
        const c = slotCentre(d.slot)
        const mid = project(c.x, c.y, ISLAND_TOP)
        // The roundabout, kerb included, is a 2 to 1 ellipse 4.9 world units in radius.
        const [rx, ry] = [4.9 * Math.SQRT2, (4.9 * Math.SQRT2) / 2]
        const on = pointsOf(x, isFar).map(toIso).some(([px, py]) => Math.hypot((px - mid.x) / rx, (py - mid.y) / ry) < 1)
        expect(on, `${x.text} on its roundabout`).toBe(false) // rule: school-name-beside-roundabout
        // Beside or under it: the name's nearer end is within 21 iso units of the roundabout's middle, at every size it is written.
        const b = boxOf(x, isFar)
        const [x0, y0] = toIso([b.x0, b.y0])
        const [x1, y1] = toIso([b.x1, b.y1])
        // A name held at the 12 pixel floor on a small map (it carries its size) may be moved up to half its width aside to a free place, as a course name is.
        const aside = x.px !== 12 ? 0 : ((widthOf(x.text, faceOf('school')) * x.px) / 2 + NAME_HALO) / cam.s
        const line = x.px !== 12 ? 0 : (x.px + 4 + 2 * NAME_HALO) / cam.s
        // On the six road network of the peninsula no road leaves (0,-64) toward +x or (-64,0) toward +y, so the under spot, which schoolNameSpots lists first, is free.
        expect(Math.min(Math.abs(x0 - mid.x), Math.abs(x1 - mid.x)), `${x.text} starts beside its roundabout`).toBeLessThan(21 + aside) // rule: side-name-keeps-its-near-end
        const q = world.labels.find((w) => w.id === x.id)!
        if (q.side === 1) {
          expect(x0 - mid.x, `${x.text} starts beside its roundabout`).toBeGreaterThan(rx)
          // A name held at the floor may also move a line up or down to a free place, and then it is not level with it.
          if (x.px !== 12) expect([y0 < mid.y, y1 > mid.y], `${x.text} level with its roundabout`).toEqual([true, true])
          else expect(Math.abs((y0 + y1) / 2 - mid.y), `${x.text} no more than a line from its roundabout`).toBeLessThanOrEqual((x.px + 4 + 2 * NAME_HALO) / cam.s + (y1 - y0) / 2)
        } else {
          expect(q.drop, `${x.text} under its roundabout`).toBe(true)
          expect(y0 - mid.y, `${x.text} below the roundabout`).toBeGreaterThan(ry)
          expect(y0 - mid.y, `${x.text} just under the roundabout`).toBeLessThan(SCHOOL_NAME_OFF + 2 + line)
        }
      }
      // Each school name was settled 20 iso units from the middle of its roundabout, to its right where its ink and halo fit between the two roads, and under it where they do not (on the peninsula the under spot is free for two of the three demo schools).
      const sides = world.labels.filter((q) => q.level === 'school').map((q) => {
        const c = slotCentre(layout.districts.find((d) => d.id === q.ref)!.slot)
        return `${q.text} ${q.side ?? (q.drop ? 'under' : 'above')} ${Math.round(project(q.at.x, q.at.y, q.at.z).x - project(c.x, c.y, ISLAND_TOP).x)}`
      })
      expect(sides.sort()).toEqual(['AI Engineering under 16', 'Mathematics 1 20', 'Sample School under -15']) // rule: school-name-beside-between-roads
    })

    if (!isFar) {
      it(`sets each course and place name just above its building, or just under it where a roof stands behind (${name})`, () => {
        const l = shown().filter((x) => x.level === 'course')
        expect(l.length).toBeGreaterThan(4)
        for (const x of l) {
          const lab = world.labels.find((q) => q.id === x.id)!
          const mine = world.items.filter((i) => i.hit === lab.ref)
          let [top, foot, x0, x1] = [Infinity, -Infinity, Infinity, -Infinity]
          for (const i of mine) {
            for (const sh of i.shapes) {
              if (sh.kind === 'text' || sh.kind === 'image' || sh.kind === 'area' || sh.stroke === null) continue
              for (let k = 0; k < sh.pts.length; k += 2) {
                top = Math.min(top, (sh.pts[k + 1]! - cam.cy) * cam.s + vh / 2)
                foot = Math.max(foot, (sh.pts[k + 1]! - cam.cy) * cam.s + vh / 2)
                x0 = Math.min(x0, (sh.pts[k]! - cam.cx) * cam.s + vw / 2)
                x1 = Math.max(x1, (sh.pts[k]! - cam.cx) * cam.s + vw / 2)
              }
            }
          }
          const f = labelPx('course', false)
          if (lab.drop) {
            // Under it: the top edge of the name is below the lowest painted point of its building, by no more than two lines.
            expect(x.y - f, `${x.text} under`).toBeGreaterThanOrEqual(foot - 0.5)
            expect(x.y - f - foot, `${x.text} just under`).toBeLessThanOrEqual(2 * (f + 4))
          } else {
            // Above it: the baseline is above the highest painted point of its building, by no more than two lines. A tail may hang
            // beside the roof, lower than its peak, but never into it: 'lays no school, course or place name across a roof' holds that.
            expect(x.y, `${x.text} above`).toBeLessThanOrEqual(top + 0.5) // rule: course-name-above-building
            expect(top - x.y, `${x.text} just above`).toBeLessThanOrEqual(2 * (f + 4))
          }
          // And it is by the building: the name's middle is between the building's sides, give or take the name's width.
          const w = widthOf(x.text) * f
          expect(x.x, `${x.text} over`).toBeGreaterThanOrEqual(x0 - w - 0.5)
          expect(x.x, `${x.text} over`).toBeLessThanOrEqual(x1 + w + 0.5)
        }
        // How many hang under is not counted here: round the plaza a road runs behind most places. The test above,
        // 'hangs a course or place name under its building only where every near place above it is taken', holds each one to account.
      })
    }

    it(`lays no name over another, in the plain view and with each plot picked in turn (${name})`, () => {
      const open = world.buildings.map((b) => openness(b.box, cam, vw, vh))
      const clash: string[] = []
      for (const focus of ['campus', ...world.labels.filter((q) => q.level === 'plot').map((q) => q.ref)]) {
        const l = visibleLabels(world, cam, vw, vh, open, focus)
        for (let i = 0; i < l.length; i++) {
          for (let j = i + 1; j < l.length; j++) {
            const [a, b] = [boxOf(l[i]!, isFar), boxOf(l[j]!, isFar)]
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) clash.push(`${l[i]!.text} x ${l[j]!.text} (${focus})`)
          }
        }
      }
      expect(clash).toEqual([])
    })
  }
})

