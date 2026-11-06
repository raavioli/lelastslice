import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import type { Box3 } from './iso'
import { BD, BW, buildCampusLayout, ROAD_W, WALL_H, type Rect } from './layout'
import { campusTestBudget } from '../test-campus-budget'

// Laying out whole campuses is heavy work (up to about 1 s idle), several times slower under load.
campusTestBudget()

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, y0: r.y0 - m, x1: r.x1 + m, y1: r.y1 + m })
const strip = (a: [number, number], b: [number, number], half: number): Rect => ({
  x0: Math.min(a[0], b[0]) - half,
  y0: Math.min(a[1], b[1]) - half,
  x1: Math.max(a[0], b[0]) + half,
  y1: Math.max(a[1], b[1]) + half,
})
// Gap between two rectangles along the larger axis (0 when they touch or overlap).
const gap = (a: Rect, b: Rect) => Math.max(0, b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1)

const campusOf = (schools: number): Catalogue => ({
  schools: Array.from({ length: schools }, (_, i) => ({
    slug: `s${i}`,
    title: `School ${i}`,
    courses: Array.from({ length: 1 + (i % 4) }, (_, j) => ({
      slug: `c${i}-${j}`,
      title: `Course ${i}-${j}`,
      seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }],
      ...(i > 0 && j === 0 ? { prerequisites: [`c${i - 1}-0`] } : {}),
    })),
  })),
})

const CAMPUSES: [string, Catalogue][] = [
  ['the sample campus', campusCatalogue],
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12].map((n): [string, Catalogue] => [`${n} schools`, campusOf(n)]),
]

describe('the Registrar layout', () => {
  for (const [name, cat] of CAMPUSES) {
    describe(name, () => {
      const lay = buildCampusLayout(cat)
      const reg = lay.registrar

      it('has a Registrar building of the fixed building size', () => {
        expect(reg.id).toBe('registrar')
        expect(reg.title).toBe("Registrar's Office")
        expect([reg.box.w, reg.box.d, reg.box.h]).toEqual([BW, BD, WALL_H])
      })

      it('overlaps no district, park, plaza, building, decoration, road or walkway', () => {
        const r = rectOf(reg.box)
        expect(overlap(r, lay.plaza)).toBe(false)
        for (const d of lay.districts) expect(overlap(r, d.rect), d.id).toBe(false)
        for (const p of lay.parks) expect(overlap(r, p.rect), p.id).toBe(false)
        for (const b of lay.buildings) expect(overlap(r, rectOf(b.box)), b.id).toBe(false)
        for (const k of lay.decor) expect(overlap(r, rectOf(k.box)), k.kind).toBe(false)
        for (const road of lay.roads) {
          for (let i = 1; i < road.pts.length; i++) expect(overlap(r, strip(road.pts[i - 1]!, road.pts[i]!, ROAD_W / 2)), road.id).toBe(false)
        }
        for (const w of lay.walkways) {
          for (let i = 1; i < w.pts.length; i++) expect(overlap(r, strip(w.pts[i - 1]!, w.pts[i]!, 1.5)), w.id).toBe(false)
        }
      })

      it('stands apart from every school district and inside the ground', () => {
        const r = rectOf(reg.box)
        for (const d of lay.districts) expect(gap(r, d.rect), d.id).toBeGreaterThanOrEqual(16)
        const g = lay.ground
        expect(r.x0 >= g.x0 && r.y0 >= g.y0 && r.x1 <= g.x1 && r.y1 <= g.y1).toBe(true)
      })

      it('faces a visible side, with its door point just outside the door', () => {
        expect(['x', 'y']).toContain(reg.door)
        const b = reg.box
        const want: [number, number] = reg.door === 'y' ? [b.x + BW / 2, b.y + BD + 2] : [b.x + BW + 2, b.y + BD / 2]
        expect(Math.abs(reg.doorPt[0] - want[0])).toBeLessThanOrEqual(1)
        expect(Math.abs(reg.doorPt[1] - want[1])).toBeLessThanOrEqual(1)
      })

      it('is joined to the plaza by a walkway that crosses nothing else', () => {
        const w = lay.walkways.find((x) => x.id === 'walk:registrar')
        expect(w).toBeDefined()
        const r = rectOf(reg.box)
        const pts = w!.pts
        expect(pts.length).toBeGreaterThan(1)
        // starts at the door, ends on the plaza
        expect(gap(r, strip(pts[0]!, pts[0]!, 0.01))).toBeLessThanOrEqual(3)
        const last = pts[pts.length - 1]!
        expect(last[0] >= lay.plaza.x0 && last[0] <= lay.plaza.x1 && last[1] >= lay.plaza.y0 && last[1] <= lay.plaza.y1).toBe(true)
        for (let i = 1; i < pts.length; i++) {
          const s = strip(pts[i - 1]!, pts[i]!, 1.5)
          expect(overlap(s, r)).toBe(false)
          for (const d of lay.districts) expect(overlap(s, d.rect), d.id).toBe(false)
          for (const p of lay.parks) expect(overlap(s, p.rect), p.id).toBe(false)
          for (const b of lay.buildings) expect(overlap(s, rectOf(b.box)), b.id).toBe(false)
        }
      })

      it('sits near the plaza while few schools crowd it', () => {
        // Within nine tiles of the plaza, clear of the districts by two tiles. With
        // four or more schools every side holds a district, and a straight walkway
        // to the plaza can only reach the office from beyond them.
        if (cat.schools.length <= 3) expect(gap(rectOf(reg.box), lay.plaza)).toBeLessThanOrEqual(72)
      })
    })
  }

  it('is deterministic', () => {
    expect(buildCampusLayout(campusOf(5)).registrar).toEqual(buildCampusLayout(campusOf(5)).registrar)
  })

  it('keeps the helper honest: a rectangle on the plaza overlaps it', () => {
    const lay = buildCampusLayout(campusOf(2))
    expect(overlap({ x0: -3, y0: -3, x1: 3, y1: 3 }, lay.plaza)).toBe(true)
    expect(gap(grow(lay.plaza, 0), lay.plaza)).toBe(0)
  })
})
