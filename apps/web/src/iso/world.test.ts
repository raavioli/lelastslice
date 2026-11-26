import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { pickAt } from './pick'
import { compareBoxes } from './depth'
import { openness } from './fade'
import { project, screenBounds, type Box3 } from './iso'
import { buildCampusLayout } from './layout'
import { isDoorKit } from './pieces/movers/halls'
import { isMoving } from './pieces/movers/mover'
import { ISLAND_TOP, tileAt, tileKey } from './pieces/ground/island'
import { shoreTiles } from './pieces/ground/shore'
import { EDGE } from './pieces/roads/network'
import { PLOT_LABEL } from './pieces/roads/plotMarker'
import { AREAS, classroomFurniture, WHITEBOARD } from './interior'
import { targetCam } from './overlay'
import { roadmapOf } from '../roadmap'
import { buildWorld, roadArrows, whiteboardLayout } from './world'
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

  it('puts each school name by its own island, and each course name just above its hall or just under it', () => {
    for (const d of layout.districts) {
      // On its own island, or on the water at its shore where no place on its land is clear of the roads (view.test.ts
      // checks which): within 32 world units of the island's roundabout, half the width of a slot, either way.
      const at = world.labels.find((l) => l.id === `${d.id}/label`)!.at
      expect(Math.hypot(at.x - d.island.centre.x, at.y - d.island.centre.y), `${d.id} label by its island`).toBeLessThan(32)
      expect(at.z).toBe(ISLAND_TOP)
    }
    for (const b of layout.buildings) {
      const l = world.labels.find((x) => x.id === `${b.id}/label`)!
      const at = project(l.at.x, l.at.y, l.at.z)
      const ys = world.items.filter((i) => i.id.startsWith(`${b.id}/`) && !isDoorKit(i)).flatMap((i) => i.shapes.flatMap((s) => (s.kind === 'text' || s.stroke === null ? [] : s.pts.filter((_, k) => k % 2 === 1))))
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
    expect(layout.plots).toHaveLength(8)
    for (const p of layout.plots) {
      const t = world.targets.get(p.hit)!
      expect([t.name, t.comingSoon, t.announce, t.parent]).toEqual([`New school plot ${p.n}`, true, `New school plot ${p.n}: coming soon`, 'campus'])
      // The name holds the label drawn beside the plot (WCAG 2.5.3).
      expect(t.name.toLowerCase()).toContain(PLOT_LABEL)
      expect(world.labels.find((l) => l.ref === p.hit)?.text).toBe(PLOT_LABEL)
    }
  })

  it('keeps scenery out of the tab order: boats, buses, trees, waves, buoys, signposts, docks, the lighthouse, roads, bridges, shores and the land of the hub, the sports island and the islet', () => {
    const scenery = world.items.filter((i) => /^(shore\/|waves$|island\/(hub|sports|islet)$|roads\/ground$|trunk\/|ring\/|tree\/|lighthouse|dock\/|buoy\/|plot:\d+\/signpost$|bus-|sail-boat-|row-boat-|fishing-boat-|ferry-)/.test(i.id))
    const kinds = new Set(scenery.map((i) => i.id.replace(/[-/:].*$/, '')))
    expect([...kinds].sort()).toEqual(['buoy', 'bus', 'dock', 'ferry', 'fishing', 'island', 'lighthouse', 'plot', 'ring', 'roads', 'row', 'sail', 'shore', 'tree', 'trunk', 'waves'])
    for (const it of scenery) expect([it.id, it.inert, it.hit, it.primary]).toEqual([it.id, true, undefined, undefined])
    expect(world.items.filter((i) => i.id.startsWith('bus-'))).toHaveLength(4)
    expect(world.items.filter((i) => /^(sail-boat|row-boat|fishing-boat|ferry)-/.test(i.id))).toHaveLength(10)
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

describe('every school stands on an island with a shore', () => {
  it('draws the land and the shore of each school, the land carrying the school', () => {
    expect(layout.districts.length).toBe(campusCatalogue.schools.length)
    for (const d of layout.districts) {
      const land = world.items.find((i) => i.id === `island/${d.id}`)!
      const shore = world.items.find((i) => i.id === `shore/${d.id}`)!
      expect([land.hit, land.primary, land.shapes.length]).toEqual([d.id, true, 6])
      expect([shore.inert, shore.hit, shore.shapes.length]).toEqual([true, undefined, 2])
      expect(world.items.indexOf(shore)).toBeLessThan(world.items.indexOf(land))
    }
  })

  it('draws the hub, the sports island, the islet and the eight empty plots the same way, a plot carrying its own target', () => {
    for (const isl of layout.islands) {
      const land = world.items.find((i) => i.id === `island/${isl.id}`)
      expect(land, isl.id).toBeDefined()
      expect(world.items.some((i) => i.id === `shore/${isl.id}`), isl.id).toBe(true)
      if (isl.kind === 'plot' || isl.kind === 'school') expect([land!.hit, land!.primary]).toEqual([isl.hit, true])
      else expect([land!.hit, land!.inert]).toEqual([undefined, true])
    }
    expect(layout.islands.filter((i) => i.kind === 'plot')).toHaveLength(8)
  })

  it('stands a roundabout at each school and on the sports island, a signpost and a buoy at each plot, one lighthouse and two docks', () => {
    const count = (re: RegExp) => world.items.filter((i) => re.test(i.id)).length
    // Road ground: 4 shapes for the network and 4 for each roundabout.
    expect(world.items.find((i) => i.id === 'roads/ground')!.shapes).toHaveLength(4 + 4 * (layout.districts.length + 1))
    expect([count(/^plot:\d+\/signpost$/), count(/^buoy\//), count(/^dock\//), count(/^lighthouse$/)]).toEqual([8, 8, 2, 1])
    expect(count(/\/span\/\d+\/below$/)).toBe(layout.spans.length)
    expect(layout.spans.length).toBeGreaterThan(8)
  })
})

describe('the zoom band in the draw list', () => {
  const far = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, band: 'far' })
  it('leaves every door kit out of the far band and draws one for each hall in the near band', () => {
    expect(far.items.filter(isDoorKit)).toEqual([])
    expect(world.items.filter(isDoorKit).map((i) => i.id).sort()).toEqual(layout.buildings.map((b) => `${b.id}/kit`).sort())
  })
  it('changes nothing else: the far band is the near band less its door kits', () => {
    expect(far.items.map((i) => i.id).sort()).toEqual(world.items.filter((i) => !isDoorKit(i)).map((i) => i.id).sort())
    expect([...far.targets.keys()]).toEqual([...world.targets.keys()])
  })
})

describe('motion in the draw list', () => {
  it('runs every boat and bus, and nothing else, unless the learner asks for reduced motion', () => {
    const moving = world.items.filter(isMoving).map((i) => i.id)
    expect(moving).toHaveLength(14)
    expect(moving.every((id) => /^(bus|sail-boat|row-boat|fishing-boat|ferry)-/.test(id))).toBe(true)
    const still = buildWorld(campusCatalogue, layout, {}, campusDone, { folders: FOLDERS, reducedMotion: true })
    expect(still.items.filter(isMoving)).toEqual([])
    // The still frame is the same picture: the same items in the same order.
    expect(still.items.map((i) => i.id)).toEqual(world.items.map((i) => i.id))
  })
})

describe('the sea in the draw list', () => {
  const rect = (b: Box3) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
  const boats = world.items.filter((i) => /^(sail-boat|row-boat|fishing-boat|ferry)-/.test(i.id))

  it('floats every boat, over its whole run, clear of every road and bridge, every dock and every buoy', () => {
    expect(boats).toHaveLength(10)
    const taken = [
      ...layout.network.roads.map((r) => (r.axis === 'x' ? { x0: r.from, y0: r.at - EDGE, x1: r.to, y1: r.at + EDGE } : { x0: r.at - EDGE, y0: r.from, x1: r.at + EDGE, y1: r.to })).map((r, k) => ({ id: layout.network.roads[k]!.id, ...r })),
      ...world.items.filter((i) => /^(dock|buoy)\//.test(i.id)).map((i) => ({ id: i.id, ...rect(i.box) })),
    ]
    expect(taken.length).toBeGreaterThan(14)
    for (const b of boats) {
      const r = rect(b.box)
      for (const t of taken) expect(r.x0 < t.x1 && t.x0 < r.x1 && r.y0 < t.y1 && t.y0 < r.y1, `${b.id} over ${t.id}`).toBe(false)
    }
  })

  it('floats every boat off every island tile and every shore', () => {
    const land = new Set(layout.islands.flatMap((i) => [...shoreTiles(i.tiles), ...i.tiles]))
    for (const b of boats) {
      for (let x = b.box.x; x <= b.box.x + b.box.w; x += 1) for (let y = b.box.y; y <= b.box.y + b.box.d; y += 1) expect(land.has(tileKey(...tileAt(x, y))), `${b.id} at ${x}, ${y}`).toBe(false)
    }
  })
})

describe('world draw list', () => {
  const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 4, 'maths/algebra': 1 }, campusDone, { folders: FOLDERS })

  it('paints the ground sheets first, in their own order: shores, waves, the docks behind their island, land, road ground, prerequisite roads, the plaza', () => {
    const kind = (id: string) => (id.startsWith('shore/') ? 'shore' : id === 'waves' ? 'waves' : id.startsWith('dock/') ? 'dock' : id.startsWith('island/') ? 'land' : id === 'roads/ground' ? 'ground' : id.startsWith('road:') ? 'road' : id)
    const sheets = world.items.slice(0, world.ground).map((i) => kind(i.id))
    expect(sheets.filter((k, i) => k !== sheets[i - 1])).toEqual(['shore', 'waves', 'dock', 'land', 'ground', 'road', 'plaza'])
    expect(world.ground).toBe(2 * layout.islands.length + 1 + 1 + 1 + layout.roads.length + 1)
    // A sheet lies on the water or on the island top: nothing of it stands.
    for (const it of world.items.slice(0, world.ground)) expect(it.box.z + it.box.h, it.id).toBeLessThanOrEqual(ISLAND_TOP + 0.3)
    // And nothing after them is a sheet.
    expect(world.items.slice(world.ground).filter((i) => /^(shore\/|waves$|island\/|roads\/ground$|road:|plaza$)/.test(i.id))).toEqual([])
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

  it('is a round disc of plain cream, with a dashed ring inside its edge', () => {
    const plaza = world.items.find((i) => i.id === 'plaza')!
    const disc = polys('plaza')[0]!
    expect(disc.fill).toBe('#f4e2bd') // rule: plaza-plain-cream
    expect(disc.pts.length / 2).toBeGreaterThanOrEqual(36)
    const r = offRound(disc.pts)
    expect(r.ratio).toBeCloseTo(2, 1)
    expect(r.worst).toBeLessThan(0.02)
    expect(plaza.shapes.some((sh) => sh.kind === 'line' && sh.stroke.dash !== undefined)).toBe(true)
    expect(plaza.inert).toBe(true)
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
    const lamps = world.items.filter((i) => i.id.startsWith('lamp-'))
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
