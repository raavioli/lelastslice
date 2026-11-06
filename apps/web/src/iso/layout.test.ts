import { describe, expect, it } from 'vitest'
import type { Catalogue, Course } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import type { Box3 } from './iso'
import { BD, BW, buildCampusLayout, ROAD_W, WALL_H, type Rect } from './layout'
import { campusTestBudget } from '../test-campus-budget'

// Laying out whole campuses is heavy work (up to about 1 s idle), several times slower under load.
campusTestBudget()

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
const inside = (a: Rect, b: Rect) => a.x0 >= b.x0 && a.y0 >= b.y0 && a.x1 <= b.x1 && a.y1 <= b.y1

// The ground rectangle a road segment covers.
function segRect(a: [number, number], b: [number, number], half = ROAD_W / 2): Rect {
  return {
    x0: Math.min(a[0], b[0]) - half,
    y0: Math.min(a[1], b[1]) - half,
    x1: Math.max(a[0], b[0]) + half,
    y1: Math.max(a[1], b[1]) + half,
  }
}

const course = (slug: string, eps: number, prerequisites?: string[]): Course => ({
  slug,
  title: slug,
  seasons: [{ slug: 's1', title: 'Season 1', episodes: Array.from({ length: eps }, (_, i) => ({ slug: `e${i}`, title: `E${i}`, lesson: `L${i}` })) }],
  ...(prerequisites ? { prerequisites } : {}),
})

