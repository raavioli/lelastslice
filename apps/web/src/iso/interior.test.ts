import { describe, expect, it } from 'vitest'
import type { Course } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import * as interior from './interior'
import { AREAS, classroomFurniture, classroomProps, ID, IW, LECTURE_SCREEN as SCREEN, MAX_DESK_FOLDERS, roadmapLayout, STUDENT_CHAIR, STUDENT_DESK, TEACHER_DESK, type DeskFolder, type Furniture } from './interior'
import type { Roadmap } from '../roadmap'
import { ZS, type Box3 } from './iso'

const EPS = 1e-6
const separated = (a: Box3, b: Box3) =>
  a.x + a.w <= b.x + EPS ||
  b.x + b.w <= a.x + EPS ||
  a.y + a.d <= b.y + EPS ||
  b.y + b.d <= a.y + EPS ||
  a.z + a.h <= b.z + EPS ||
  b.z + b.h <= a.z + EPS
// Floor plans: whether two footprints share any floor.
const apart = (a: Box3, b: Box3) => a.x + a.w <= b.x + EPS || b.x + b.w <= a.x + EPS || a.y + a.d <= b.y + EPS || b.y + b.d <= a.y + EPS
const within = (a: Box3, b: Box3) => a.x >= b.x - EPS && a.y >= b.y - EPS && a.x + a.w <= b.x + b.w + EPS && a.y + a.d <= b.y + b.d + EPS
const onTop = (a: Box3, b: Box3) => within(a, b) && Math.abs(a.z - (b.z + b.h)) < EPS

const ai = campusCatalogue.schools[0]!
const large = ai.courses[0]!
const LARGE = `${ai.slug}/${large.slug}`

const withEpisodes = (n: number): Course => ({
  slug: 'c',
  title: 'C',
  seasons: [{ slug: 's1', title: 'Season 1', episodes: Array.from({ length: n }, (_, i) => ({ slug: `e${i + 1}`, title: `S1 E${i + 1}`, lesson: `Lesson ${i + 1}` })) }],
})
const area = (kind: string) => AREAS.find((a) => a.kind === kind)!

describe('the classroom', () => {
  it('is one room: the lecture front, the desks, the teacher, the whiteboard and the TA cubicle, inside the building and apart', () => {
    expect(AREAS.map((a) => [a.kind, a.title])).toEqual([
      ['lecture', 'Roadmap'],
      ['desks', 'Your desk'],
      ['teacher', "Teacher's desk"],
      ['whiteboard', 'Whiteboard'],
      ['ta', 'TA room'],
    ])
    for (const a of AREAS) {
      expect(a.frame.x >= 0 && a.frame.y >= 0 && a.frame.x + a.frame.w <= IW && a.frame.y + a.frame.d <= ID, a.kind).toBe(true)
    }
    for (let i = 0; i < AREAS.length; i++) for (let j = i + 1; j < AREAS.length; j++) expect(apart(AREAS[i]!.frame, AREAS[j]!.frame), `${AREAS[i]!.kind} x ${AREAS[j]!.kind}`).toBe(true)
  })

  it('has no ticket rail, recipe card room, tasting panel or dining room stage', () => {
    const kinds = new Set<string>(AREAS.map((a) => a.kind))
    for (const gone of ['stage', 'tickets', 'cards', 'tasting']) expect(kinds.has(gone), gone).toBe(false)
    const props = classroomProps(LARGE, large, 0, new Set(), [{ episode: 's1-e1', part: 'handout' }])
    expect(props.length).toBeGreaterThan(0)
    for (const p of props) {
      expect(['sheet', 'cards', 'seasontest', 'final'], p.id).toContain(p.kind)
      expect(p.name, p.id).not.toMatch(/Score card|Ticket rail|Recipe card box|Tasting panel|Dining room stage|Course final/)
    }
  })

  it('puts the lecture screen on the front wall, behind a low platform', () => {
    const f = classroomFurniture()
    const screen = f.filter((x) => x.kind === 'screen')
    const platform = f.filter((x) => x.kind === 'platform')
    expect(screen.map((x) => x.box)).toEqual([SCREEN])
    expect(SCREEN.y).toBe(0) // against the front wall
    expect(platform).toHaveLength(1)
    expect(platform[0]!.box.h).toBeLessThan(0.4)
    expect(platform[0]!.box.y).toBe(0)
  })
})

