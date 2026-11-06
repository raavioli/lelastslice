import { describe, expect, it, vi } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import type { Box3 } from './iso'
import { AMENITY_TRIES, buildCampusLayout, layoutWork, ROAD_W, WALL_H, type CivicLayout, type Rect } from './layout'
import { PLACES } from './placeSpecs'
import { campusTestBudget } from '../test-campus-budget'

// Laying out whole campuses is heavy work (up to about 1 s idle), several times slower under load.
campusTestBudget()

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
const strip = (a: [number, number], b: [number, number], half: number): Rect => ({
  x0: Math.min(a[0], b[0]) - half,
  y0: Math.min(a[1], b[1]) - half,
  x1: Math.max(a[0], b[0]) + half,
  y1: Math.max(a[1], b[1]) + half,
})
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

describe('the campus amenities layout', () => {
  for (const [name, cat] of CAMPUSES) {
    describe(name, () => {
      const lay = buildCampusLayout(cat)

      it('places every amenity once, in order, with its title and footprint', () => {
        expect(lay.places.map((p) => p.id)).toEqual(PLACES.map((p) => p.id))
        expect(lay.civics.map((p) => p.id)).toEqual(['registrar', ...PLACES.map((p) => p.id)])
        for (const [i, p] of lay.places.entries()) {
          const s = PLACES[i]!
          expect([p.title, p.box.w, p.box.d, p.box.h], p.id).toEqual([s.title, s.w, s.d, WALL_H])
        }
      })

      it('keeps the amenities in a loose ring round the plaza while few schools crowd it, none stray', () => {
        // With 4 or more schools every side of the plaza holds a district, so a spot beyond them is the only way in and no distance bound holds.
        if (cat.schools.length > 3) return
        for (const p of lay.places) expect(gap(rectOf(p.box), lay.plaza), p.id).toBeLessThanOrEqual(64)
      })

      it('includes the Meditation Room, 14 by 14 (square, so its drawing fits whichever face the door is on), as the last amenity', () => {
        expect(PLACES.map((p) => p.id)).toContain('meditation')
        expect(PLACES[PLACES.length - 1]).toMatchObject({ id: 'meditation', title: 'Meditation Room', w: 14, d: 14 })
        expect(lay.places.map((p) => p.id)).toContain('meditation')
      })

      for (const spec of PLACES) {
        describe(spec.id, () => {
          const p = lay.places.find((x) => x.id === spec.id) as CivicLayout
          const r = () => rectOf(p.box)

          it('stands inside the ground and clear of the plaza, every district and park, building, decoration and road', () => {
            const g = lay.ground
            expect(r().x0 >= g.x0 && r().y0 >= g.y0 && r().x1 <= g.x1 && r().y1 <= g.y1).toBe(true)
            expect(overlap(r(), lay.plaza)).toBe(false)
            for (const d of lay.districts) expect(gap(r(), d.rect), d.id).toBeGreaterThanOrEqual(16)
            for (const pk of lay.parks) expect(overlap(r(), pk.rect), pk.id).toBe(false)
            for (const b of lay.buildings) expect(overlap(r(), rectOf(b.box)), b.id).toBe(false)
            for (const k of lay.decor) expect(overlap(r(), rectOf(k.box)), k.kind).toBe(false)
            for (const road of lay.roads) {
              for (let i = 1; i < road.pts.length; i++) expect(overlap(r(), strip(road.pts[i - 1]!, road.pts[i]!, ROAD_W / 2)), road.id).toBe(false)
            }
          })

          it('keeps 10 clear of every other civic building (the gap between course buildings) and off every walkway', () => {
            for (const o of lay.civics) if (o.id !== p.id) expect(gap(r(), rectOf(o.box)), o.id).toBeGreaterThanOrEqual(10)
            for (const w of lay.walkways) {
              for (let i = 1; i < w.pts.length; i++) expect(overlap(r(), strip(w.pts[i - 1]!, w.pts[i]!, 1.5)), w.id).toBe(false)
            }
          })

          it('has a door on a visible face, with its door point just outside', () => {
            const b = p.box
            const want: [number, number] = p.door === 'y' ? [b.x + b.w / 2, b.y + b.d + 2] : [b.x + b.w + 2, b.y + b.d / 2]
            expect(['x', 'y']).toContain(p.door)
            expect(Math.abs(p.doorPt[0] - want[0])).toBeLessThanOrEqual(1)
            expect(Math.abs(p.doorPt[1] - want[1])).toBeLessThanOrEqual(1)
          })

          it('is joined to the plaza by a walkway that crosses no building, district, park or other civic building', () => {
            const w = lay.walkways.find((x) => x.id === `walk:${p.id}`)
            expect(w).toBeDefined()
            const pts = w!.pts
            expect(pts.length).toBeGreaterThan(1)
            expect(gap(r(), strip(pts[0]!, pts[0]!, 0.01))).toBeLessThanOrEqual(3)
            const last = pts[pts.length - 1]!
            expect(last[0] >= lay.plaza.x0 && last[0] <= lay.plaza.x1 && last[1] >= lay.plaza.y0 && last[1] <= lay.plaza.y1).toBe(true)
            for (const q of pts) expect(q[0] >= lay.ground.x0 && q[0] <= lay.ground.x1 && q[1] >= lay.ground.y0 && q[1] <= lay.ground.y1, `${q}`).toBe(true)
            for (let i = 1; i < pts.length; i++) {
              const s = strip(pts[i - 1]!, pts[i]!, 1.5)
              for (const o of lay.civics) expect(overlap(s, rectOf(o.box)), o.id).toBe(false)
              for (const d of lay.districts) expect(overlap(s, d.rect), d.id).toBe(false)
              for (const pk of lay.parks) expect(overlap(s, pk.rect), pk.id).toBe(false)
              for (const b of lay.buildings) expect(overlap(s, rectOf(b.box)), b.id).toBe(false)
            }
          })
        })
      }
    })
  }

  it('is deterministic', () => {
    expect(buildCampusLayout(campusOf(5)).places).toEqual(buildCampusLayout(campusOf(5)).places)
    expect(buildCampusLayout(campusCatalogue).places).toEqual(buildCampusLayout(campusCatalogue).places)
  })

  // Work is counted, not timed, so a slow CI machine cannot fail it: the amenities
  // try at most AMENITY_TRIES spots each, and the A* cells they expand stay bounded.
  // The counts are exact and deterministic, so the ceilings are the measured counts with 1.25x headroom.
  // Measured with seven places and districts two tiles apart: 73,091, 275,509, 268,576 and 268,576 A* cells for 3, 12, 30 and 60 schools
  // (with districts one tile apart they were 114k, 264k, 392k and 128k).
  for (const [n, maxExpanded] of [[3, 91400], [12, 344400], [30, 335800], [60, 335800]] as const) {
    it(`does bounded work placing the amenities on ${n} schools`, { timeout: 120000 }, () => {
      buildCampusLayout(campusOf(n))
      expect(layoutWork.amenityRoutes, 'routes tried').toBeLessThanOrEqual(PLACES.length * AMENITY_TRIES)
      expect(layoutWork.amenityRoutes, 'routes tried').toBeGreaterThan(0)
      expect(layoutWork.amenityExpanded, `A* cells expanded (${layoutWork.amenityRoutes} routes, ${layoutWork.amenityCandidates} spots scored)`).toBeLessThanOrEqual(maxExpanded)
    })
  }

  it('degrades instead of throwing when a place has no room: it is skipped, with a warning, and the rest are placed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const huge = { id: 'huge', title: 'Huge', w: 900, d: 900, blurb: 'x' }
    const lay = buildCampusLayout(campusOf(3), [PLACES[0]!, huge, PLACES[1]!])
    expect(lay.places.map((p) => p.id)).toEqual(['library', 'stadium'])
    expect(lay.civics.map((p) => p.id)).toEqual(['registrar', 'library', 'stadium'])
    expect(lay.walkways.map((w) => w.id)).not.toContain('walk:huge')
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('warns once per place, not once per build', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const huge = { id: 'huge-again', title: 'Huge again', w: 900, d: 900, blurb: 'x' }
    buildCampusLayout(campusOf(3), [huge])
    expect(warn).toHaveBeenCalledTimes(1)
    buildCampusLayout(campusOf(3), [huge])
    buildCampusLayout(campusOf(4), [huge])
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('keeps the helper honest: two boxes overlap only when they share area', () => {
    expect(overlap({ x0: 0, y0: 0, x1: 4, y1: 4 }, { x0: 3, y0: 3, x1: 6, y1: 6 })).toBe(true)
    expect(overlap({ x0: 0, y0: 0, x1: 4, y1: 4 }, { x0: 4, y0: 0, x1: 6, y1: 6 })).toBe(false)
  })
})
