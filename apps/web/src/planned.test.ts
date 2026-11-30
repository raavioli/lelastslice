// A planned course: its seasons list no published episode and every stop of its roadmap is still to come
// (docs/specs/classroom.md, "A planned course"; LLS-62).
import { testSeason } from './catalogue'
import { describe, expect, it } from 'vitest'
import { classroomFurniture, classroomProps, roadmapLayout, WHITEBOARD } from './iso/interior'
import { buildCampusLayout } from './iso/layout'
import { MIXED, mixedCourse, PLANNED, PLANNED_STOPS, plannedCatalogue, plannedCourse, plannedRoadmaps, TWO_OPEN, twoOpenCatalogue, twoOpenCourse } from './iso/plannedFixture'
import { C } from './iso/shapes'
import { buildWorld, whiteboardLayout } from './iso/world'
import { progressSets, roadmapOf, stopState, todayStop } from './roadmap'

const map = plannedRoadmaps['planned-course']!
const mixedMap = plannedRoadmaps['mixed-course']!
const none = { done: new Set<string>(), started: new Set<string>() }
const layout = buildCampusLayout(plannedCatalogue)
const served = { roadmaps: { [PLANNED]: map, [MIXED]: mixedMap } }
const texts = (w: ReturnType<typeof buildWorld>, id: string) => w.items.find((i) => i.id === id)!.shapes.flatMap((s) => (s.kind === 'text' ? [s.text] : []))
const board = (id: string) => `${id}/whiteboard/whiteboard/${classroomFurniture().findIndex((f) => f.kind === 'whiteboard')}`
const screen = (id: string) => `${id}/lecture/screen/${classroomFurniture().findIndex((f) => f.kind === 'screen')}`
const mixedDone = new Set(mixedCourse.seasons[0]!.episodes.map((e) => `${MIXED}/s1/${e.slug}`))

describe('a planned course: the roadmap', () => {
  it('has every stop coming, whatever the progress store holds', () => {
    // Progress that would match a stop still to come if a stop were ever looked up by its number, its place in
    // the season, its title or its lesson in place of its episode: every such id, done and started.
    const keys = (courseId: string, c: typeof plannedCourse, m: typeof map) =>
      m.seasons.flatMap((s, si) => s.stops.flatMap((stop, i) => [stop.number, i, `${si + 1}.${stop.number}`, stop.title, stop.lesson, 'null', 'undefined', ''].map((k) => `${courseId}/${c.seasons[si]!.slug}/${k}`)))
    const ids = [...keys(PLANNED, plannedCourse, map), ...keys(MIXED, mixedCourse, mixedMap)]
    const held = { done: new Set(ids), started: new Set(ids) }
    const states = (courseId: string, c: typeof plannedCourse, m: typeof map, sets: typeof held) => m.seasons.map((s, si) => s.stops.map((stop) => stopState(courseId, c, si, stop, sets)))
    expect(states(PLANNED, plannedCourse, map, held).flat()).toEqual(Array.from({ length: PLANNED_STOPS }, () => 'coming'))
    expect(states(PLANNED, plannedCourse, map, none).flat()).toEqual(Array.from({ length: PLANNED_STOPS }, () => 'coming'))
    // In the mixed course the same progress leaves the published stops open and the rest coming.
    expect(states(MIXED, mixedCourse, mixedMap, held)).toEqual([['open', 'open', 'coming'], ['coming', 'coming']])
    // The store itself, holding marks under those stop numbers and names, gives the campus nothing for either course.
    const mark = { lectureDoneAt: 't', handoutSeenAt: 't', deckDoneAt: 't' }
    const stored = Object.fromEntries([map, mixedMap].flatMap((m, ci) => m.seasons.flatMap((s) => s.stops.flatMap((stop) => (stop.episode ? [] : [String(stop.number), stop.title, 'null'].map((k) => [`${ci ? 'mixed-course' : 'planned-course'}/${k}`, mark]))))))
    const sets = progressSets(plannedCatalogue, stored)
    expect([sets.done.size, sets.started.size]).toEqual([0, 0])
    expect(buildWorld(plannedCatalogue, layout, {}, held.done, { ...served, started: held.started }).targets.get(`${PLANNED}/room/lecture`)!.name).toBe(`Roadmap: ${PLANNED_STOPS} stops, 0 done, seasons 1 2, Planned Course`)
  })
  it('offers no stop as today', () => {
    expect(todayStop(PLANNED, plannedCourse, map, new Set())).toBeNull()
  })
  it('until its roadmap arrives is its seasons with no stops, and still offers none as today', () => {
    const bare = roadmapOf(plannedCourse)
    expect(bare.seasons.map((s) => [s.title, s.stops])).toEqual([['First Room', []], ['Second Room', []]])
    expect(todayStop(PLANNED, plannedCourse, bare, new Set())).toBeNull()
  })
  it('a mixed course offers its first published stop not done, and none once those are done, never a stop to come', () => {
    expect(todayStop(MIXED, mixedCourse, mixedMap, new Set())).toEqual({ season: 0, stop: mixedMap.seasons[0]!.stops[0] })
    expect(todayStop(MIXED, mixedCourse, mixedMap, mixedDone)).toBeNull()
  })
})

