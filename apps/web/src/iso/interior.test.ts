import { describe, expect, it } from 'vitest'
import type { Course } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import { AREAS, classroomFurniture, deskLayout, ID, IW, LECTURE_SCREEN as SCREEN, seasonProps, TEACHER_DESK } from './interior'
import type { Box3 } from './iso'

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
  seasons: [{ slug: 's1', title: 'Season 1', episodes: Array.from({ length: n }, (_, i) => ({ slug: `e${i + 1}`, title: `S1 E${i + 1}` })) }],
})
const SIZES = Array.from({ length: 12 }, (_, i) => i + 1)
const area = (kind: string) => AREAS.find((a) => a.kind === kind)!

describe('the classroom', () => {
  it('is one room: the lecture front, the desks, the teacher, the whiteboard and the TA door, inside the building and apart', () => {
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
      expect(sheets.map((p) => p.name)).toEqual(c.seasons[0]!.episodes.map((e) => `Cheat sheet: ${e.title}, C`))
      expect(cards.map((p) => p.name)).toEqual(c.seasons[0]!.episodes.map((e) => `Flash cards: ${e.title}, C`))
      desks.forEach((d, i) => {
        expect(onTop(sheets[i]!.box, d.desk), `sheet ${i + 1} on desk ${i + 1}`).toBe(true)
        expect(onTop(cards[i]!.box, d.desk), `cards ${i + 1} on desk ${i + 1}`).toBe(true)
        expect(separated(sheets[i]!.box, cards[i]!.box)).toBe(true)
      })
      expect([...sheets, ...cards].every((p) => p.area === 'desks')).toBe(true)
    })

    it(`keeps the desks apart and clear of the walls, screen, teacher's desk, whiteboard and TA door (${n} episodes)`, () => {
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
    expect(props.filter((p) => p.done).map((p) => p.name)).toEqual(['Lecture: S1 E2, Large Course, done', 'Cheat sheet: S1 E2, Large Course, done', 'Flash cards: S1 E2, Large Course, done'])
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