const furniture = classroomFurniture()
const piece = (kind: string) => furniture.filter((x) => x.kind === kind)
const folderList = (n: number, c: Course = withEpisodes(12)): DeskFolder[] =>
  Array.from({ length: n }, (_, i) => ({ episode: c.seasons[0]!.episodes[Math.floor(i / 2)]!.slug, part: i % 2 ? 'deck' : 'handout' }))
const foldersOn = (n: number) => classroomProps('x/c', withEpisodes(12), 0, new Set(), folderList(n)).filter((p) => p.kind === 'sheet' || p.kind === 'cards')

describe('the desk: the learner\'s own, one of it', () => {
  it('is one desk and its chair, in the desk area, off the walls, facing the front', () => {
    expect(piece('studentdesk').map((x) => x.box)).toEqual([STUDENT_DESK])
    expect(piece('studentchair').map((x) => x.box)).toEqual([STUDENT_CHAIR])
    for (const b of [STUDENT_DESK, STUDENT_CHAIR]) {
      expect(within(b, area('desks').frame)).toBe(true)
      expect(b.x > 0 && b.y > 0 && b.x + b.w < IW && b.y + b.d < ID).toBe(true)
    }
    expect(STUDENT_DESK.w).toBeGreaterThan(STUDENT_DESK.d)
    expect(STUDENT_DESK.y).toBeGreaterThan(SCREEN.y + SCREEN.d)
    expect(STUDENT_CHAIR.y).toBeGreaterThanOrEqual(STUDENT_DESK.y + STUDENT_DESK.d)
    expect(Math.abs(STUDENT_CHAIR.x + STUDENT_CHAIR.w / 2 - (STUDENT_DESK.x + STUDENT_DESK.w / 2))).toBeLessThan(EPS)
    for (const x of furniture.filter((f) => f.area !== 'desks')) {
      expect(apart(STUDENT_DESK, x.box) && apart(STUDENT_CHAIR, x.box), x.kind).toBe(true)
    }
  })

  it('carries a notepad for the notes and a sticky note for the reminders', () => {
    for (const k of ['notepad', 'sticky']) {
      expect(piece(k), k).toHaveLength(1)
      expect(onTop(piece(k)[0]!.box, STUDENT_DESK), k).toBe(true)
      expect(piece(k)[0]!.area).toBe('desks')
    }
  })

  it('holds no folder until the learner bookmarks one: the current season is not laid out on it', () => {
    expect(foldersOn(0)).toEqual([])
  })

  it(`lays one folder per bookmark, in the order they were made, at most ${MAX_DESK_FOLDERS}`, () => {
    for (const n of [1, 3, MAX_DESK_FOLDERS, MAX_DESK_FOLDERS + 3]) {
      const props = foldersOn(n)
      const want = folderList(Math.min(n, MAX_DESK_FOLDERS))
      expect(props.map((p) => [p.slug, p.kind === 'sheet' ? 'handout' : 'deck']), `${n}`).toEqual(want.map((f) => [f.episode, f.part]))
      for (const p of props) {
        expect(p.area).toBe('desks')
        expect(onTop(p.box, STUDENT_DESK), p.id).toBe(true)
        for (const k of ['notepad', 'sticky']) expect(separated(p.box, piece(k)[0]!.box), `${p.id} x ${k}`).toBe(true)
      }
      for (let i = 0; i < props.length; i++) for (let j = i + 1; j < props.length; j++) expect(separated(props[i]!.box, props[j]!.box), `${i} x ${j}`).toBe(true)
    }
  })

  it('labels each folder with its stop number and gives it a tip naming the lesson, and nothing else', () => {
    const props = classroomProps(LARGE, large, 0, new Set(), [{ episode: large.seasons[3]!.episodes[1]!.slug, part: 'deck' }])
    const [folder] = props.filter((p) => p.kind === 'cards')
    expect(folder!.label).toBe('4.2')
    expect(folder!.tip).toBe('4.2: Maths of S4 E2')
    expect(folder!.name).toBe(`Flash cards: 4.2, lesson Maths of S4 E2, ${large.seasons[3]!.title}, Large Course, bookmarked`)
    expect(folder!.episode).toBe(`${LARGE}/${large.seasons[3]!.slug}/${large.seasons[3]!.episodes[1]!.slug}`)
    for (const p of props.filter((q) => q.kind !== 'sheet' && q.kind !== 'cards')) expect(p.tip, p.id).toBeUndefined()
  })

  it('shows no folder for a bookmark whose episode the course does not list', () => {
    expect(classroomProps('x/c', withEpisodes(2), 0, new Set(), [{ episode: 'gone', part: 'deck' }]).filter((p) => p.kind === 'cards')).toEqual([])
  })

  it('marks the folder of a finished episode done', () => {
    const props = classroomProps('x/c', withEpisodes(2), 0, new Set(['x/c/s1/e2']), [{ episode: 'e1', part: 'handout' }, { episode: 'e2', part: 'handout' }])
    expect(props.filter((p) => p.done).map((p) => p.name)).toEqual(['Cheat sheet: 1.2, lesson Lesson 2, Season 1, C, bookmarked, done'])
  })

  it('makes each folder big enough to read at room zoom', () => {
    for (const p of foldersOn(MAX_DESK_FOLDERS)) {
      expect(p.box.w, p.id).toBeGreaterThanOrEqual(0.85)
      expect(p.box.d, p.id).toBeGreaterThanOrEqual(0.6)
    }
  })

  it('keeps everything in the room apart, a full desk included, so the depth sort stays exact', () => {
    const props = classroomProps('x/c', withEpisodes(12), 0, new Set(), folderList(MAX_DESK_FOLDERS))
    const all = [...furniture.map((f) => ({ id: f.id, box: f.box })), ...props.map((p) => ({ id: p.id, box: p.box }))]
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(separated(all[i]!.box, all[j]!.box), `${all[i]!.id} x ${all[j]!.id}`).toBe(true)
  })
})

