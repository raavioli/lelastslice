import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { pickAt } from './pick'
import { compareBoxes } from './depth'
import { openness } from './fade'
import { project, screenBounds, type Box3 } from './iso'
import type { DrawItem } from './drawlist'
import { buildCampusLayout } from './layout'
import { isDoorKit } from './pieces/movers/halls'
import { isMoving } from './pieces/movers/mover'
import { ISLAND_TOP } from './pieces/ground/island'
import { coastDistance, inside, LAND_RING, onLand, onLawn, toPairs } from './pieces/ground/land'
import { EDGE } from './pieces/roads/network'
import { PLOT_LABEL } from './pieces/roads/plotMarker'
import { breakwater } from './pieces/ground/breakwater'
import { FERRY_PIER, MARINA_PIER, pier } from './pieces/ground/pier'
import { waves } from './pieces/ground/waves'
import { placePart } from './places'
import { PAVER } from './pieces/ground/paving'
import { POND_BANK } from './pieces/ground/pond'
import { shadowRing, shadows } from './pieces/ground/shadow'
import { AREAS, classroomFurniture, WHITEBOARD } from './interior'
import { targetCam } from './overlay'
import { roadmapOf } from '../roadmap'
import { C } from './shapes'
import { assemble, buildingPart, buildWorld, campusCasters, openSea, roadArrows, whiteboardLayout } from './world'
import { inkOf, NAME_INK } from './names'

// How far a name stands over the highest point its building paints, in iso units: 0.7, or for a name with a tail that would hang into the roof, higher by the depth of the tail.
const gapsOver = (text: string) => [0.7, 0.7 + (inkOf(text).down - NAME_INK.down) * 3.2].map((v) => Math.round(v * 1000) / 1000)

const EPS = 1e-6
const separated = (a: Box3, b: Box3) =>
  a.x + a.w <= b.x + EPS ||
  b.x + b.w <= a.x + EPS ||
  a.y + a.d <= b.y + EPS ||
  b.y + b.d <= a.y + EPS ||
  a.z + a.h <= b.z + EPS ||
  b.z + b.h <= a.z + EPS

const layout = buildCampusLayout(campusCatalogue)
const LARGE = 'ai-engineering/large-course'
// Eight bookmarked folders on the Large Course desk: S1 E1 to E4, a cheat sheet and a deck each.
const FOLDERS = { [LARGE]: [1, 2, 3, 4].flatMap((e) => (['handout', 'deck'] as const).map((part) => ({ episode: `s1-e${e}`, part }))) }
const world = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS })
const texts = (w: typeof world, id: string) => w.items.find((i) => i.id === id)!.shapes.flatMap((s) => (s.kind === 'text' ? [s.text] : []))
const BASIL = '#3e7c4f'

