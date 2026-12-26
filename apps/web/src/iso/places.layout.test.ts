import { describe, expect, it, vi } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import type { Box3 } from './iso'
import { BD, BW, buildCampusLayout, MEDITATION_SITE, ROAD_W, WALL_H, type CampusLayout, type Rect } from './layout'
import { ISLAND_TOP } from './pieces/ground/island'
import { onLawn } from './pieces/ground/land'
import { EDGE } from './pieces/roads/network'
import { PLACES } from './placeSpecs'
import { LAND_SLOTS } from './slots'
import { campusTestBudget } from '../test-campus-budget'

campusTestBudget()

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
const strip = (a: [number, number], b: [number, number], half: number): Rect => ({
  x0: Math.min(a[0], b[0]) - half,
  y0: Math.min(a[1], b[1]) - half,
  x1: Math.max(a[0], b[0]) + half,
  y1: Math.max(a[1], b[1]) + half,
})

const crowded: Catalogue = {
  schools: LAND_SLOTS.map((slot, k) => ({
    slug: `s${k}`,
    title: `School ${k}`,
    slot,
    courses: Array.from({ length: 1 + (k % 4) }, (_, j) => ({
      slug: `c${k}-${j}`,
      title: `Course ${k}-${j}`,
      seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }],
      ...(k > 0 && j === 0 ? { prerequisites: [`c${k - 1}-0`] } : {}),
    })),
  })),
}

const CAMPUSES: [string, Catalogue][] = [
  ['the demo fixture', campusCatalogue],
  ['no school at all', { schools: [] }],
  ['a school on every slot of the peninsula', crowded],
]

// Where each amenity stands (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "The archipelago"): by the plaza, on the sports lawn, or by the cove.
const HOME: Record<string, 'hub' | 'sports' | 'cove'> = { library: 'hub', hangout: 'hub', pizza: 'hub', coffee: 'hub', stadium: 'sports', pool: 'sports', meditation: 'cove' }

// The centre lines of the roads, as the rectangles their ink edges cover.
const roadRects = (lay: CampusLayout): Rect[] =>
  lay.network.roads.map((r) => (r.axis === 'x' ? { x0: r.from, y0: r.at - EDGE, x1: r.to, y1: r.at + EDGE } : { x0: r.at - EDGE, y0: r.from, x1: r.at + EDGE, y1: r.to }))

describe('the campus amenities layout', () => {
  for (const [name, cat] of CAMPUSES) {
    describe(name, () => {
      const lay = buildCampusLayout(cat)

      it('places every amenity once, in order, with its title and the footprint it has today', () => {
        expect(lay.places.map((p) => p.id)).toEqual(PLACES.map((p) => p.id))
        expect(lay.civics.map((p) => p.id)).toEqual(['registrar', ...PLACES.map((p) => p.id)])
        for (const spec of PLACES) {
          expect(lay.places.find((p) => p.id === spec.id)).toMatchObject({ title: spec.title, box: { w: spec.w, d: spec.d, h: WALL_H, z: ISLAND_TOP } })
        }
      })

      for (const spec of PLACES) {
        describe(spec.id, () => {
          const c = lay.places.find((p) => p.id === spec.id)!
          const r = rectOf(c.box)

          it(`stands by the ${HOME[spec.id]}, with lawn all round its footprint, 2 units out`, () => {
            for (let x = r.x0 - 2; x <= r.x1 + 2; x += 2) {
              for (let y = r.y0 - 2; y <= r.y1 + 2; y += 2) expect(onLawn(x, y), `${spec.id} at ${x}, ${y}`).toBe(true)
            }
          })

          it('is clear of the plaza, every road, every course building, every other place and every prerequisite road', () => {
            expect(overlap(r, lay.plaza)).toBe(false)
            for (const k of roadRects(lay)) expect(overlap(r, k)).toBe(false)
            for (const b of lay.buildings) expect(overlap(r, rectOf(b.box)), b.id).toBe(false)
            for (const o of lay.civics) if (o.id !== c.id) expect(overlap(r, rectOf(o.box)), o.id).toBe(false)
            for (const road of lay.roads) for (let i = 1; i < road.pts.length; i++) expect(overlap(r, strip(road.pts[i - 1]!, road.pts[i]!, ROAD_W / 2)), road.id).toBe(false)
          })

          it('has a door on a visible face, with its door point just outside', () => {
            expect(['x', 'y']).toContain(c.door)
            const [px, py] = c.doorPt
            if (c.door === 'y') expect(py > r.y1 && py <= r.y1 + 3 && px > r.x0 && px < r.x1).toBe(true)
            else expect(px > r.x1 && px <= r.x1 + 3 && py > r.y0 && py < r.y1).toBe(true)
          })
        })
      }

      it('stands the Meditation Room by the cove, off the lattice, at its one site', () => {
        const med = lay.places.find((p) => p.id === 'meditation')!
        expect([med.box.x + med.box.w / 2, med.box.y + med.box.d / 2]).toEqual([MEDITATION_SITE.x, MEDITATION_SITE.y])
        expect([MEDITATION_SITE.x % 64 === 0, MEDITATION_SITE.y % 64 === 0]).toEqual([false, false])
        expect([med.box.x, med.box.x + med.box.w, med.box.y, med.box.y + med.box.d]).toEqual([97, 111, 97, 111])
      })
    })
  }

  // doc-19 section 6 and doc-18 section 4: the Stadium stands in proportion, as large as a hall and no larger.
  it('keeps every amenity within the footprint of a hall, and makes the Stadium exactly that', () => {
    for (const p of PLACES) {
      expect(p.w, `${p.id} width`).toBeLessThanOrEqual(BW)
      expect(p.d, `${p.id} depth`).toBeLessThanOrEqual(BD)
    }
    const s = PLACES.find((p) => p.id === 'stadium')!
    expect([s.w, s.d]).toEqual([BW, BD])
  })

  it('is deterministic', () => {
    expect(buildCampusLayout(crowded).civics).toEqual(buildCampusLayout(crowded).civics)
  })

  it('degrades instead of throwing for a place with no lot: it is left off, with a warning, and the rest are placed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const stray = { id: 'stray', title: 'Stray', w: 10, d: 10, blurb: 'x' }
    const lay = buildCampusLayout(campusCatalogue, [PLACES[0]!, stray, PLACES[1]!])
    expect(lay.places.map((p) => p.id)).toEqual(['library', 'stadium'])
    expect(lay.civics.map((p) => p.id)).toEqual(['registrar', 'library', 'stadium'])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toMatch(/Stray.*left off the campus/)
    warn.mockRestore()
  })

  it('warns once for each place, not once for each build', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const stray = { id: 'stray-again', title: 'Stray again', w: 10, d: 10, blurb: 'x' }
    buildCampusLayout(campusCatalogue, [stray])
    expect(warn).toHaveBeenCalledTimes(1)
    buildCampusLayout(campusCatalogue, [stray])
    buildCampusLayout(crowded, [stray])
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('keeps the helper honest: two boxes overlap only when they share area', () => {
    expect(overlap({ x0: 0, y0: 0, x1: 4, y1: 4 }, { x0: 3, y0: 3, x1: 6, y1: 6 })).toBe(true)
    expect(overlap({ x0: 0, y0: 0, x1: 4, y1: 4 }, { x0: 4, y0: 0, x1: 6, y1: 6 })).toBe(false)
  })
})