describe("the teacher's desk", () => {
  it('carries the season test for the selected season and the final exam, the same on every channel', () => {
    const tests = large.seasons.map((_, si) => classroomProps(LARGE, large, si, new Set(), []))
    tests.forEach((props, si) => {
      const t = props.filter((p) => p.kind === 'seasontest')
      const f = props.filter((p) => p.kind === 'final')
      expect(t.map((p) => [p.title, p.name])).toEqual([['Season test', `Season test: Season ${si + 1}, Large Course`]])
      expect(f.map((p) => [p.id, p.title, p.name])).toEqual([[`${LARGE}/teacher/final`, 'Final exam', 'Final exam: Large Course']])
      for (const p of [...t, ...f]) {
        expect(p.area).toBe('teacher')
        expect(onTop(p.box, TEACHER_DESK), p.id).toBe(true)
      }
    })
    expect(new Set(tests.map((p) => p.find((q) => q.kind === 'seasontest')!.id)).size).toBe(large.seasons.length)
  })

  it('stands at the front beside the screen', () => {
    expect(TEACHER_DESK.y).toBeLessThan(area('desks').frame.y)
    expect(apart(TEACHER_DESK, SCREEN)).toBe(true)
    expect(TEACHER_DESK.x).toBeGreaterThanOrEqual(SCREEN.x + SCREEN.w)
  })
})

// A map with the given number of stops per season, the first season published.
const mapOf = (counts: number[]): Roadmap => ({
  seasons: counts.map((n, si) => ({
    number: si + 1,
    title: `Season ${si + 1}`,
    room: `room ${si + 1}`,
    stops: Array.from({ length: n }, (_, i) => ({ number: i + 1, title: `T${i + 1}`, lesson: `L${i + 1}`, episode: si === 0 ? `e${i + 1}` : null })),
  })),
})