describe('world targets', () => {
  it('keeps every target but the plots: id, level and name, unchanged by the peninsula (LLS-171 W4)', () => {
    const keep: [string, string, string][] = [
      ['ai-engineering', 'school', 'School: AI Engineering'],
      ['ai-engineering/large-course', 'course', 'Course: Large Course'],
      ['ai-engineering/large-course/desks/s1/s1-e1/cards', 'item', 'Flash cards: 1.1, lesson Maths of S1 E1, Season 1, Large Course, bookmarked, done'],
      ['ai-engineering/large-course/desks/s1/s1-e1/sheet', 'item', 'Cheat sheet: 1.1, lesson Maths of S1 E1, Season 1, Large Course, bookmarked, done'],
      ['ai-engineering/large-course/desks/s1/s1-e2/cards', 'item', 'Flash cards: 1.2, lesson Maths of S1 E2, Season 1, Large Course, bookmarked, done'],
      ['ai-engineering/large-course/desks/s1/s1-e2/sheet', 'item', 'Cheat sheet: 1.2, lesson Maths of S1 E2, Season 1, Large Course, bookmarked, done'],
      ['ai-engineering/large-course/desks/s1/s1-e3/cards', 'item', 'Flash cards: 1.3, lesson Maths of S1 E3, Season 1, Large Course, bookmarked, done'],
      ['ai-engineering/large-course/desks/s1/s1-e3/sheet', 'item', 'Cheat sheet: 1.3, lesson Maths of S1 E3, Season 1, Large Course, bookmarked, done'],
      ['ai-engineering/large-course/desks/s1/s1-e4/cards', 'item', 'Flash cards: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked'],
      ['ai-engineering/large-course/desks/s1/s1-e4/sheet', 'item', 'Cheat sheet: 1.4, lesson Maths of S1 E4, Season 1, Large Course, bookmarked'],
      ['ai-engineering/large-course/room/desks', 'room', 'Your desk: notes, reminders and bookmarks, Large Course'],
      ['ai-engineering/large-course/room/lecture', 'room', 'Roadmap: 178 stops, 3 done, seasons 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20, Large Course'],
      ['ai-engineering/large-course/room/ta', 'room', 'TA: opening soon, Large Course'],
      ['ai-engineering/large-course/room/teacher', 'room', "Teacher's desk: tests, Large Course"],
      ['ai-engineering/large-course/room/whiteboard', 'room', "Whiteboard: today's lesson, 1.4, Maths of S1 E4, Open lesson, Large Course"],
      ['ai-engineering/large-course/teacher/final', 'item', 'Final exam: Large Course'],
      ['ai-engineering/large-course/teacher/test/s1', 'item', 'Season test: Season 1, Large Course'],
      ['campus', 'campus', 'Whole campus'],
      ['coffee', 'civic', 'Coffee Shop'],
      ['hangout', 'civic', 'Hang Out'],
      ['library', 'civic', 'Library'],
      ['maths', 'school', 'School: Mathematics'],
      ['maths/algebra', 'course', 'Course: Algebra'],
      ['maths/algebra/room/desks', 'room', 'Your desk: notes, reminders and bookmarks, Algebra'],
      ['maths/algebra/room/lecture', 'room', 'Roadmap: 9 stops, 1 done, seasons 1 2 3, Algebra'],
      ['maths/algebra/room/ta', 'room', 'TA: opening soon, Algebra'],
      ['maths/algebra/room/teacher', 'room', "Teacher's desk: tests, Algebra"],
      ['maths/algebra/room/whiteboard', 'room', "Whiteboard: today's lesson, 1.2, Maths of S1 E2, Open lesson, Algebra"],
      ['maths/algebra/teacher/final', 'item', 'Final exam: Algebra'],
      ['maths/algebra/teacher/test/s1', 'item', 'Season test: Season 1, Algebra'],
      ['maths/geometry', 'course', 'Course: Geometry'],
      ['maths/geometry/room/desks', 'room', 'Your desk: notes, reminders and bookmarks, Geometry'],
      ['maths/geometry/room/lecture', 'room', 'Roadmap: 7 stops, 0 done, seasons 1 2, Geometry'],
      ['maths/geometry/room/ta', 'room', 'TA: opening soon, Geometry'],
      ['maths/geometry/room/teacher', 'room', "Teacher's desk: tests, Geometry"],
      ['maths/geometry/room/whiteboard', 'room', "Whiteboard: today's lesson, 1.1, Maths of S1 E1, Open lesson, Geometry"],
      ['maths/geometry/teacher/final', 'item', 'Final exam: Geometry'],
      ['maths/geometry/teacher/test/s1', 'item', 'Season test: Season 1, Geometry'],
      ['meditation', 'civic', 'Meditation Room'],
      ['pizza', 'civic', 'Pizza Center'],
      ['pool', 'civic', 'Swimming Pool'],
      ['registrar', 'civic', "Registrar's Office"],
      ['road:maths/algebra->ai-engineering/large-course', 'road', 'Prerequisite road: Algebra to Large Course'],
      ['road:maths/algebra->maths/geometry', 'road', 'Prerequisite road: Algebra to Geometry'],
      ['road:maths/geometry->ai-engineering/large-course', 'road', 'Prerequisite road: Geometry to Large Course'],
      ['sample', 'school', 'School: Sample School'],
      ['sample/sample-course', 'course', 'Course: Sample Course'],
      ['sample/sample-course/room/desks', 'room', 'Your desk: notes, reminders and bookmarks, Sample Course'],
      ['sample/sample-course/room/lecture', 'room', 'Roadmap: 5 stops, 0 done, seasons 1 2, Sample Course'],
      ['sample/sample-course/room/ta', 'room', 'TA: opening soon, Sample Course'],
      ['sample/sample-course/room/teacher', 'room', "Teacher's desk: tests, Sample Course"],
      ['sample/sample-course/room/whiteboard', 'room', "Whiteboard: today's lesson, 1.1, Maths of SC1 Episode 1, Open lesson, Sample Course"],
      ['sample/sample-course/teacher/final', 'item', 'Final exam: Sample Course'],
      ['sample/sample-course/teacher/test/s1', 'item', 'Season test: Season 1, Sample Course'],
      ['sample/second-course', 'course', 'Course: Second Course'],
      ['sample/second-course/room/desks', 'room', 'Your desk: notes, reminders and bookmarks, Second Course'],
      ['sample/second-course/room/lecture', 'room', 'Roadmap: 2 stops, 0 done, season 1, Second Course'],
      ['sample/second-course/room/ta', 'room', 'TA: opening soon, Second Course'],
      ['sample/second-course/room/teacher', 'room', "Teacher's desk: tests, Second Course"],
      ['sample/second-course/room/whiteboard', 'room', "Whiteboard: today's lesson, 1.1, Maths of SE1 Episode 1, Open lesson, Second Course"],
      ['sample/second-course/teacher/final', 'item', 'Final exam: Second Course'],
      ['sample/second-course/teacher/test/s1', 'item', 'Season test: Season 1, Second Course'],
      ['stadium', 'civic', 'Stadium'],
    ]
    const now = [...world.targets.values()].filter((t) => t.level !== 'plot').map((t): [string, string, string] => [t.id, t.level, t.name]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    expect(now).toEqual(keep)
  })

  it('has a target for the campus, every district, course and room', () => {
    const t = world.targets
    expect(t.get('campus')?.level).toBe('campus')
    for (const s of campusCatalogue.schools) {
      expect(t.get(s.slug)?.name).toBe(`School: ${s.title}`)
      for (const c of s.courses) {
        const id = `${s.slug}/${c.slug}`
        expect(t.get(id)?.name).toBe(`Course: ${c.title}`)
        expect(t.get(id)?.parent).toBe(s.slug)
        for (const r of AREAS) expect(t.get(`${id}/room/${r.kind}`)?.parent).toBe(id)
      }
    }
  })

  it('puts each school name by its own roundabout, and each course name just above its hall or just under it', () => {
    for (const d of layout.districts) {
      // Beside its roundabout: within 32 world units of it, half the width of a slot, either way.
      const at = world.labels.find((l) => l.id === `${d.id}/label`)!.at
      expect(Math.hypot(at.x - d.centre.x, at.y - d.centre.y), `${d.id} label by its roundabout`).toBeLessThan(32)
      expect(at.z).toBe(ISLAND_TOP)
    }
    for (const b of layout.buildings) {
      const l = world.labels.find((x) => x.id === `${b.id}/label`)!
      const at = project(l.at.x, l.at.y, l.at.z)
      const ys = world.items.filter((i) => i.id.startsWith(`${b.id}/`) && !isDoorKit(i)).flatMap((i) => i.shapes.flatMap((s) => (s.kind === 'text' || s.kind === 'image' || s.kind === 'area' || s.stroke === null ? [] : s.pts.filter((_, k) => k % 2 === 1))))
      if (l.drop) expect(at.y - Math.max(...ys), b.id).toBeCloseTo(0.7, 6)
      else expect(gapsOver(l.text), b.id).toContain(Math.round((Math.min(...ys) - at.y) * 1000) / 1000)
      // The world settled on one place for the name.
      expect(l.spots, b.id).toBeUndefined()
    }
  })

  it('announces the TA cubicle as opening soon, and says coming soon when clicked', () => {
    const ta = world.targets.get(`${LARGE}/room/ta`)!
    expect(ta.name).toBe('TA: opening soon, Large Course')
    expect(ta.comingSoon).toBe(true)
    expect(ta.opens).toEqual({ window: 'notes', ta: true })
    expect(ta.announce).toBe('TA room, Large Course: coming soon')
  })

  it('opens the Course window from the course building and the roadmap screen, and the episode pages from the desk folders', () => {
    expect(world.targets.get(LARGE)!.opens).toEqual({ window: 'course' })
    expect(world.targets.get(`${LARGE}/room/lecture`)!.opens).toEqual({ window: 'course' })
    const sheet = world.targets.get(`${LARGE}/desks/s1/s1-e4/sheet`)!
    const cards = world.targets.get(`${LARGE}/desks/s1/s1-e4/cards`)!
    expect(sheet.visit).toBe(`/course/${LARGE}/s1-e4/handout`)
    expect(cards.visit).toBe(`/course/${LARGE}/s1-e4/deck`)
    expect([sheet.opens, cards.opens]).toEqual([undefined, undefined])
    // No slides any more: the screen is one target, the roadmap.
    expect([...world.targets.keys()].filter((id) => id.startsWith(`${LARGE}/lecture/`))).toEqual([])
    // The tests on the teacher's desk have no page yet.
    expect(world.targets.get(`${LARGE}/teacher/final`)!.visit).toBeUndefined()
  })

  it('draws the stop number on each desk folder', () => {
    expect(texts(world, `${LARGE}/desks/s1/s1-e4/sheet`)).toContain('1.4')
    expect(texts(world, `${LARGE}/desks/s1/s1-e4/cards`)).toContain('1.4')
  })

  it('lays no folder on the desk without a bookmark, whatever the season', () => {
    const bare = buildWorld(campusCatalogue, layout, { [LARGE]: 2 }, campusDone)
    expect([...bare.targets.keys()].filter((id) => id.startsWith(`${LARGE}/desks/`))).toEqual([])
  })

  it('names the parts of the classroom', () => {
    const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 2 }, campusDone)
    const t = (w: typeof world, k: string) => w.targets.get(`${LARGE}/room/${k}`)!
    const stops = campusCatalogue.schools[0]!.courses[0]!.seasons.reduce((n, x) => n + x.episodes.length, 0)
    expect([t(world, 'lecture').title, t(world, 'lecture').name]).toEqual(['Roadmap', `Roadmap: ${stops} stops, 3 done, seasons 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20, Large Course`])
    expect(t(tuned, 'lecture').name).toBe(t(world, 'lecture').name) // the whole course, whatever the season
    expect(t(world, 'desks').name).toBe('Your desk: notes, reminders and bookmarks, Large Course')
    expect(t(world, 'desks').opens).toEqual({ window: 'notes' })
    expect(t(world, 'teacher').name).toBe("Teacher's desk: tests, Large Course")
    expect(t(tuned, `teacher`).name).toBe("Teacher's desk: tests, Large Course")
    expect(tuned.targets.get(`${LARGE}/teacher/test/s3`)?.parent).toBe(`${LARGE}/room/teacher`)
    expect(tuned.targets.get(`${LARGE}/teacher/final`)?.parent).toBe(`${LARGE}/room/teacher`)
  })

  it("puts today's lesson on the whiteboard: the first stop not done, opening its lecture", () => {
    // campusDone finished S1 E1 to E3.
    const wb = world.targets.get(`${LARGE}/room/whiteboard`)!
    expect(wb.name).toBe("Whiteboard: today's lesson, 1.4, Maths of S1 E4, Open lesson, Large Course")
    expect(wb.visit).toBe(`/course/${LARGE}/s1-e4/lecture`)
    expect(wb.opens).toBeUndefined()
    const board = texts(world, `${LARGE}/whiteboard/whiteboard/${classroomFurniture().findIndex((f) => f.kind === 'whiteboard')}`)
    expect(board).toEqual(expect.arrayContaining(["Today's lesson", '1.4', 'Maths of S1 E4', 'Open lesson']))
    expect(board.join(' ')).not.toMatch(/Notes|Bookmarks|Reminders/)
  })

  it('keeps every line of the longest lesson clear of the Open lesson button and on the board', () => {
    const W = WHITEBOARD
    // Board face, as whiteboardShapes draws it: y from W.y + 0.1 to W.y + W.d - 0.1, z from W.z + 0.2 to W.z + W.h - 0.1.
    const face = { u0: W.y + 0.1, u1: W.y + W.d - 0.1, z0: W.z + 0.2, z1: W.z + W.h - 0.1 }
    const lessons = ['A', 'Logarithms turn products into sums', 'Floating point numbers and the quantization of big model weights', 'Exponentiation, logarithms, differentiation, integration', 'Supercalifragilisticexpialidociousness of sums']
    for (const lesson of lessons) {
      for (const label of ['1.1', '10.12', '100.100']) {
        const l = whiteboardLayout(face, lesson.slice(0, 60), label)
        const b = l.button
        const at = `${label} ${lesson}`
        // A line reads from its start toward lower y; about half an em per character, a little under the baseline.
        const boxes = l.lines.map((t) => ({ t: t.text, u0: t.u - t.text.length * t.size * 0.55, u1: t.u, z0: t.z - 0.05, z1: t.z + t.size }))
        for (const x of boxes) {
          expect(x.u0 >= face.u0 && x.z0 >= face.z0 && x.z1 <= face.z1, `${x.t} on the board (${at})`).toBe(true)
          expect(x.u1 <= b.u0 || x.u0 >= b.u1 || x.z1 <= b.z0 || x.z0 >= b.z1, `${x.t} x button (${at})`).toBe(true)
        }
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
          const [p, q] = [boxes[i]!, boxes[j]!]
          expect(p.u1 <= q.u0 || q.u1 <= p.u0 || p.z1 <= q.z0 || q.z1 <= p.z0, `${p.t} x ${q.t} (${at})`).toBe(true)
        }
        // Every word of the lesson is on the board.
        expect(l.lines.slice(2).map((t) => t.text).join(' '), at).toBe(lesson.slice(0, 60))
      }
    }
  })

  it('says so on the whiteboard once every published lesson is done, and opens the roadmap', () => {
    const all = new Set(campusCatalogue.schools[0]!.courses[0]!.seasons.flatMap((x) => x.episodes.map((e) => `${LARGE}/${x.slug}/${e.slug}`)))
    const w = buildWorld(campusCatalogue, layout, {}, all)
    const wb = w.targets.get(`${LARGE}/room/whiteboard`)!
    expect(wb.name).toBe("Whiteboard: today's lesson, every published lesson is done, Large Course")
    expect([wb.visit, wb.opens]).toEqual([undefined, { window: 'course' }])
  })

  it('draws the roadmap on the screen: every season numbered, a stop for each, a tick on each done stop', () => {
    const screen = `${LARGE}/lecture/screen/${classroomFurniture().findIndex((f) => f.kind === 'screen')}`
    const course = campusCatalogue.schools[0]!.courses[0]!
    expect(texts(world, screen)).toEqual(['Roadmap', ...course.seasons.map((_, i) => String(i + 1))])
    const ticks = world.items.find((i) => i.id === screen)!.shapes.filter((x) => x.kind === 'line' && x.stroke.color === BASIL)
    expect(ticks).toHaveLength(3) // campusDone: S1 E1 to E3
  })

  it('draws the seasons still to come from the roadmap, after the published ones', () => {
    const course = campusCatalogue.schools[0]!.courses[0]!
    const map = roadmapOf(course)
    map.seasons.push({ number: map.seasons.length + 1, title: 'Later', room: 'the cellar', stops: [{ number: 1, title: 'T', lesson: 'L', episode: null }] })
    const w = buildWorld(campusCatalogue, layout, {}, campusDone, { roadmaps: { [LARGE]: map } })
    const screen = `${LARGE}/lecture/screen/${classroomFurniture().findIndex((f) => f.kind === 'screen')}`
    expect(texts(w, screen)).toContain(String(map.seasons.length))
    expect(w.targets.get(`${LARGE}/room/lecture`)!.name).toMatch(new RegExp(`^Roadmap: ${map.seasons.reduce((n, x) => n + x.stops.length, 0)} stops, 3 done,`))
  })

  it('has no ticket rail, recipe card room, tasting panel or dining room stage', () => {
    const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 4 }, campusDone)
    for (const w of [world, tuned]) {
      const ids = [...w.targets.keys(), ...w.items.map((i) => i.id), ...w.labels.map((l) => l.id)]
      expect(ids.filter((id) => /\/room\/(stage|tickets|cards|tasting)\b|\/(stage|tickets|tasting|cards)\/|\/ta\/closed\//.test(id)).slice(0, 5)).toEqual([])
      const words = [...[...w.targets.values()].flatMap((t) => [t.name, t.title]), ...w.labels.map((l) => l.text)]
      expect(words.filter((x) => /Score card|Ticket rail|Recipe card box|Tasting panel|Dining room stage|Course final/.test(x))).toEqual([])
    }
  })

  it('sets one desk and one chair, the same in every season', () => {
    const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 6 }, campusDone)
    for (const w of [world, tuned]) {
      const kinds = w.items.filter((i) => i.id.startsWith(`${LARGE}/desks/`) && !/\/(sheet|cards)$/.test(i.id) && !i.id.endsWith('/rug')).map((i) => i.id.split('/')[3])
      expect(kinds.sort()).toEqual(['notepad', 'sticky', 'studentchair', 'studentdesk'])
    }
  })

  it('gives every target exactly one item carrying its accessible name, the empty plots included, and names are unique', () => {
    const primaries = new Map<string, number>()
    for (const it of world.items) if (it.primary && it.hit) primaries.set(it.hit, (primaries.get(it.hit) ?? 0) + 1)
    for (const id of world.targets.keys()) {
      if (id === 'campus') continue
      expect(primaries.get(id), id).toBe(1)
    }
    const names = [...world.targets.values()].map((t) => t.name)
    expect(new Set(names).size).toBe(names.length)
    for (const it of world.items) if (it.hit) expect(world.targets.has(it.hit), it.id).toBe(true)
    expect(layout.plots).toHaveLength(2)
    for (const p of layout.plots) {
      const t = world.targets.get(p.hit)!
      expect([t.name, t.comingSoon, t.announce, t.parent]).toEqual([`New school plot ${p.n}`, true, `New school plot ${p.n}: coming soon`, 'campus'])
      // The name holds the label drawn beside the plot (WCAG 2.5.3).
      expect(t.name.toLowerCase()).toContain(PLOT_LABEL)
      expect(world.labels.find((l) => l.ref === p.hit)?.text).toBe(PLOT_LABEL)
    }
  })

  it('keeps scenery out of the tab order: boats, buses, trees, waves, buoys, signposts, piers, the breakwater, the lighthouse, roads, the coast, the crust, the quay, the lawn and the mainland', () => {
    const scenery = world.items.filter((i) => /^(coast\/|crust$|quay$|land$|breakwater\/|mainland\/|waves$|roads\/ground$|trunk\/|ring\/|tree\/|lighthouse|pier\/|buoy\/|plot:\d+\/signpost$|bus-|sail-boat-|row-boat-|fishing-boat-|ferry-)/.test(i.id))
    const kinds = new Set(scenery.map((i) => i.id.replace(/[-/:].*$/, '')))
    expect([...kinds].sort()).toEqual(['breakwater', 'buoy', 'bus', 'coast', 'crust', 'ferry', 'fishing', 'land', 'lighthouse', 'mainland', 'pier', 'plot', 'quay', 'roads', 'row', 'sail', 'tree', 'waves'])
    for (const it of scenery) expect([it.id, it.inert, it.hit, it.primary]).toEqual([it.id, true, undefined, undefined])
    expect(world.items.filter((i) => i.id.startsWith('bus-'))).toHaveLength(4)
    expect(world.items.filter((i) => /^(sail-boat|row-boat|fishing-boat|ferry)-/.test(i.id))).toHaveLength(10)
  })

  it('draws no island, shore or bridge', () => {
    const bad = world.items.filter((i) => /^(island|shore)\//.test(i.id) || /span/.test(i.id)).map((i) => i.id)
    expect(bad).toEqual([])
  })

  it('keeps the keyboard order of the ground: schools as the catalogue lists them, then plots, then prerequisite roads', () => {
    const primary = world.items.slice(0, world.ground).filter((i) => i.primary).map((i) => i.hit)
    const schools = layout.districts.map((d) => d.id)
    const plots = layout.plots.map((p) => p.hit)
    const roads = layout.roads.map((r) => r.id)
    expect(primary).toEqual([...schools, ...plots, ...roads])
  })

  it("places the Registrar's Office and every course hall on the land", () => {
    const ids = ['registrar', ...campusCatalogue.schools.flatMap((s) => s.courses.map((c) => `${s.slug}/${c.slug}`))]
    expect(ids).toHaveLength(1 + 5)
    for (const id of ids) {
      const f = world.targets.get(id)!.frame
      for (const [x, y] of [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.d], [f.x, f.y + f.d]]) expect(onLawn(x!, y!), `${id} at ${x}, ${y}`).toBe(true)
    }
  })

  it('holds each phrase painted on a named button in its name, as one unbroken run (WCAG 2.5.3)', () => {
    // The comparison axe-core 4.14.0 makes (curateTokens, isContiguousSubsequence): lower case, every
    // character that is not a letter or a digit is a gap, and the label's tokens must sit side by
    // side in the name. So "Open lesson" is not held by "open today's lesson", and "1.4" needs "1 4".
    const tokens = (t: string) => t.toLowerCase().normalize('NFKD').split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    const holds = (name: string[], label: string[]) => name.some((_, i) => label.every((word, j) => word === name[i + j]))
    expect(holds(tokens("Whiteboard: open today's lesson"), tokens('Open lesson'))).toBe(false)
    expect(holds(tokens('Roadmap: 178 stops, 0 done'), tokens('2'))).toBe(false)
    expect(holds(tokens("Whiteboard: today's lesson, 1.4, Open lesson"), tokens('Open lesson'))).toBe(true)
    const bad: string[] = []
    let painted = 0
    // Every state of a classroom: lessons to do, every lesson done, another season picked.
    const all = new Set(campusCatalogue.schools.flatMap((sc) => sc.courses.flatMap((c) => c.seasons.flatMap((x) => x.episodes.map((e) => `${sc.slug}/${c.slug}/${x.slug}/${e.slug}`)))))
    for (const w of [world, buildWorld(campusCatalogue, layout, {}, all, { folders: FOLDERS }), buildWorld(campusCatalogue, layout, { [LARGE]: 3 }, campusDone)]) {
      for (const it of w.items) {
        if (!it.primary || !it.hit) continue
        const name = w.targets.get(it.hit)!.name
        for (const sh of it.shapes) {
          if (sh.kind !== 'text') continue
          painted++
          if (!holds(tokens(name), tokens(sh.text))) bad.push(`${it.id}: "${sh.text}" is painted, the name is "${name}"`)
        }
      }
    }
    expect(painted).toBeGreaterThan(50)
    expect([...new Set(bad)].slice(0, 12)).toEqual([])
  })

  it('shows the tuned season on the teacher\'s desk in that course building only', () => {
    const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 2 }, campusDone)
    const names = [...tuned.targets.values()].map((t) => t.name)
    expect(names).toContain('Season test: Season 3, Large Course')
    expect(names.filter((n) => n.startsWith('Season test: Season 1,')).length).toBeGreaterThan(0) // other courses stay on season 1
    expect(names).not.toContain('Season test: Season 1, Large Course')
  })

  it('has a named road per prerequisite, with arrows toward the course that needs it', () => {
    for (const r of layout.roads) {
      const t = world.targets.get(r.id)
      expect(t?.level).toBe('road')
    }
    expect(world.targets.get('road:maths/algebra->ai-engineering/large-course')?.name).toBe('Prerequisite road: Algebra to Large Course')
    const arrows = roadArrows([
      [0, 0],
      [20, 0],
      [20, 12],
    ])
    expect(arrows.length).toBeGreaterThan(1)
    expect(arrows[0]!.dir).toEqual([1, 0])
    expect(arrows[arrows.length - 1]!.dir).toEqual([0, 1])
  })
})

