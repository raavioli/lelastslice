import { describe, expect, it } from 'vitest'
import type { Course } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import * as interior from './interior'
import { AREAS, classroomFurniture, deskLayout, ID, IW, LECTURE_SCREEN as SCREEN, seasonProps, TEACHER_DESK, type Furniture } from './interior'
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
const SIZES = Array.from({ length: 12 }, (_, i) => i + 1)
const area = (kind: string) => AREAS.find((a) => a.kind === kind)!

describe('the classroom', () => {
  it('is one room: the lecture front, the desks, the teacher, the whiteboard and the TA cubicle, inside the building and apart', () => {
    expect(AREAS.map((a) => [a.kind, a.title])).toEqual([
      ['lecture', 'Lecture'],
      ['desks', 'Desks'],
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
    const props = seasonProps(LARGE, large, 0, new Set())
    expect(props.length).toBeGreaterThan(0)
    for (const p of props) {
      expect(['slide', 'sheet', 'cards', 'seasontest', 'final'], p.id).toContain(p.kind)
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

describe('the desk folders', () => {
  it('labels each desk folder with its number in the season, and names its episode', () => {
    const props = seasonProps('x/c', withEpisodes(5), 0, new Set())
    const folders = props.filter((p) => p.kind === 'sheet' || p.kind === 'cards')
    expect(folders).toHaveLength(10)
    for (const p of folders) expect(p.label, p.id).toBe(`Ep ${/e(\d+)$/.exec(p.episode!)![1]}`)
  })

  it('numbers the episodes within their own season, not across the course', () => {
    const props = seasonProps(LARGE, large, 3, new Set())
    const sheets = props.filter((p) => p.kind === 'sheet')
    expect(sheets[0]!.name).toBe(`Cheat sheet: Ep 1, lesson Maths of S4 E1, ${large.seasons[3]!.title}, Large Course`)
    expect(sheets[sheets.length - 1]!.label).toBe(`Ep ${large.seasons[3]!.episodes.length}`)
  })

  it('gives each desk folder a tip naming its episode and lesson, and nothing else', () => {
    const props = seasonProps(LARGE, large, 3, new Set())
    const sheets = props.filter((p) => p.kind === 'sheet')
    const cards = props.filter((p) => p.kind === 'cards')
    expect(sheets[0]!.tip).toBe('Ep 1: Maths of S4 E1')
    expect(cards[1]!.tip).toBe('Ep 2: Maths of S4 E2')
    expect(sheets[0]!.label).toBe('Ep 1')
    for (const p of props.filter((q) => q.kind !== 'sheet' && q.kind !== 'cards')) expect(p.tip, p.id).toBeUndefined()
  })

  it('makes each folder big enough to read at room zoom, and the two side by side on the desk', () => {
    const props = seasonProps('x/c', withEpisodes(4), 0, new Set())
    for (const p of props.filter((q) => q.kind === 'sheet' || q.kind === 'cards')) {
      expect(p.box.w, p.id).toBeGreaterThanOrEqual(0.85)
      expect(p.box.d, p.id).toBeGreaterThanOrEqual(0.6)
    }
  })
})

describe('the desks', () => {
  for (const n of SIZES) {
    it(`sets one desk per episode, each carrying its own cheat sheet and flash cards (${n} episodes)`, () => {
      const c = withEpisodes(n)
      const desks = deskLayout(n)
      expect(desks).toHaveLength(n)
      const props = seasonProps('x/c', c, 0, new Set())
      const sheets = props.filter((p) => p.kind === 'sheet')
      const cards = props.filter((p) => p.kind === 'cards')
      const want = c.seasons[0]!.episodes.map((e) => `x/c/s1/${e.slug}`)
      expect(sheets.map((p) => p.episode)).toEqual(want)
      expect(cards.map((p) => p.episode)).toEqual(want)
      expect(sheets.map((p) => p.name)).toEqual(c.seasons[0]!.episodes.map((_, i) => `Cheat sheet: Ep ${i + 1}, lesson Lesson ${i + 1}, Season 1, C`))
      expect(cards.map((p) => p.name)).toEqual(c.seasons[0]!.episodes.map((_, i) => `Flash cards: Ep ${i + 1}, lesson Lesson ${i + 1}, Season 1, C`))
      desks.forEach((d, i) => {
        expect(onTop(sheets[i]!.box, d.desk), `sheet ${i + 1} on desk ${i + 1}`).toBe(true)
        expect(onTop(cards[i]!.box, d.desk), `cards ${i + 1} on desk ${i + 1}`).toBe(true)
        expect(separated(sheets[i]!.box, cards[i]!.box)).toBe(true)
      })
      expect([...sheets, ...cards].every((p) => p.area === 'desks')).toBe(true)
    })

    it(`keeps the desks apart and clear of the walls, screen, teacher's desk, whiteboard and TA cubicle (${n} episodes)`, () => {
      const desks = deskLayout(n)
      expect(desks).toHaveLength(n)
      const zone = area('desks').frame
      const fixed = classroomFurniture()
      const foot = desks.flatMap((d, i) => [
        { id: `desk ${i + 1}`, box: d.desk },
        { id: `chair ${i + 1}`, box: d.chair },
      ])
      for (const f of foot) {
        expect(within(f.box, zone), `${f.id} in the desk area`).toBe(true)
        expect(f.box.x > 0 && f.box.y > 0 && f.box.x + f.box.w < IW && f.box.y + f.box.d < ID, `${f.id} off the walls`).toBe(true)
        for (const x of fixed) expect(apart(f.box, x.box), `${f.id} x ${x.kind}`).toBe(true)
      }
      for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) expect(apart(foot[i]!.box, foot[j]!.box), `${foot[i]!.id} x ${foot[j]!.id}`).toBe(true)
      // Nothing in the room interpenetrates, so the depth sort stays exact.
      const props = seasonProps('x/c', withEpisodes(n), 0, new Set())
      const all = [...fixed.map((f) => ({ id: f.id, box: f.box })), ...foot, ...props.map((p) => ({ id: p.id, box: p.box }))]
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(separated(all[i]!.box, all[j]!.box), `${all[i]!.id} x ${all[j]!.id}`).toBe(true)
    })

    it(`lays the desks in tidy rows of at most four, each row centred (${n} episodes)`, () => {
      const desks = deskLayout(n)
      const zone = area('desks').frame
      const mid = zone.x + zone.w / 2
      const rows = new Map<number, Box3[]>()
      for (const d of desks) rows.set(Math.round(d.desk.y * 1000), [...(rows.get(Math.round(d.desk.y * 1000)) ?? []), d.desk])
      expect(rows.size).toBe(Math.ceil(n / 4))
      for (const row of rows.values()) {
        expect(row.length).toBeLessThanOrEqual(4)
        const lo = Math.min(...row.map((b) => b.x))
        const hi = Math.max(...row.map((b) => b.x + b.w))
        expect(Math.abs((lo + hi) / 2 - mid)).toBeLessThan(1e-6)
      }
      // The widest row spreads across the room once it has three desks.
      const widest = Math.max(...[...rows.values()].map((r) => Math.max(...r.map((b) => b.x + b.w)) - Math.min(...r.map((b) => b.x))))
      if (n >= 3) expect(widest / zone.w).toBeGreaterThanOrEqual(0.75)
    })

    it(`turns every desk to face the front, its chair on the student side (${n} episodes)`, () => {
      expect(deskLayout(n)).toHaveLength(n)
      for (const d of deskLayout(n)) {
        expect(d.desk.w).toBeGreaterThan(d.desk.d) // long side across the room
        expect(d.desk.y).toBeGreaterThan(SCREEN.y + SCREEN.d) // the screen is in front
        expect(d.chair.y).toBeGreaterThanOrEqual(d.desk.y + d.desk.d) // the chair behind
        expect(Math.abs(d.chair.x + d.chair.w / 2 - (d.desk.x + d.desk.w / 2))).toBeLessThan(1e-6)
      }
    })
  }

  it('shows only the selected season, for every season of the large course', () => {
    large.seasons.forEach((season, si) => {
      const props = seasonProps(LARGE, large, si, new Set())
      const want = season.episodes.map((e) => `${LARGE}/${season.slug}/${e.slug}`)
      for (const kind of ['slide', 'sheet', 'cards'] as const) {
        expect(props.filter((p) => p.kind === kind).map((p) => p.episode), `${season.title} ${kind}`).toEqual(want)
      }
    })
  })

  it('marks every target of a finished episode done', () => {
    const props = seasonProps(LARGE, large, 0, new Set([`${LARGE}/s1/s1-e2`]))
    expect(props.filter((p) => p.done).map((p) => p.name)).toEqual(['Lecture: S1 E2, lesson Maths of S1 E2, Large Course, done', 'Cheat sheet: Ep 2, lesson Maths of S1 E2, Season 1, Large Course, done', 'Flash cards: Ep 2, lesson Maths of S1 E2, Season 1, Large Course, done'])
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
  })
})

describe("the teacher's desk", () => {
  it('carries the season test for the selected season and the final exam, the same on every channel', () => {
    const tests = large.seasons.map((_, si) => seasonProps(LARGE, large, si, new Set()))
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

describe('the lecture screen', () => {
  for (const n of [1, 9, 12]) {
    it(`shows the season's lectures as slides on the screen (${n} episodes)`, () => {
      const slides = seasonProps('x/c', withEpisodes(n), 0, new Set()).filter((p) => p.kind === 'slide')
      expect(slides).toHaveLength(n)
      for (const s of slides) {
        expect(s.area).toBe('lecture')
        expect(s.box.y).toBeCloseTo(SCREEN.y + SCREEN.d)
        expect(s.box.x >= SCREEN.x && s.box.x + s.box.w <= SCREEN.x + SCREEN.w && s.box.z >= SCREEN.z && s.box.z + s.box.h <= SCREEN.z + SCREEN.h, s.id).toBe(true)
      }
    })
  }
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
function hiddenDeskPoints(f: Furniture[], n: number): number {
  const desk = f.find((x) => x.kind === 'tadesk')!.box
  const top = desk.z + desk.h
  const blockers = [...f.filter((x) => x.kind !== 'tadesk' && x.box.z < top - EPS).map((x) => x.box), ...deskLayout(n).flatMap((d) => [d.desk, d.chair])]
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
    for (const n of SIZES) for (const d of deskLayout(n)) for (const t of ta) expect(apart(t.box, d.desk) && apart(t.box, d.chair), `${t.kind} x desk (${n})`).toBe(true)
    const names = others.map((o) => o.kind)
    for (const k of ['whiteboard', 'screen', 'platform', 'teacherdesk', 'teacherchair']) expect(names, k).toContain(k)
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

  for (const n of [1, 5, 12]) {
    it(`leaves the desk in sight over the partitions (${n} episodes)`, () => {
      expect(hiddenDeskPoints(f, n)).toBe(0)
    })
  }

  it('control: partitions as tall as the wall hide the desk', () => {
    const tall = f.map((x) => (x.kind.startsWith('tapart') ? { ...x, box: { ...x.box, h: 2.6 } } : x))
    expect(hiddenDeskPoints(tall, 5)).toBeGreaterThan(0)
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