describe('campus layout', () => {
  const lay = buildCampusLayout(campusCatalogue)

  it('ignores a school place: the API may serve one, the layout still places districts by school order', () => {
    const placed = {
      schools: campusCatalogue.schools.map((s, i) => ({ ...s, place: { column: 40 - i * 7, row: -i, columns: 3, rows: 2 } })),
    }
    expect(buildCampusLayout(placed)).toEqual(lay)
  })

  it('gives every school a district and every course a building', () => {
    expect(lay.districts.map((d) => d.id)).toEqual(campusCatalogue.schools.map((s) => s.slug))
    const courses = campusCatalogue.schools.flatMap((s) => s.courses.map((c) => `${s.slug}/${c.slug}`))
    expect(lay.buildings.map((b) => b.id).sort()).toEqual([...courses].sort())
  })

  it('places no two buildings or districts on top of each other, nor on the plaza', () => {
    const bs = lay.buildings.map((b) => rectOf(b.box))
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) expect(overlap(bs[i]!, bs[j]!)).toBe(false)
    const ds = lay.districts.map((d) => d.rect)
    for (let i = 0; i < ds.length; i++) {
      expect(overlap(ds[i]!, lay.plaza)).toBe(false)
      for (let j = i + 1; j < ds.length; j++) expect(overlap(ds[i]!, ds[j]!)).toBe(false)
    }
  })

  it('keeps each building inside its own district and the ground', () => {
    for (const d of lay.districts) {
      expect(inside(d.rect, lay.ground)).toBe(true)
      for (const b of d.buildings) expect(inside(rectOf(b.box), d.rect)).toBe(true)
    }
  })

  it('makes every course building the same fixed size, whatever its episode count', () => {
    const tiny: Catalogue = { schools: [{ slug: 'a', title: 'A', courses: [course('one', 1)] }] }
    const huge: Catalogue = { schools: [{ slug: 'a', title: 'A', courses: [course('many', 400)] }] }
    for (const c of [tiny, huge, campusCatalogue]) {
      for (const b of buildCampusLayout(c).buildings) {
        expect([b.box.w, b.box.d, b.box.h]).toEqual([BW, BD, WALL_H])
      }
    }
  })

  it('spreads districts around the plaza on different sides', () => {
    const sides = new Set(lay.districts.map((d) => d.side))
    expect(sides.size).toBe(lay.districts.length)
    // At least one district in front of the plaza (high x or high y), not all behind it.
    const cx = (r: Rect) => (r.x0 + r.x1) / 2
    const cy = (r: Rect) => (r.y0 + r.y1) / 2
    expect(lay.districts.some((d) => cx(d.rect) > 0 || cy(d.rect) > 0)).toBe(true)
    expect(lay.districts.some((d) => cx(d.rect) < 0 && cy(d.rect) < 0) || lay.districts.some((d) => cy(d.rect) < 0)).toBe(true)
  })

  it('leaves a gate in each hedge', () => {
    for (const d of lay.districts) {
      expect(d.hedges.length).toBeGreaterThan(0)
      const [gx, gy] = d.gate
      for (const h of d.hedges) {
        const r = rectOf(h)
        expect(gx > r.x0 && gx < r.x1 && gy > r.y0 && gy < r.y1).toBe(false)
      }
    }
  })

  it('has a road for every prerequisite, from the prerequisite to the course that needs it', () => {
    const byId = new Map(lay.buildings.map((b) => [b.id, b]))
    const bySlug = new Map(lay.buildings.map((b) => [b.slug, b]))
    let expected = 0
    for (const s of campusCatalogue.schools) {
      for (const c of s.courses) {
        for (const p of c.prerequisites ?? []) {
          expected++
          const from = bySlug.get(p)!
          const to = byId.get(`${s.slug}/${c.slug}`)!
          const road = lay.roads.find((r) => r.from === from.id && r.to === to.id)
          expect(road, `${p} -> ${c.slug}`).toBeDefined()
          expect(road!.pts[0]).toEqual(from.doorPt)
          expect(road!.pts[road!.pts.length - 1]).toEqual(to.doorPt)
        }
      }
    }
    expect(expected).toBeGreaterThan(0)
    expect(lay.roads).toHaveLength(expected)
  })

  it('routes roads around buildings, never through them', () => {
    const blocks = lay.buildings.map((b) => rectOf(b.box))
    for (const road of lay.roads) {
      expect(road.pts.length).toBeGreaterThan(1)
      for (let i = 1; i < road.pts.length; i++) {
        const a = road.pts[i - 1]!
        const b = road.pts[i]!
        // Axis aligned, so it reads on the iso grid.
        expect(a[0] === b[0] || a[1] === b[1]).toBe(true)
        for (const blk of blocks) expect(overlap(segRect(a, b), blk), `${road.id} segment ${i}`).toBe(false)
      }
    }
  })

  it('keeps roads off the plaza: a road may meet its edge, never cross it', () => {
    const big: Catalogue = {
      schools: Array.from({ length: 7 }, (_, i) => ({
        slug: `s${i}`,
        title: `School ${i}`,
        courses: Array.from({ length: 1 + (i % 4) }, (_, j) => course(`c${i}-${j}`, 9, i > 0 ? [`c${(i + 3) % 7}-0`] : undefined)),
      })),
    }
    let checked = 0
    for (const c of [campusCatalogue, big]) {
      const l = buildCampusLayout(c)
      for (const road of l.roads) {
        for (let i = 1; i < road.pts.length; i++) {
          // The road's full width, against the plaza's open interior: touching the edge is fine.
          expect(overlap(segRect(road.pts[i - 1]!, road.pts[i]!), l.plaza), `${road.id} segment ${i}`).toBe(false)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(10)
  })

  it('cuts the hedge where a road passes', () => {
    const hedges = lay.districts.flatMap((d) => d.hedges.map(rectOf))
    for (const road of lay.roads) {
      for (let i = 1; i < road.pts.length; i++) {
        const seg = segRect(road.pts[i - 1]!, road.pts[i]!, 0.2)
        for (const h of hedges) expect(overlap(seg, h), road.id).toBe(false)
      }
    }
  })

  it('rejects a prerequisite that names no course, and duplicate course slugs', () => {
    const bad: Catalogue = { schools: [{ slug: 'a', title: 'A', courses: [course('x', 2, ['nope'])] }] }
    expect(() => buildCampusLayout(bad)).toThrow(/nope/)
    const dup: Catalogue = {
      schools: [
        { slug: 'a', title: 'A', courses: [course('x', 2)] },
        { slug: 'b', title: 'B', courses: [course('x', 2)] },
      ],
    }
    expect(() => buildCampusLayout(dup)).toThrow(/x/)
  })

  // The four quadrants around the plaza are its diagonal wedges: in this
  // projection they are exactly the screen quadrants (n upper right, e lower
  // right, s lower left, w upper left).
  const quadrant = (x: number, y: number) => (y <= -Math.abs(x) ? 'n' : y >= Math.abs(x) ? 's' : x < 0 ? 'w' : 'e')
  const centre = (r: Rect): [number, number] => [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2]
  const fourth: Catalogue['schools'][number] = { slug: 'arts', title: 'Arts', courses: [course('drawing', 4, ['algebra']), course('painting', 3)] }
  const balanceCases: [string, Catalogue][] = [
    ['3 schools', campusCatalogue],
    ['4 schools', { schools: [...campusCatalogue.schools, fourth] }],
  ]
  for (const [name, cat] of balanceCases) {
    it(`fills every quadrant around the plaza with a district or a park (${name})`, () => {
      const l = buildCampusLayout(cat)
      const filled = new Set<string>()
      for (const d of l.districts) filled.add(quadrant(...centre(d.rect)))
      for (const p of l.parks ?? []) {
        // A park is decoration, generated: benches, lamps, trees and a notice board.
        const kinds = new Set(l.decor.filter((k) => inside(rectOf(k.box), p.rect)).map((k) => k.kind))
        expect([...kinds].sort(), p.id).toEqual(['bench', 'lamp', 'notice', 'tree'])
        filled.add(quadrant(...centre(p.rect)))
      }
      expect([...filled].sort()).toEqual(['e', 'n', 's', 'w'])
    })

    it(`overlaps nothing: districts, parks, plaza, decoration, roads and walkways (${name})`, () => {
      const l = buildCampusLayout(cat)
      const areas = [l.plaza, ...l.districts.map((d) => d.rect), ...(l.parks ?? []).map((p) => p.rect)]
      for (let i = 0; i < areas.length; i++) {
        expect(inside(areas[i]!, l.ground), `area ${i} on the ground`).toBe(true)
        for (let j = i + 1; j < areas.length; j++) expect(overlap(areas[i]!, areas[j]!), `areas ${i} x ${j}`).toBe(false)
      }
      const decor = (l.decor ?? []).map((k) => ({ id: `${k.kind}@${k.box.x},${k.box.y}`, r: rectOf(k.box) }))
      expect(decor.length).toBeGreaterThan(0)
      const paths = [
        ...l.roads.flatMap((r) => r.pts.slice(1).map((b, i) => segRect(r.pts[i]!, b))),
        ...l.walkways.flatMap((w) => w.pts.slice(1).map((b, i) => segRect(w.pts[i]!, b, 1.5))),
      ]
      for (let i = 0; i < decor.length; i++) {
        const a = decor[i]!
        expect(inside(a.r, l.ground), a.id).toBe(true)
        expect(overlap(a.r, l.plaza), a.id).toBe(false)
        for (const d of l.districts) expect(overlap(a.r, d.rect), `${a.id} x ${d.id}`).toBe(false)
        for (const p of paths) expect(overlap(a.r, p), `${a.id} on a path`).toBe(false)
        for (let j = i + 1; j < decor.length; j++) expect(overlap(a.r, decor[j]!.r), `${a.id} x ${decor[j]!.id}`).toBe(false)
      }
    })
  }

  it('sizes the ground to what it holds, with the plaza near its middle', () => {
    for (const [, cat] of balanceCases) {
      const l = buildCampusLayout(cat)
      const w = l.ground.x1 - l.ground.x0
      const d = l.ground.y1 - l.ground.y0
      const [gx, gy] = centre(l.ground)
      expect(Math.abs(gx) / w, 'x balance').toBeLessThan(0.1)
      expect(Math.abs(gy) / d, 'y balance').toBeLessThan(0.1)
      // A district beside the plaza runs along the side it faces, rather than reaching away.
      for (const dl of l.districts) {
        const dw = dl.rect.x1 - dl.rect.x0
        const dd = dl.rect.y1 - dl.rect.y0
        if (dl.side === 'n' || dl.side === 's') expect(dw, dl.id).toBeGreaterThanOrEqual(dd)
        if (dl.side === 'w' || dl.side === 'e') expect(dd, dl.id).toBeGreaterThanOrEqual(dw)
      }
    }
  })

  it('lays out a larger campus without overlaps', () => {
    const big: Catalogue = {
      schools: Array.from({ length: 7 }, (_, i) => ({
        slug: `s${i}`,
        title: `School ${i}`,
        courses: Array.from({ length: 1 + (i % 4) }, (_, j) => course(`c${i}-${j}`, 9, i > 0 && j === 0 ? [`c${i - 1}-0`] : undefined)),
      })),
    }
    const l = buildCampusLayout(big)
    const ds = l.districts.map((d) => d.rect)
    for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) expect(overlap(ds[i]!, ds[j]!)).toBe(false)
    expect(l.roads).toHaveLength(6)
  })
})