// The map in a 1280x800 window and a 390x844 phone (overlay.test.ts SIZES),
// and the camera a flight to the course ends on.
const FZ = ISLAND_TOP + 0.32 // the classroom floor, on the island top
const SIZES: [string, number, number][] = [
  ['1280x800', 1280, 753],
  ['390x844', 390, 776],
]

describe('the classroom at the course frame', () => {
  const b = layout.buildings.find((x) => x.id === LARGE)!
  const ix = b.box.x + 0.4
  const iy = b.box.y + 0.4
  const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 6 }, campusDone, { folders: FOLDERS })

  // Sample points on a flat top (interior box) or on a +x wall face, in world coordinates.
  const topPoints = (q: { x: number; y: number; z: number; w: number; d: number; h: number }) =>
    [0.2, 0.5, 0.8].flatMap((fx) => [0.2, 0.5, 0.8].map((fy): [number, number, number] => [ix + q.x + q.w * fx, iy + q.y + q.d * fy, FZ + q.z + q.h]))
  const facePoints = (at: number, u0: number, u1: number, z0: number, z1: number) =>
    [0.15, 0.5, 0.85].flatMap((fu) => [0.2, 0.5, 0.8].map((fz): [number, number, number] => [ix + at, iy + u0 + (u1 - u0) * fu, FZ + z0 + (z1 - z0) * fz]))

  // Every point is on screen and clicking it picks `want`.
  function check(w: typeof world, vw: number, vh: number, want: string, points: [number, number, number][]) {
    const cam = targetCam(w.targets.get(LARGE)!, vw, vh)
    const open = w.buildings.map((q) => openness(q.box, cam, vw, vh))
    const bad: string[] = []
    for (const [x, y, z] of points) {
      const p = project(x, y, z)
      const px = (p.x - cam.cx) * cam.s + vw / 2
      const py = (p.y - cam.cy) * cam.s + vh / 2
      if (!(px > 0 && px < vw && py > 0 && py < vh)) bad.push(`${want} at ${px},${py} off screen`)
      const got = pickAt(w.items, cam, vw, vh, px, py, open)
      if (got !== want) bad.push(`${want} at ${px},${py} picks ${got}`)
    }
    expect(points.length).toBe(9)
    expect(bad).toEqual([])
  }

  for (const [name, vw, vh] of SIZES) {
    it(`shows the season test and the final exam in plain sight, clickable (${name})`, () => {
      for (const [w, s] of [
        [world, 's1'],
        [tuned, 's7'],
      ] as const) {
        for (const id of [`${LARGE}/teacher/test/${s}`, `${LARGE}/teacher/final`]) {
          const it = w.items.find((i) => i.id === id)!
          const q = { x: it.box.x - ix, y: it.box.y - iy, z: it.box.z - FZ, w: it.box.w, d: it.box.d, h: it.box.h }
          check(w, vw, vh, id, topPoints(q))
        }
      }
    })

    it(`keeps the TA cubicle in sight, clickable, unobscured (${name})`, () => {
      const ta = `${LARGE}/room/ta`
      expect(world.items.filter((i) => i.hit === ta && i.primary)).toHaveLength(1)
      expect(world.items.filter((i) => i.hit === ta).length).toBeGreaterThan(4)
      const at = (k: string) => classroomFurniture().find((x) => x.kind === k)!.box
      check(world, vw, vh, ta, topPoints(at('tadesk')))
      const card = at('tapartx')
      check(world, vw, vh, ta, facePoints(card.x + card.w, card.y + 0.2, card.y + card.d - 0.2, 0.3, 0.85))
    })

    it(`keeps the whiteboard in sight and clickable (${name})`, () => {
      const W = WHITEBOARD
      check(world, vw, vh, `${LARGE}/room/whiteboard`, facePoints(0.1, W.y + 0.3, W.y + W.d - 0.3, W.z + 0.3, W.z + W.h - 0.2))
    })
  }

  it('has no TA door or wall sign in the world', () => {
    expect(world.items.filter((i) => i.id.includes('tadoor'))).toEqual([])
    const texts = world.items.flatMap((i) => i.shapes.filter((s) => s.kind === 'text').map((s) => (s.kind === 'text' ? s.text : '')))
    expect(texts).not.toContain('TA: opening soon')
    expect(texts).toContain('soon') // the pinned card
  })

  it('lets every cheat sheet and flash card box be clicked at the course frame', () => {
    for (const w of [world, tuned]) {
      const cam = targetCam(w.targets.get(LARGE)!, 1280, 753)
      const open = w.buildings.map((q) => openness(q.box, cam, 1280, 753))
      const targets = [...w.targets.values()].filter((t) => t.parent === `${LARGE}/room/desks`)
      expect(targets.length).toBe(8)
      for (const t of targets) {
        const it = w.items.find((i) => i.id === t.id)!
        const p = project(it.box.x + it.box.w / 2, it.box.y + it.box.d / 2, it.box.z + it.box.h)
        expect(pickAt(w.items, cam, 1280, 753, (p.x - cam.cx) * cam.s + 640, (p.y - cam.cy) * cam.s + 753 / 2, open), t.id).toBe(t.id)
      }
    }
  })
})

