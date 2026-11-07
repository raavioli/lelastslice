import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { pickAt } from './pick'
import { compareBoxes } from './depth'
import { openness } from './fade'
import { project, screenBounds, type Box3 } from './iso'
import { buildCampusLayout } from './layout'
import { AREAS, classroomFurniture, WHITEBOARD } from './interior'
import { targetCam } from './overlay'
import { roadmapOf } from '../roadmap'
import { buildWorld, roadArrows, whiteboardLayout } from './world'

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

  it('puts each school name on its signboard and each course name on its roof', () => {
    const within = (v: number, lo: number, hi: number) => v >= lo - EPS && v <= hi + EPS
    for (const d of layout.districts) {
      const at = world.labels.find((l) => l.id === `${d.id}/label`)!.at
      const s = d.sign
      // The board is the top of the sign, over its legs.
      expect(within(at.x, s.x, s.x + s.w) && within(at.y, s.y, s.y + s.d) && within(at.z, s.z + 1, s.z + s.h), d.id).toBe(true)
    }
    for (const b of layout.buildings) {
      const at = world.labels.find((l) => l.id === `${b.id}/label`)!.at
      const roof = world.items.find((i) => i.id === `${b.id}/roof`)!.box
      expect(within(at.x, roof.x, roof.x + roof.w) && within(at.y, roof.y, roof.y + roof.d) && within(at.z, roof.z, roof.z + roof.h), b.id).toBe(true)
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
    expect([t(world, 'lecture').title, t(world, 'lecture').name]).toEqual(['Roadmap', `Roadmap: ${stops} stops, 3 done, Large Course`])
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
    expect(wb.name).toBe("Whiteboard: today's lesson, 1.4, Maths of S1 E4, Large Course")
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
    expect(wb.name).toBe('Whiteboard: every published lesson done, Large Course')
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

  it('gives every target exactly one item carrying its accessible name, and names are unique', () => {
    const primaries = new Map<string, number>()
    for (const it of world.items) if (it.primary && it.hit) primaries.set(it.hit, (primaries.get(it.hit) ?? 0) + 1)
    for (const id of world.targets.keys()) {
      if (id === 'campus') continue
      expect(primaries.get(id), id).toBe(1)
    }
    const names = [...world.targets.values()].map((t) => t.name)
    expect(new Set(names).size).toBe(names.length)
    for (const it of world.items) if (it.hit) expect(world.targets.has(it.hit), it.id).toBe(true)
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
const FZ = 0.32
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

describe('world draw list', () => {
  const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 4, 'maths/algebra': 1 }, campusDone, { folders: FOLDERS })

  // The depth sort is exact only for boxes that do not interpenetrate. An
  // overlapping pair falls back to a guess; the spike once painted a kitchen
  // floor over half its counters that way.
  for (const [label, w] of [
    ['default seasons', world],
    ['tuned seasons', tuned],
  ] as const) {
    it(`has no interpenetrating boxes (${label})`, () => {
      const bad: string[] = []
      const items = w.items
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          if (!separated(items[i]!.box, items[j]!.box)) bad.push(`${items[i]!.id} x ${items[j]!.id}`)
        }
      }
      expect(bad.slice(0, 10)).toEqual([])
    })

    it(`paints every screen overlapping pair in order (${label})`, () => {
      const items = w.items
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

  it('wobbles outlines by precomputed jitter, not a filter', () => {
    const roof = world.items.find((i) => i.fade?.part === 'roof')!
    const poly = roof.shapes.find((s) => s.kind === 'poly')!
    // A plain roof slope has four corners; jitter subdivides its long edges.
    expect(poly.kind === 'poly' && poly.pts.length / 2).toBeGreaterThan(4)
  })

  it('draws strong fountain jets', () => {
    const f = world.items.find((i) => i.id === 'fountain')!
    // The water strokes themselves (not their ink edging) are thick.
    const jets = f.shapes.filter((s) => s.kind === 'line' && s.stroke.unit === 'px' && s.stroke.color !== '#2b2b2b' && s.stroke.width >= 3)
    expect(jets.length).toBeGreaterThanOrEqual(6)
  })
})
