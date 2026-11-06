import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { pickAt } from './pick'
import { compareBoxes } from './depth'
import { openness } from './fade'
import { project, screenBounds, type Box3 } from './iso'
import { buildCampusLayout } from './layout'
import { AREAS, classroomFurniture, WHITEBOARD } from './interior'
import { targetCam } from './overlay'
import { buildWorld, roadArrows } from './world'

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
const world = buildWorld(campusCatalogue, layout, {}, campusDone)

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

  it('opens the Course window from the course building, and the episode pages from the slides and the desk folders', () => {
    expect(world.targets.get(LARGE)!.opens).toEqual({ window: 'course' })
    const sheet = world.targets.get(`${LARGE}/desks/s1/s1-e4/sheet`)!
    const cards = world.targets.get(`${LARGE}/desks/s1/s1-e4/cards`)!
    expect(sheet.visit).toBe(`/course/${LARGE}/s1-e4/handout`)
    expect(cards.visit).toBe(`/course/${LARGE}/s1-e4/deck`)
    expect([sheet.opens, cards.opens]).toEqual([undefined, undefined])
    const slide = world.targets.get(`${LARGE}/lecture/s1/s1-e4`)!
    expect([slide.opens, slide.visit]).toEqual([undefined, `/course/${LARGE}/s1-e4/lecture`])
    // The tests on the teacher's desk have no page yet.
    expect(world.targets.get(`${LARGE}/teacher/final`)!.visit).toBeUndefined()
  })

  it('draws the episode number on each desk folder', () => {
    const texts = (id: string) => world.items.find((i) => i.id === id)!.shapes.flatMap((s) => (s.kind === 'text' ? [s.text] : []))
    expect(texts(`${LARGE}/desks/s1/s1-e4/sheet`)).toContain('Ep 4')
    expect(texts(`${LARGE}/desks/s1/s1-e4/cards`)).toContain('Ep 4')
  })

  it('names the parts of the classroom, the lecture screen by the tuned season', () => {
    const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 2 }, campusDone)
    const t = (w: typeof world, k: string) => w.targets.get(`${LARGE}/room/${k}`)!
    expect([t(world, 'lecture').title, t(world, 'lecture').name]).toEqual(['Lecture', 'Lecture: Season 1, Large Course'])
    expect(t(tuned, 'lecture').name).toBe('Lecture: Season 3, Large Course')
    expect(t(world, 'desks').name).toBe('Desks, Large Course')
    expect(t(world, 'teacher').name).toBe("Teacher's desk: tests, Large Course")
    expect(t(world, 'whiteboard').name).toBe('Whiteboard: your notes, bookmarks and reminders, Large Course')
    expect(t(world, 'whiteboard').opens).toEqual({ window: 'notes' })
    expect(t(tuned, `teacher`).name).toBe("Teacher's desk: tests, Large Course")
    expect(tuned.targets.get(`${LARGE}/teacher/test/s3`)?.parent).toBe(`${LARGE}/room/teacher`)
    expect(tuned.targets.get(`${LARGE}/teacher/final`)?.parent).toBe(`${LARGE}/room/teacher`)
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

  it('sets one desk and chair per episode of the tuned season, and ticks the finished ones', () => {
    const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 6 }, campusDone)
    const desks = (w: typeof world, s: string) => w.items.filter((i) => i.id.startsWith(`${LARGE}/desks/${s}/`) && i.id.endsWith('/desk'))
    const chairs = (w: typeof world, s: string) => w.items.filter((i) => i.id.startsWith(`${LARGE}/desks/${s}/`) && i.id.endsWith('/chair'))
    expect(desks(world, 's1')).toHaveLength(9)
    expect(chairs(world, 's1')).toHaveLength(9)
    expect(desks(tuned, 's7')).toHaveLength(8)
    expect(desks(tuned, 's1')).toHaveLength(0)
    const ticked = (id: string) => world.items.find((i) => i.id === id)!.shapes.some((s) => s.kind === 'line' && s.stroke.color === '#3e7c4f')
    // campusDone finished S1 E1 to E3.
    expect([1, 2, 3, 4, 5].map((e) => ticked(`${LARGE}/desks/s1/s1-e${e}/desk`))).toEqual([true, true, true, false, false])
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

  it('shows the tuned season in every course building', () => {
    const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 2 }, campusDone)
    const names = [...tuned.targets.values()].map((t) => t.name)
    expect(names).toContain('Lecture: S3 E1, lesson Maths of S3 E1, Large Course')
    expect(names).toContain('Cheat sheet: Ep 9, lesson Maths of S3 E9, Season 3, Large Course')
    expect(names.some((n) => n.startsWith('Lecture: S1 '))).toBe(true) // other courses stay on season 1
    expect(names.some((n) => n.includes('S1') && n.endsWith('Large Course'))).toBe(false)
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
  const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 6 }, campusDone)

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
      expect(targets.length).toBeGreaterThanOrEqual(16)
      for (const t of targets) {
        const it = w.items.find((i) => i.id === t.id)!
        const p = project(it.box.x + it.box.w / 2, it.box.y + it.box.d / 2, it.box.z + it.box.h)
        expect(pickAt(w.items, cam, 1280, 753, (p.x - cam.cx) * cam.s + 640, (p.y - cam.cy) * cam.s + 753 / 2, open), t.id).toBe(t.id)
      }
    }
  })
})

describe('world draw list', () => {
  const tuned = buildWorld(campusCatalogue, layout, { [LARGE]: 4, 'maths/algebra': 1 }, campusDone)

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
      // The props, and the desks and chairs that hold them (they take the desk area's click).
      if (i.hit === `${course}/room/desks`) expect(i.primary, i.id).toBeFalsy()
      else expect(world.targets.get(i.hit!)?.level, i.id).toBe('item')
    }
    // Every item level target is drawn by a channel item.
    const items = [...world.targets.values()].filter((t) => t.level === 'item').map((t) => t.id)
    expect(new Set(ch.filter((i) => !i.hit!.endsWith('/room/desks')).map((i) => i.hit))).toEqual(new Set(items))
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