describe('every school stands in a yard on the one land', () => {
  it('draws the yard of each school, carrying the school, and the ground of each plot, carrying the plot', () => {
    expect(layout.districts.length).toBe(campusCatalogue.schools.length)
    for (const d of layout.districts) {
      const yard = world.items.find((i) => i.id === `yard/${d.id}`)!
      expect([yard.hit, yard.primary, yard.shapes.length, yard.inert]).toEqual([d.id, true, 1, undefined])
    }
    for (const p of layout.plots) {
      const ground = world.items.find((i) => i.id === `plot/${p.n}`)!
      expect([ground.hit, ground.primary, ground.shapes.length, ground.inert]).toEqual([p.hit, true, 2, undefined])
    }
  })

  it('draws the land once: the lawn, the sand, the cliff, the shallows, the crust, the beach and the quay, each inert, one each', () => {
    for (const id of ['land', 'coast/shallows', 'coast/cliff', 'coast/sand', 'coast/beach', 'crust', 'quay']) {
      const it = world.items.filter((i) => i.id === id)
      expect(it, id).toHaveLength(1)
      expect([it[0]!.inert, it[0]!.hit], id).toEqual([true, undefined])
    }
  })

  it('stands a roundabout at each school and on the sports lawn, a signpost at each plot, two mouth buoys, two piers, the breakwater and one lighthouse', () => {
    const count = (re: RegExp) => world.items.filter((i) => re.test(i.id)).length
    // Road ground: 4 shapes for the network and 4 for each roundabout.
    expect(world.items.find((i) => i.id === 'roads/ground')!.shapes).toHaveLength(4 + 4 * (layout.districts.length + 1))
    expect([count(/^plot:\d+\/signpost$/), count(/^buoy\//), count(/^pier\//), count(/^breakwater\//), count(/^mainland\//), count(/^lighthouse$/)]).toEqual([2, 2, 2, 3, 3, 1])
    // The sites: the lighthouse on the tip and the two buoys of the mouth.
    const middle = (id: string) => {
      const b = world.items.find((i) => i.id === id)!.box
      return [b.x + b.w / 2, b.y + b.d / 2]
    }
    expect(middle('lighthouse')).toEqual([146, 146])
    expect(middle('buoy/mouth-tomato')).toEqual([6, 146])
    expect(middle('buoy/mouth-basil')).toEqual([29, 146])
  })
})

// What the near band alone adds of the life layer (LLS-171 slice 2, spec section 6): seats, people standing, crates, the lamps beside the walk and the quay.
const PLAZA_LAMPS = new Set(['lamp-6-6', 'lamp-6--6', 'lamp--6-6', 'lamp--6--6'])
const isLifeDetail = (it: DrawItem) => /^(seat|stander|crates|reeds|duck)\//.test(it.id) || (it.id.startsWith('lamp-') && !PLAZA_LAMPS.has(it.id)) || it.id === 'walker/10' || it.id === 'walker/11'

describe('the zoom band in the draw list', () => {
  const far = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, band: 'far' })
  it('leaves every door kit out of the far band and draws one for each hall in the near band', () => {
    expect(far.items.filter(isDoorKit)).toEqual([])
    expect(world.items.filter(isDoorKit).map((i) => i.id).sort()).toEqual(layout.buildings.map((b) => `${b.id}/kit`).sort())
  })
  it('changes nothing else: the far band is the near band less its door kits and the life detail', () => {
    expect(far.items.map((i) => i.id).sort()).toEqual(world.items.filter((i) => !isDoorKit(i) && !isLifeDetail(i)).map((i) => i.id).sort())
    expect([...far.targets.keys()]).toEqual([...world.targets.keys()])
  })
})

describe('the life layer in the zoom bands', () => {
  const far = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, band: 'far' })
  const count = (w: typeof world, prefix: string) => w.items.filter((i) => i.id.startsWith(prefix)).length

  // F1: lamps, seats, crates and the people standing are near detail, left out of the far band and never hidden.
  it('F1 leaves the life detail out of the far band', () => {
    for (const prefix of ['seat/', 'stander/', 'crates/']) expect(count(far, prefix), prefix).toBe(0)
    expect(count(far, 'lamp-')).toBe(4)
    expect(far.items.find((i) => i.id === 'walker/10')).toBeUndefined()
    expect(far.items.find((i) => i.id === 'walker/11')).toBeUndefined()
    for (const id of ['walker/10', 'walker/11']) expect(world.items.filter((i) => i.id === id), id).toHaveLength(1)
    expect([count(world, 'seat/'), count(world, 'stander/'), count(world, 'crates/'), count(world, 'lamp-')]).toEqual([7, 5, 1, 14])
    // The pond is ground in both bands; its reeds and its duck are near detail.
    expect([count(far, 'reeds/'), count(far, 'duck/'), count(far, 'pond'), count(world, 'reeds/'), count(world, 'duck/'), count(world, 'pond')]).toEqual([0, 0, 1, 3, 1, 1])
  })

  // G1: the pond is a ground sheet, painted under the footpath.
  it('G1 ranks the pond under the footpath', () => {
    const sheets = world.items.slice(0, world.ground).map((i) => i.id)
    expect(sheets.indexOf('pond')).toBeGreaterThanOrEqual(0)
    expect(sheets.indexOf('pond')).toBeLessThan(sheets.indexOf('paths'))
  })

  it('keeps the chimney and the van parked at the kitchen door in both bands', () => {
    for (const w of [far, world]) for (const id of ['smoke/chimney', 'van/kitchen', 'paths']) expect(w.items.filter((i) => i.id === id), id).toHaveLength(1)
  })

  it('keeps every life item scenery: inert, no hit, no name', () => {
    for (const it of world.items.filter((i) => /^(seat|stander|crates|van|smoke|paths|walker|scooter|gull)/.test(i.id) || (i.id.startsWith('lamp-') && !PLAZA_LAMPS.has(i.id)))) {
      expect([it.id, it.inert, it.hit, it.primary]).toEqual([it.id, true, undefined, undefined])
    }
  })
})

