import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue, campusDone } from './campusFixture'
import { frameCam, type Cam } from './camera'
import { fadeOf, openness } from './fade'
import { trailAt, trailTo } from './focus'
import { buildCampusLayout } from './layout'
import { visibleLabels, type ShownLabel } from './labels'
import { hitTest } from './hit'
import { project } from './iso'
import { targetCam } from './overlay'
import { PLACES } from './placeSpecs'
import { buildWorld, type Target, type World } from './world'

const VW = 1280
const VH = 760
const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const LARGE = 'ai-engineering/large-course'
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
    const slide = `${LARGE}/lecture/s1/s1-e1`
    expect(trailTo(world.targets, slide)).toEqual(['campus', 'ai-engineering', LARGE, LECTURE, slide])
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
    const slide = `${LARGE}/lecture/s1/s1-e5`
    expect(trailAt(world.targets, camOn(slide, 0.7), VW, VH)).toEqual(trailTo(world.targets, slide))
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

  it('shows the names of the classroom parts and both tests when a course opens, but not its other items', () => {
    const l = shown(camOn(LARGE))
    expect(l.filter((x) => x.level === 'room').map((x) => x.text).sort()).toEqual(['Desks', 'Final exam', 'Lecture', 'Season test', 'TA room', 'Tests', 'Whiteboard'])
    expect(l.filter((x) => x.level === 'item')).toEqual([])
    expect(l.filter((x) => x.level === 'school')).toEqual([])
  })

  it('names the tests on a phone too, where the other small parts go unnamed', () => {
    const t = world.targets.get(LARGE)!
    const cam = targetCam(t, 390, 776)
    const l = visibleLabels(world, cam, 390, 776, world.buildings.map((b) => openness(b.box, cam, 390, 776)), LARGE)
    expect(l.filter((x) => x.level === 'room').map((x) => x.text)).toContain('Tests')
  })

  it('shows item labels part by part, once that part is big on screen', () => {
    const items = (id: string) => shown(camOn(id)).filter((x) => x.level === 'item')
    const lecture = items(LECTURE)
    expect(lecture.filter((x) => x.id.startsWith(`${LARGE}/lecture/`))).toHaveLength(9)
    expect(lecture.filter((x) => x.id.startsWith(`${LARGE}/desks/`))).toEqual([])
    // One label per desk, naming its episode.
    const desks = items(DESKS)
    expect(desks.map((x) => x.text).sort()).toEqual(Array.from({ length: 9 }, (_, i) => `S1 E${i + 1}`).sort())
    expect(desks.filter((x) => x.id.startsWith(`${LARGE}/lecture/`))).toEqual([])
  })

  it('marks the focused thing', () => {
    const slide = `${LARGE}/lecture/s1/s1-e2`
    const l = shown(camOn(LECTURE), slide)
    expect(l.filter((x) => x.focus).map((x) => x.id)).toEqual([`${slide}/label`])
  })
})

// Approximate on screen box of a label: font size by level, about half an em per character.
const FONT: Record<string, number> = { school: 22, course: 19, room: 17, item: 13 }
function boxOf(l: ShownLabel) {
  const f = FONT[l.level]!
  const w = l.text.length * f * 0.5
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
  const arts = { slug: 'arts', title: 'Arts', courses: [{ slug: 'drawing', title: 'Drawing', seasons: campusCatalogue.schools[1]!.courses[0]!.seasons, prerequisites: ['algebra'] }] }
  const labelCases: [string, Catalogue][] = [
    ['3 schools', campusCatalogue],
    ['4 schools', { schools: [...campusCatalogue.schools, arts] }],
  ]
  for (const [name, cat] of labelCases) {
    it(`shows the Registrar, every amenity, school and course name at the campus frame, none overlapping (${name})`, () => {
      const w = buildWorld(cat, buildCampusLayout(cat), {}, campusDone)
      const cam = frameCam(w.targets.get('campus')!.frame, VW, VH, 1)
      const open = w.buildings.map((b) => openness(b.box, cam, VW, VH))
      const l = visibleLabels(w, cam, VW, VH, open, 'campus')
      const want = ["Registrar's Office", ...PLACES.map((p) => p.title), ...cat.schools.flatMap((s) => [s.title, ...s.courses.map((c) => c.title)])]
      expect(l.map((x) => x.text).sort()).toEqual([...want].sort())
      for (let i = 0; i < l.length; i++) {
        for (let j = i + 1; j < l.length; j++) {
          const a = boxOf(l[i]!)
          const b = boxOf(l[j]!)
          expect(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1, `${l[i]!.text} x ${l[j]!.text}`).toBe(false)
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
      ]),
      items: [],
      labels: [
        { id: 's/label', level: 'school', text: 'Long School Name', at, ref: 's', building: -1 },
        { id: 's/c/label', level: 'course', text: 'Course Name', at, ref: 's/c', building: 0 },
        { id: 's/d/label', level: 'course', text: 'Other Course', at, ref: 's/d', building: 1 },
      ],
      buildings: [],
      buildMs: 0,
    }
    const cam = frameCam({ ...frame, x: -40, y: -40, w: 100, d: 100 }, VW, VH, 1)
    const l = visibleLabels(w, cam, VW, VH, [0, 0], 'campus')
    // Three names on one anchor: the school and one course fit within a line of it; the third would float away, so it waits for a closer view.
    expect(l.map((x) => x.text).sort()).toEqual(['Course Name', 'Long School Name'])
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