describe('a planned course: the classroom', () => {
  const w = buildWorld(plannedCatalogue, layout, {}, new Set(), served)

  it('is drawn in its school, with its rooms', () => {
    expect(w.targets.get(PLANNED)?.name).toBe('Course: Planned Course')
    expect(w.targets.get(PLANNED)?.parent).toBe('planned-school')
    expect(w.targets.get(`${PLANNED}/room/teacher`)?.parent).toBe(PLANNED)
  })

  // Hide what does not exist (docs/specs/classroom.md, "A planned course", item 4).
  const tests = (courseId: string, c: typeof plannedCourse, season: number) => classroomProps(courseId, c, season, new Set(), [{ episode: 'gone', part: 'deck' }]).map((p) => p.name)
  it('has nothing on its desks: no folder, no season test and no final exam, whichever season is picked', () => {
    for (const season of [0, 1]) expect(tests(PLANNED, plannedCourse, season), `season ${season}`).toEqual([])
    const names = [...w.targets.values()].filter((t) => t.id.startsWith(`${PLANNED}/`)).map((t) => t.name)
    expect(names.filter((n) => /^(Season test|Final exam)/.test(n))).toEqual([])
  })
  it('a mixed course keeps the final exam and the season test of a published season only', () => {
    expect(tests(MIXED, mixedCourse, 0)).toEqual(['Season test: Open Room, Mixed Course', 'Final exam: Mixed Course'])
    // Its planned season has no test: held as picked, the desk shows the last published season's test in its place.
    expect(tests(MIXED, mixedCourse, 1)).toEqual(['Season test: Open Room, Mixed Course', 'Final exam: Mixed Course'])
    const names = [...w.targets.values()].filter((t) => t.id.startsWith(`${MIXED}/`)).map((t) => t.name)
    expect(names.filter((n) => /^(Season test|Final exam)/.test(n))).toEqual(['Season test: Open Room, Mixed Course', 'Final exam: Mixed Course'])
  })
  // Seasons are published in plan order, so a season index that is not published lies after the last published one.
  it('shows the last published season when the season held is not published: a later season, or a stale index', () => {
    expect([0, 1, 2, 7].map((i) => testSeason(twoOpenCourse, i))).toEqual([0, 1, 1, 1])
    expect([0, 1, 7].map((i) => testSeason(mixedCourse, i))).toEqual([0, 0, 0])
    expect([0, 1, 7].map((i) => testSeason(plannedCourse, i))).toEqual([-1, -1, -1])
    for (const held of [2, 7]) expect(tests(TWO_OPEN, twoOpenCourse, held), `season ${held}`).toEqual(['Season test: Next Room, Two Open Course', 'Final exam: Two Open Course'])
    const two = buildWorld(twoOpenCatalogue, buildCampusLayout(twoOpenCatalogue), { [TWO_OPEN]: 2 }, new Set())
    expect([...two.targets.values()].map((t) => t.name).filter((n) => /^Season test: .*Two Open Course$/.test(n))).toEqual(['Season test: Next Room, Two Open Course'])
  })

  // Hide what does not exist: with no test to hold, the teacher's desk does not say "tests", by name, label or paint.
  const desk = (id: string) => `${id}/${classroomFurniture().find((f) => f.kind === 'teacherdesk')!.id}`
  const deskLabels = (id: string) => w.labels.filter((l) => l.ref === `${id}/room/teacher`).map((l) => l.text)
  it("names the teacher's desk of a course with no episode without its tests, and paints and labels none on it", () => {
    expect(w.targets.get(`${PLANNED}/room/teacher`)!.name).toBe("Teacher's desk, Planned Course")
    expect(texts(w, desk(PLANNED))).toEqual([])
    expect(deskLabels(PLANNED)).toEqual([])
    // The desk itself is still drawn, and it still carries the name.
    expect(w.items.find((i) => i.id === desk(PLANNED))).toMatchObject({ hit: `${PLANNED}/room/teacher`, primary: true })
    const far = buildWorld(plannedCatalogue, layout, {}, new Set(), { ...served, band: 'far' })
    expect(far.targets.get(`${PLANNED}/room/teacher`)!.name).toBe("Teacher's desk, Planned Course")
  })
  it("keeps the teacher's desk of a course with any episode as it was: its name, its label and its paint say tests", () => {
    expect(w.targets.get(`${MIXED}/room/teacher`)!.name).toBe("Teacher's desk: tests, Mixed Course")
    expect(texts(w, desk(MIXED))).toEqual(['Tests'])
    expect(deskLabels(MIXED)).toEqual(['Tests'])
  })

  // The plate is the pale card the word "Tests" is painted on; the tomato trim band under the desk top is part of the desk.
  const fills = (id: string, fill: string) => w.items.find((i) => i.id === desk(id))!.shapes.filter((s) => s.kind === 'poly' && s.fill === fill).length
  it("draws no plate on the teacher's desk of a course with no episode, and one on the desk of a course with any; both keep the trim band", () => {
    expect(fills(PLANNED, C.paperLight)).toBe(0)
    expect(fills(MIXED, C.paperLight)).toBe(1)
    expect([fills(PLANNED, C.tomato), fills(MIXED, C.tomato)]).toEqual([1, 1])
  })

  it('draws every stop on the lecture screen as a bar still to come, in rooms numbered by season, and counts them in its name', () => {
    expect(w.targets.get(`${PLANNED}/room/lecture`)!.name).toBe(`Roadmap: ${PLANNED_STOPS} stops, 0 done, seasons 1 2, Planned Course`)
    expect(texts(w, screen(PLANNED))).toEqual(['Roadmap', '1', '2'])
    const l = roadmapLayout(map)
    expect(l.stops).toHaveLength(PLANNED_STOPS)
    for (const s of l.stops) expect([s.x0, s.x1, s.z0, s.z1].every(Number.isFinite) && s.x1 > s.x0).toBe(true)
  })

  it('says Coming soon on the whiteboard, with no lesson and no Open lesson button, and opens the roadmap', () => {
    const wb = w.targets.get(`${PLANNED}/room/whiteboard`)!
    expect(wb.name).toBe("Whiteboard: today's lesson, coming soon, Planned Course")
    expect([wb.visit, wb.opens]).toEqual([undefined, { window: 'course' }])
    expect(texts(w, board(PLANNED))).toEqual(["Today's lesson", 'Coming soon'])
  })

  it('says Coming soon on the whiteboard before the roadmap arrives too, and draws the screen with its empty rooms', () => {
    const bare = buildWorld(plannedCatalogue, layout, {}, new Set())
    expect(texts(bare, board(PLANNED))).toEqual(["Today's lesson", 'Coming soon'])
    expect(bare.targets.get(`${PLANNED}/room/lecture`)!.name).toBe('Roadmap: 0 stops, 0 done, seasons 1 2, Planned Course')
    expect(texts(bare, screen(PLANNED))).toEqual(['Roadmap', '1', '2'])
    // Nothing drawn is at a place that is not a number (a season with no stops divides by none).
    for (const i of bare.items.filter((x) => x.id.startsWith(PLANNED))) expect(JSON.stringify(i.shapes, (_, v) => (typeof v === 'number' && !Number.isFinite(v) ? 'NOT FINITE' : v)), i.id).not.toContain('NOT FINITE')
  })

  it('a mixed course names its first published stop on the whiteboard, and once those are done says so, not Coming soon', () => {
    expect(texts(w, board(MIXED))).toContain('Open lesson')
    expect(w.targets.get(`${MIXED}/room/whiteboard`)!.name).toBe("Whiteboard: today's lesson, 1.1, Maths of Mixed 1, Open lesson, Mixed Course")
    const after = buildWorld(plannedCatalogue, layout, {}, mixedDone, served)
    expect(texts(after, board(MIXED))).toEqual(["Today's lesson", 'Every published lesson is done'])
    expect(after.targets.get(`${MIXED}/room/whiteboard`)!.name).toBe("Whiteboard: today's lesson, every published lesson is done, Mixed Course")
  })

  it("keeps the Coming soon line on the room's whiteboard face, under the heading", () => {
    // The face of the room's own whiteboard, exactly as whiteboardShapes in world.ts draws it: the board stands on a
    // ledge 0.1 high, and its face is inset 0.1 from each edge of the board, so the face starts 0.2 above the box.
    const W = WHITEBOARD
    const LEDGE = 0.1
    const INSET = 0.1
    const face = { u0: W.y + INSET, u1: W.y + W.d - INSET, z0: W.z + LEDGE + INSET, z1: W.z + W.h - INSET }
    const l = whiteboardLayout(face, null, '', 'coming')
    expect(l.lines.map((x) => x.text)).toEqual(["Today's lesson", 'Coming soon'])
    const [head, t] = l.lines as [(typeof l.lines)[number], (typeof l.lines)[number]]
    // Text starts at u and runs towards low u, 0.55 of its size a character; z is its baseline.
    for (const x of [head, t]) {
      expect(x.u, x.text).toBeLessThanOrEqual(face.u1)
      expect(x.u - x.text.length * x.size * 0.55, x.text).toBeGreaterThanOrEqual(face.u0)
      expect(x.z, x.text).toBeGreaterThanOrEqual(face.z0)
      expect(x.z + x.size, x.text).toBeLessThanOrEqual(face.z1)
    }
    expect(t.z + t.size).toBeLessThanOrEqual(head.z)
  })
})