// Every id a mover can carry: a boat, a bus, or a piece of the life layer.
const MOVER_ID = /^(bus|sail-boat|row-boat|fishing-boat|ferry)-|^(walker|scooter|van|gull|duck)\/|^smoke\/puff-/

describe('motion in the draw list', () => {
  // F2: every mover runs unless the learner asks for reduced motion, and then none does, in either band.
  it('F2 runs every boat, bus and life mover, and nothing else, unless the learner asks for reduced motion: 32 in the far band, 35 in the near band', () => {
    const far = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, band: 'far' })
    expect(far.items.filter(isMoving)).toHaveLength(32)
    const moving = world.items.filter(isMoving).map((i) => i.id)
    expect(moving).toHaveLength(35)
    expect(moving.every((id) => MOVER_ID.test(id))).toBe(true)
    for (const band of ['far', 'near'] as const) {
      const still = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, reducedMotion: true, band })
      expect(still.items.filter(isMoving), band).toEqual([])
      // The still frame is the same picture: the same items in the same order.
      const run = band === 'far' ? far : world
      expect(still.items.map((i) => i.id)).toEqual(run.items.map((i) => i.id))
    }
  })
})

describe('the sea in the draw list', () => {
  const rect = (b: Box3) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
  const boats = world.items.filter((i) => /^(sail-boat|row-boat|fishing-boat|ferry)-/.test(i.id))

  it('floats every boat, over its whole run, clear of every road, every pier and every buoy', () => {
    expect(boats).toHaveLength(10)
    const taken = [
      ...layout.network.roads.map((r) => (r.axis === 'x' ? { x0: r.from, y0: r.at - EDGE, x1: r.to, y1: r.at + EDGE } : { x0: r.at - EDGE, y0: r.from, x1: r.at + EDGE, y1: r.to })).map((r, k) => ({ id: layout.network.roads[k]!.id, ...r })),
      ...world.items.filter((i) => /^(pier|buoy)\//.test(i.id)).map((i) => ({ id: i.id, ...rect(i.box) })),
    ]
    expect(taken).toHaveLength(6 + 2 + 2) // six roads, two piers, two mouth buoys
    for (const b of boats) {
      const r = rect(b.box)
      for (const t of taken) expect(r.x0 < t.x1 && t.x0 < r.x1 && r.y0 < t.y1 && t.y0 < r.y1, `${b.id} over ${t.id}`).toBe(false)
    }
  })

  it('calls water only what is off the land and 2 units off every coast, and 1 unit off what lies on it', () => {
    const sea = openSea([{ x0: 200, y0: 0, x1: 210, y1: 4 }])
    // From the tip of the ring, straight out: 1 unit off the coast is not water, 3 units off is.
    const tip = LAND_RING.find((p) => p.x === 160 && p.y === 160)!
    const out = (d: number): [number, number] => [tip.x + d * Math.SQRT1_2, tip.y + d * Math.SQRT1_2]
    expect([sea(...out(1)), sea(...out(3)), sea(0, 0)]).toEqual([false, true, false])
    expect([sea(250, 250), sea(205, 2), sea(205, 5), sea(205, 6)]).toEqual([true, false, false, true])
  })

  it('draws waves on open water only: off the land, 2 units off every coast, and off the piers, the arms and the buoys of the mouth', () => {
    const rects = [...pier(FERRY_PIER), ...pier(MARINA_PIER), ...breakwater().filter((i) => i.id.startsWith('breakwater/arm-'))].map((i) => rect(i.box))
    rects.push(...[6, 29].map((x) => ({ x0: x - 1.5, y0: 144.5, x1: x + 1.5, y1: 147.5 })))
    const water = (x: number, y: number) => !onLand(x, y) && coastDistance(x, y) >= 2 && !rects.some((r) => x >= r.x0 - 1 && x <= r.x1 + 1 && y >= r.y0 - 1 && y <= r.y1 + 1)
    const want = waves({ bounds: layout.sea, isWater: water })
    expect(want).toHaveLength(1)
    const got = world.items.find((i) => i.id === 'waves')!
    expect(got.shapes).toEqual(want[0]!.shapes)
    expect(got.shapes[0]).toBeDefined()
  })

  it('floats every boat off the land and 2 units off every coast', () => {
    for (const b of boats) {
      for (const [x, y] of [[b.box.x, b.box.y], [b.box.x + b.box.w, b.box.y], [b.box.x + b.box.w, b.box.y + b.box.d], [b.box.x, b.box.y + b.box.d]]) {
        expect([onLand(x!, y!), coastDistance(x!, y!) >= 2], `${b.id} at ${x}, ${y}`).toEqual([false, true])
      }
    }
  })
})

describe('world draw list', () => {
  const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 4, 'maths/algebra': 1 }, campusDone, { folders: FOLDERS })

  it('paints the ground sheets first, in their order', () => {
    const ORDER = ['coast/shallows', 'waves', 'coast/cliff', 'coast/sand', 'land', 'coast/beach', 'yard/', 'plot/', 'crust', 'quay', 'pond', 'paths', 'roads/ground', 'road:', 'plaza', 'shadows']
    const sheets = world.items.slice(0, world.ground)
    const ranks = sheets.map((i) => ORDER.findIndex((p) => i.id.startsWith(p)))
    expect(ranks.filter((r) => r < 0)).toEqual([])
    expect(ranks, 'ranks never fall').toEqual([...ranks].sort((a, b) => a - b))
    // Every sheet the world draws, once: the coast five, the lawn, the waves, a yard for each school, the plots, the crust, the quay, the pond, the footpath, the road ground, a lane for each prerequisite, the plaza, the shadows.
    expect(world.ground).toBe(1 + 1 + 1 + 1 + 1 + 1 + layout.districts.length + layout.plots.length + 1 + 1 + 1 + 1 + 1 + layout.roads.length + 1 + 1)
    // A sheet lies on the water or on the island top: nothing of it stands.
    for (const it of sheets) expect(it.box.z + it.box.h, it.id).toBeLessThanOrEqual(ISLAND_TOP + 0.3)
    // And nothing after them is a sheet.
    expect(world.items.slice(world.ground).filter((i) => /^(coast\/|land$|yard\/|plot\/|crust$|quay$|pond$|paths$|waves$|roads\/ground$|road:|plaza$|shadows$)/.test(i.id))).toEqual([])
  })

  it('refuses a ground sheet that has no place in the order', () => {
    const part = (sheets: DrawItem[]) => ({ items: [], targets: new Map<string, never>(), labels: [], sheets })
    const lost: DrawItem = { id: 'mystery', box: { x: 0, y: 0, z: 0, w: 1, d: 1, h: 0.01 }, shapes: [], inert: true }
    const parts = { campus: part([lost]), roads: part([]), civic: part([]), buildings: [], channels: [], life: [] }
    expect(() => assemble(parts, [])).toThrow(/mystery/)
    expect(() => assemble({ ...parts, campus: part([{ ...lost, id: 'quay' }]) }, [])).not.toThrow()
  })

  // The depth sort is exact only for boxes that do not interpenetrate. An
  // overlapping pair falls back to a guess; the spike once painted a kitchen
  // floor over half its counters that way. The ground sheets are not sorted:
  // they are painted first, so only what stands is checked.
  for (const [label, w] of [
    ['default seasons', world],
    ['tuned seasons', tuned],
  ] as const) {
    it(`has no interpenetrating boxes among what stands (${label})`, () => {
      const bad: string[] = []
      const items = w.items.slice(w.ground)
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          if (!separated(items[i]!.box, items[j]!.box)) bad.push(`${items[i]!.id} x ${items[j]!.id}`)
        }
      }
      expect(bad.slice(0, 10)).toEqual([])
    })

    it(`paints every screen overlapping pair of what stands in order (${label})`, () => {
      const items = w.items.slice(w.ground)
      const wrong: string[] = []
      for (let i = 0; i < items.length; i++) {
        const ri = screenBounds(items[i]!.box)
        for (let j = i + 1; j < items.length; j++) {
          const rj = screenBounds(items[j]!.box)
          if (ri.x >= rj.x + rj.w || rj.x >= ri.x + ri.w || ri.y >= rj.y + rj.h || rj.y >= ri.y + ri.h) continue
          if (compareBoxes(items[i]!.box, items[j]!.box) > 0) wrong.push(`${items[i]!.id} before ${items[j]!.id}`)
        }
      }
      expect(wrong.slice(0, 10)).toEqual([])
    })
  }

  it('marks the items that show a course channel, and nothing else', () => {
    const ch = world.items.filter((i) => i.channel !== undefined)
    expect(ch.length).toBeGreaterThan(0)
    for (const i of ch) {
      const course = layout.buildings[i.channel!]!.id
      expect(i.hit?.startsWith(`${course}/`), i.id).toBe(true)
      // The props; and the roadmap screen and the whiteboard, which change with progress and carry their room's name.
      if (i.hit === `${course}/room/lecture` || i.hit === `${course}/room/whiteboard`) expect(i.primary, i.id).toBe(true)
      else expect(world.targets.get(i.hit!)?.level, i.id).toBe('item')
    }
    // Every item level target is drawn by a channel item, and so are the screen and the whiteboard of every course.
    const items = [...world.targets.values()].filter((t) => t.level === 'item').map((t) => t.id)
    const rooms = layout.buildings.flatMap((b) => [`${b.id}/room/lecture`, `${b.id}/room/whiteboard`])
    expect(new Set(ch.map((i) => i.hit))).toEqual(new Set([...items, ...rooms]))
  })

  it('fades roofs and front walls per building', () => {
    const roofs = world.items.filter((i) => i.fade?.part === 'roof')
    expect(roofs).toHaveLength(layout.buildings.length)
    expect(world.items.some((i) => i.fade?.part === 'front')).toBe(true)
  })

  // The A4 look (spec, "The A4 look", item 2). A wobbled point is moved by a hash, so it no longer sits on the three
  // decimals the builders round to; a thing on an island is raised by ISLAND_TOP, straight up the screen.
  const UP = ISLAND_TOP * Math.sqrt(1.5)
  const round3 = (v: number) => Math.abs(v - Math.round(v * 1000) / 1000) < 1e-9
  const crisp = (i: (typeof world.items)[number]) => i.shapes.every((sh) => sh.kind === 'text' || sh.pts.every((v, k) => round3(v) || (k % 2 === 1 && round3(v + UP))))
  const civics = new Set(layout.civics.map((c) => c.id))
  const outside = world.items.filter((i) => (i.hit !== undefined && civics.has(i.hit)) || /\/(wall-f[xy]|roof|kit|slab|foot-f[xy])$/.test(i.id) || /^(plaza$|fountain$|lamp-)/.test(i.id))

  it('draws the halls, the places, the Registrar and the plaza with crisp, even outlines, and keeps the hand drawn wobble inside the classrooms', () => {
    expect(outside.length).toBeGreaterThan(100)
    expect(outside.filter((i) => !crisp(i)).map((i) => i.id)).toEqual([])
    const inside = world.items.filter((i) => /\/wall-b[xy]$/.test(i.id))
    expect(inside).toHaveLength(2 * layout.buildings.length)
    expect(inside.filter(crisp)).toEqual([])
  })

  it('hatches no face of a hall, a place, the Registrar or the plaza: an A4 face is one flat colour', () => {
    const hatched = outside.filter((i) => i.shapes.some((sh) => sh.kind === 'poly' && sh.hatch))
    expect(hatched.map((i) => i.id)).toEqual([])
  })
})