describe('the lecture screen: the roadmap', () => {
  for (const counts of [[2, 5, 3, 6, 3, 6, 7], [1], [12, 1]]) {
    it(`draws a room per season, left to right, and every stop inside its own room (${counts.join(' ')})`, () => {
      const l = roadmapLayout(mapOf(counts))
      expect(l.rooms.map((r) => r.season)).toEqual(counts.map((_, i) => i))
      const inScreen = (x0: number, x1: number, z0: number, z1: number) => x0 >= SCREEN.x - EPS && x1 <= SCREEN.x + SCREEN.w + EPS && z0 >= SCREEN.z - EPS && z1 <= SCREEN.z + SCREEN.h + EPS
      l.rooms.forEach((r, i) => {
        expect(inScreen(r.x0, r.x1, r.z0, r.z1), `room ${i}`).toBe(true)
        if (i > 0) expect(r.x0).toBeGreaterThan(l.rooms[i - 1]!.x1)
      })
      expect(l.stops).toHaveLength(counts.reduce((a, b) => a + b, 0))
      for (const s of l.stops) {
        const r = l.rooms[s.season]!
        expect(s.x0 >= r.x0 - EPS && s.x1 <= r.x1 + EPS && s.z0 >= r.z0 - EPS && s.z1 <= r.z1 + EPS, `${s.season}.${s.index}`).toBe(true)
        expect(s.x1 - s.x0, `${s.season}.${s.index} size`).toBeGreaterThanOrEqual(0.12)
      }
      for (let i = 0; i < l.stops.length; i++) for (let j = i + 1; j < l.stops.length; j++) {
        const a = l.stops[i]!
        const b = l.stops[j]!
        expect(a.x1 <= b.x0 + EPS || b.x1 <= a.x0 + EPS || a.z1 <= b.z0 + EPS || b.z1 <= a.z0 + EPS, `${a.season}.${a.index} x ${b.season}.${b.index}`).toBe(true)
      }
    })
  }

  it('keeps each stop in course order within its room: left to right, then down', () => {
    const l = roadmapLayout(mapOf([7]))
    const order = [...l.stops].sort((a, b) => b.z0 - a.z0 || a.x0 - b.x0).map((s) => s.index)
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
})

// ------------------------------------------------------------ the TA cubicle

const FLOOR = IW * ID
const taOf = (f: Furniture[]) => f.filter((x) => x.area === 'ta')
// The bounding floor plan of a set of boxes.
function plan(list: Box3[]): Box3 {
  const x0 = Math.min(...list.map((b) => b.x))
  const y0 = Math.min(...list.map((b) => b.y))
  const x1 = Math.max(...list.map((b) => b.x + b.w))
  const y1 = Math.max(...list.map((b) => b.y + b.d))
  return { x: x0, y: y0, z: 0, w: x1 - x0, d: y1 - y0, h: 0 }
}
// The share of the floor a cubicle takes, and whether it sits in the back corner
// (against both back walls: x = 0 and the screen wall y = 0).
const share = (f: Furniture[]) => {
  const p = plan(taOf(f).map((x) => x.box))
  return (p.w * p.d) / FLOOR
}
const inCorner = (f: Furniture[]) => {
  const p = plan(taOf(f).map((x) => x.box))
  return p.x < 0.1 && p.y < 0.1
}

// Whether the line of sight from a point to the viewer (along 1, 1, 1/ZS) passes
// through any of the boxes: the point is hidden behind them.
function hidden(p: [number, number, number], boxes: Box3[]): boolean {
  const dir = [1, 1, 1 / ZS]
  for (const b of boxes) {
    const lo = [b.x, b.y, b.z]
    const hi = [b.x + b.w, b.y + b.d, b.z + b.h]
    let t0 = 1e-6
    let t1 = Infinity
    for (let k = 0; k < 3; k++) {
      const a = (lo[k]! - p[k]!) / dir[k]!
      const c = (hi[k]! - p[k]!) / dir[k]!
      t0 = Math.max(t0, Math.min(a, c))
      t1 = Math.min(t1, Math.max(a, c))
    }
    if (t0 < t1 - 1e-6) return true
  }
  return false
}
// Sample points on the cubicle desk's top that the partitions and the rest of
// the room hide from the viewer (what rests on the desk is ignored).
function hiddenDeskPoints(f: Furniture[]): number {
  const desk = f.find((x) => x.kind === 'tadesk')!.box
  const top = desk.z + desk.h
  const blockers = f.filter((x) => x.kind !== 'tadesk' && x.box.z < top - EPS).map((x) => x.box)
  let count = 0
  for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) if (hidden([desk.x + desk.w * fx, desk.y + desk.d * fy, top], blockers)) count++
  return count
}

describe('the TA cubicle', () => {
  const f = classroomFurniture()
  const ta = taOf(f)
  const kinds = ta.map((x) => x.kind).sort()

  it('has low partitions, a desk, a chair, a laptop, a lamp and a name plate', () => {
    expect(kinds).toEqual(['tachair', 'tadesk', 'talamp', 'talaptop', 'tapartx', 'taparty', 'taplate'])
    for (const p of ta.filter((x) => x.kind.startsWith('tapart'))) expect(p.box.h, p.kind).toBeLessThanOrEqual(1.25) // about chest height
    for (const p of ta.filter((x) => x.kind.startsWith('tapart'))) expect(p.box.h, p.kind).toBeGreaterThanOrEqual(0.9)
  })

  it('sits in a back corner and takes at most 8 percent of the floor', () => {
    expect(inCorner(f)).toBe(true)
    expect(share(f)).toBeLessThanOrEqual(0.08)
    expect(share(f)).toBeGreaterThan(0.01)
  })

  it('control: a cubicle that is too big, or not in a corner, is caught by those checks', () => {
    const big = f.map((x) => (x.kind === 'taparty' ? { ...x, box: { ...x.box, w: 9.5, y: 8.5 } } : x))
    expect(share(big)).toBeGreaterThan(0.08)
    const away = f.map((x) => (x.area === 'ta' ? { ...x, box: { ...x.box, x: x.box.x + 6, y: x.box.y + 5 } } : x))
    expect(inCorner(away)).toBe(false)
  })

  it('keeps its frame inside the room and its floor clear of every desk, the whiteboard, the lecture screen, the platform and the teacher', () => {
    const others = f.filter((x) => x.area !== 'ta')
    for (const t of ta) for (const o of others) expect(apart(t.box, o.box), `${t.kind} x ${o.kind}`).toBe(true)
    const names = others.map((o) => o.kind)
    for (const k of ['whiteboard', 'screen', 'platform', 'teacherdesk', 'teacherchair', 'studentdesk', 'studentchair']) expect(names, k).toContain(k)
    for (const t of ta) expect(apart(t.box, area('whiteboard').frame) || t.box.h === 0, t.kind).toBe(true)
  })

  it('keeps its own pieces apart, so the depth sort stays exact', () => {
    for (let i = 0; i < ta.length; i++) for (let j = i + 1; j < ta.length; j++) expect(separated(ta[i]!.box, ta[j]!.box), `${ta[i]!.kind} x ${ta[j]!.kind}`).toBe(true)
  })

  it('has the desk on the floor with the laptop, the lamp and the name plate on it', () => {
    const at = (k: string) => ta.find((x) => x.kind === k)!.box
    for (const k of ['talaptop', 'talamp', 'taplate']) expect(onTop(at(k), at('tadesk')), k).toBe(true)
    expect(at('tadesk').z).toBe(0)
    expect(at('tachair').z).toBe(0)
  })

  it('leaves the desk in sight over the partitions', () => {
    expect(hiddenDeskPoints(f)).toBe(0)
  })

  it('control: partitions as tall as the wall hide the desk', () => {
    const tall = f.map((x) => (x.kind.startsWith('tapart') ? { ...x, box: { ...x.box, h: 2.6 } } : x))
    expect(hiddenDeskPoints(tall)).toBeGreaterThan(0)
  })

  it('has no door and no wall sign any more', () => {
    expect(f.map((x) => x.kind)).not.toContain('tadoor')
    expect(Object.keys(interior)).not.toContain('TA_DOOR')
    expect(Object.keys(interior)).not.toContain('TA_SIGN')
  })

  it('is one area, named for a TA placeholder', () => {
    expect(area('ta').title).toBe('TA room')
    expect(new Set(ta.map((x) => x.area))).toEqual(new Set(['ta']))
  })
})