// The plaza as the A4 stills draw it (spec, "The A4 look", item 4).
describe('the plaza', () => {
  const polys = (id: string) => world.items.find((i) => i.id === id)!.shapes.flatMap((sh) => (sh.kind === 'poly' ? [sh] : []))
  // How far a ring of points is from the flat circle (a 2 to 1 ellipse on screen) around its own middle.
  const offRound = (pts: number[]) => {
    const xs = pts.filter((_, k) => k % 2 === 0)
    const ys = pts.filter((_, k) => k % 2 === 1)
    const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
    const [rx, ry] = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2]
    return { ratio: rx / ry, worst: Math.max(...xs.map((x, k) => Math.abs(Math.hypot((x - cx) / rx, (ys[k]! - cy) / ry) - 1))) }
  }

  it('is a round disc of stone flags, with a dashed ring inside its edge', () => {
    const plaza = world.items.find((i) => i.id === 'plaza')!
    const disc = polys('plaza')[0]!
    expect(disc.fill).toEqual(PAVER)
    expect(PAVER).toMatchObject({ a: '#f4e2bd' })
    expect(disc.pts.length / 2).toBeGreaterThanOrEqual(36)
    const r = offRound(disc.pts)
    expect(r.ratio).toBeCloseTo(2, 1)
    expect(r.worst).toBeLessThan(0.02)
    expect(plaza.shapes.some((sh) => sh.kind === 'line' && sh.stroke.dash !== undefined)).toBe(true)
    expect(plaza.inert).toBe(true)
  })

  it('V1 paves the plaza and the footpath with one material', () => {
    const footpath = world.items.find((i) => i.id === 'paths')!.shapes[0]!
    expect(polys('plaza')[0]!.fill).toEqual((footpath as { fill: unknown }).fill)
  })

  it('has a round fountain topped by a pizza slice, and no jets', () => {
    const f = world.items.find((i) => i.id === 'fountain')!
    expect(f.shapes.length).toBeLessThanOrEqual(8)
    const water = polys('fountain').find((p) => p.fill === '#bfe3ea')!
    expect(water).toBeDefined() // rule: fountain-round-basin
    const r = offRound(water.pts)
    expect(r.ratio).toBeCloseTo(2, 1)
    expect(r.worst).toBeLessThan(0.02)
    // The slice: a cheese triangle, point down, standing over the water, under a crust.
    const slice = polys('fountain').find((p) => p.fill === '#f2cf5b' && p.pts.length === 6)!
    expect(slice).toBeDefined() // rule: fountain-slice-on-top
    const ys = (p: { pts: number[] }) => p.pts.filter((_, k) => k % 2 === 1)
    expect(Math.min(...ys(slice))).toBeLessThan(Math.min(...ys(water)))
    expect(polys('fountain').some((p) => p.fill === '#e8c07d' && Math.max(...ys(p)) <= Math.min(...ys(slice)) + 1e-6)).toBe(true)
    expect(f.shapes.filter((sh) => sh.kind === 'line' && sh.stroke.width >= 3)).toEqual([])
    expect(f.inert).toBeUndefined()
  })

  it('has four lamp posts, each a post under a gold lantern, standing on a gold ring of the paving', () => {
    const lamps = world.items.filter((i) => PLAZA_LAMPS.has(i.id))
    expect(lamps).toHaveLength(4)
    const gold = polys('plaza').filter((p) => p.fill === '#f2cf5b')
    expect(gold).toHaveLength(1)
    for (const l of lamps) {
      expect(l.shapes.some((sh) => sh.kind === 'line'), l.id).toBe(true)
      expect(l.shapes.some((sh) => sh.kind === 'poly' && sh.fill === '#f2cf5b'), l.id).toBe(true)
      // Its foot: the middle of its box, on the island top.
      const foot = project(l.box.x + l.box.w / 2, l.box.y + l.box.d / 2, l.box.z)
      let near = 0
      for (let k = 0; k < gold[0]!.pts.length; k += 2) if (Math.hypot(gold[0]!.pts[k]! - foot.x, (gold[0]!.pts[k + 1]! - foot.y) * 2) < 2.2) near++
      expect(near, `${l.id} ring`).toBeGreaterThanOrEqual(8) // rule: lamp-on-gold-ring
    }
  })
})

describe('the hall glow wiring', () => {
  it('buildingPart lights the door wall of a hall with episodes by exactly one cheese pane, and none of a hall without', () => {
    const layout = buildCampusLayout(campusCatalogue)
    layout.buildings.forEach((b, i) => {
      const wall = `${b.id}/wall-f${b.door}`
      const lit = (tests: boolean) => buildingPart(b, i, 'far', tests).items.find((it) => it.id === wall)!.shapes.filter((s) => s.kind === 'poly' && s.fill === C.cheese)
      expect(lit(true), `${b.id} with episodes`).toHaveLength(1)
      expect(lit(false), `${b.id} without`).toHaveLength(0)
    })
  })
})

// Crossing a zoom band keeps the life layer's elements, but React re-inserts an element whose place among the shared items changes, and a
// re-inserted mover restarts its animation. This pins which movers those are, so a change to the sort shows up here (LLS-171 slice 2, reported to the founder).
describe('the life layer across the zoom bands', () => {
  it('keeps every mover but four in its place among the items both bands draw', () => {
    const layout = buildCampusLayout(campusCatalogue)
    const ids = (band: 'far' | 'near') => buildWorld(campusCatalogue, layout, {}, campusDone, { band }).items.map((i) => i.id)
    const far = ids('far')
    const near = ids('near')
    const inFar = new Set(far)
    const inNear = new Set(near)
    const sharedFar = far.filter((id) => inNear.has(id))
    const sharedNear = near.filter((id) => inFar.has(id))
    const moved = sharedFar.filter((id, i) => sharedNear[i] !== id && MOVER_ID.test(id))
    expect(moved.sort()).toEqual(['gull/3', 'walker/2', 'walker/3', 'walker/8'])
  })
})

describe('the shadows in the draw list', () => {
  const treesOf = (w: typeof world) => w.items.filter((i) => i.id.startsWith('tree/'))
  const shadowOf = (w: typeof world) => w.items.find((i) => i.id === 'shadows')!
  const points = (w: typeof world) => (shadowOf(w).shapes[0] as { pts: number[] }).pts.length / 2

  // G2: who casts, from the table of the spec.
  it('G2 throws one shadow for every hall, roofed place, house and tree, the pavilion, the lighthouse, the fountain and the parked van', () => {
    const casters = campusCasters(layout, treesOf(world))
    expect(casters).toHaveLength(119)
    const ids = casters.map((c) => c.id)
    for (const flat of ['hangout', 'pool', 'meditation']) expect(ids, flat).not.toContain(flat)
    expect(ids).toEqual(expect.arrayContaining(['registrar', 'stadium', 'library', 'pizza', 'coffee', 'pavilion', 'lighthouse', 'fountain', 'van/kitchen']))
    expect(ids).not.toContain('van/supply') // a mover casts no shadow
    // Measured 2026-12-25: 1166 on the slice's first build; 1166 after the drawn bodies fix (the Stadium's 8 point ellipse adds 2, the lighthouse's rect takes 2 away);
    // 1190 with the Stadium drawn at its bowl's 32 points (33 joined where 9 were); 1182 measured 2026-12-26 with the bowl at 24 points (LLS-184, doc-19 section 6).
    expect(points(world)).toBe(1182)
  })

  // M1: a caster is what is drawn, not the lot it stands in. Its footprint (the ring at height 0) lies inside the drawn body.
  const footOf = (c: ReturnType<typeof campusCasters>[number]) => shadowRing({ ...c, h: 0 })
  const casterOf = (id: string) => campusCasters(layout, treeItems(world)).find((c) => c.id === id)!
  const drawn = (id: string) => world.items.find((i) => i.id === id)!.box
  const within = (pts: [number, number][], b: { x: number; y: number; w: number; d: number }) => pts.every(([x, y]) => x >= b.x - 1e-6 && x <= b.x + b.w + 1e-6 && y >= b.y - 1e-6 && y <= b.y + b.d + 1e-6)
  const treeItems = (w: typeof world) => w.items.filter((i) => i.id.startsWith('tree/'))

  it('M1 casts the Pizza Center and the Coffee Shop from their drawn body, not the lot with its forecourt', () => {
    for (const id of ['pizza', 'coffee']) expect(within(footOf(casterOf(id)), drawn(`${id}/body`)), id).toBe(true)
  })

  it('M1 casts the Library from its slab and portico, not the steps of its forecourt', () => {
    expect(within(footOf(casterOf('library')), drawn('library/slab'))).toBe(true)
  })

  it('M1 casts the Stadium from its bowl as an ellipse, not the lot with its forecourt', () => {
    const c = casterOf('stadium')
    expect('rx' in c && 'ry' in c).toBe(true)
    expect(footOf(c)).toHaveLength(24) // the bowl is drawn with N = 24 in places.ts (it was 32 before the lot came down to 20 by 14)
    expect(within(footOf(c), drawn('stadium/bowl'))).toBe(true)
  })

  it('M1 keeps each caster inside its drawn body for a door on x too, as places.ts draws one for either door', () => {
    const flipped = { ...layout, civics: layout.civics.map((c) => ({ ...c, door: 'x' as const })) }
    const made = new Map(flipped.civics.map((c) => [c.id, placePart({ ...c, box: { ...c.box, z: 0 } }).items]))
    const casters = campusCasters(flipped, [])
    const bodies: [string, string][] = [['pizza', 'body'], ['coffee', 'body'], ['library', 'slab'], ['stadium', 'bowl']]
    for (const [id, part] of bodies) {
      const b = made.get(id)!.find((i) => i.id === `${id}/${part}`)!.box
      expect(within(footOf(casters.find((c) => c.id === id)!), b), id).toBe(true)
    }
  })

  it('M1 casts the Registrar from the whole lot, which its roof covers', () => {
    const roof = drawn('registrar/roof')
    expect(within(footOf(casterOf('registrar')), roof)).toBe(true)
  })

  // L7: the lighthouse shadow joins the tower's base; it does not float free of it.
  it('L7 joins the lighthouse shadow to its base', () => {
    const base = drawn('lighthouse')
    const ring = shadowRing(casterOf('lighthouse'))
    expect(ring.every(([x, y]) => onLand(x, y)), 'every point on the land, so the sheet keeps the ring').toBe(true)
    expect(ring.some(([x, y]) => x >= base.x && x <= base.x + base.w && y >= base.y && y <= base.y + base.d)).toBe(true)
  })

  // L6: no kept shadow ring reaches the pond's bank. The helper is checked on a ring that does (the control). It checks ring corners only,
  // which covers the tree blobs (round rings of 8 points) that are the casters able to reach the pond.
  it('L6 throws no shadow onto the pond bank', () => {
    const reaches = (ring: [number, number][]) => ring.some(([x, y]) => inside(toPairs(POND_BANK), x, y))
    const near = shadowRing({ id: 'beside', h: 5, rect: { x0: 100, y0: 90, x1: 112, y1: 98 } })
    expect(reaches(near)).toBe(true) // the control: a hall beside the pond would
    const kept = shadows(campusCasters(layout, treeItems(world)))[0]!
    expect(kept).toBeDefined()
    const casters = campusCasters(layout, treeItems(world)).filter((c) => shadowRing(c).every(([x, y]) => onLand(x, y)))
    expect(casters.filter((c) => reaches(shadowRing(c))).map((c) => c.id)).toEqual([])
  })

  // G3: the shadows lie over every ground sheet and under everything that stands.
  it('G3 lays the shadows over every ground and under everything that stands', () => {
    const sheets = world.items.slice(0, world.ground).map((i) => i.id)
    expect(sheets[sheets.length - 1]).toBe('shadows')
    expect(world.items.slice(world.ground).some((i) => i.id === 'shadows')).toBe(false)
  })

  // G4: the same shadows in both bands and both motion modes.
  it('G4 casts the same shadows in both bands and both motion modes', () => {
    const four = [
      world,
      buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, band: 'far' }),
      buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, reducedMotion: true }),
      buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, reducedMotion: true, band: 'far' }),
    ]
    for (const w of four.slice(1)) expect(shadowOf(w)).toEqual(shadowOf(four[0]!))
  })
})
