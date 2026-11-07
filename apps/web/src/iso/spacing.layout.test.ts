import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import type { Box3 } from './iso'
import { buildCampusLayout, MIN_GAP, ROAD_W, T, type CampusLayout, type Rect } from './layout'
import { campusTestBudget } from '../test-campus-budget'

// Builds campuses of 30 schools: about 1 s idle per build, several times that under load.
campusTestBudget()

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
const gap = (a: Rect, b: Rect) => Math.max(0, b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1)
const strips = (pts: [number, number][], half: number): Rect[] =>
  pts.slice(1).map((b, i) => {
    const a = pts[i]!
    return { x0: Math.min(a[0], b[0]) - half, y0: Math.min(a[1], b[1]) - half, x1: Math.max(a[0], b[0]) + half, y1: Math.max(a[1], b[1]) + half }
  })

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

const CAMPUSES: [string, Catalogue][] = [['the sample campus', campusCatalogue], ...[0, 1, 2, 3, 4, 5, 7, 9, 12, 30].map((n): [string, Catalogue] => [`${n} schools`, campusOf(n)])]

// Tree ceilings: the counts measured with the full canvas ground, with a little headroom.
const TREE_CEILING: Record<string, number> = { 'the sample campus': 450 }

describe('the campus gives its districts room', () => {
  it('asks for at least 16 world units (two tiles) between any two areas', () => {
    expect(MIN_GAP).toBeGreaterThanOrEqual(2 * T)
  })

  for (const [name, cat] of CAMPUSES) {
    describe(name, () => {
      const lay = buildCampusLayout(cat)
      const areas = (l: CampusLayout) => [...l.districts.map((d) => ({ id: d.id, r: d.rect })), ...l.parks.map((p) => ({ id: p.id, r: p.rect }))]

      it('keeps every district and park 16 from every other and from the plaza', () => {
        const as = areas(lay)
        for (let i = 0; i < as.length; i++) {
          expect(gap(as[i]!.r, lay.plaza), `${as[i]!.id} x plaza`).toBeGreaterThanOrEqual(16)
          for (let j = i + 1; j < as.length; j++) expect(gap(as[i]!.r, as[j]!.r), `${as[i]!.id} x ${as[j]!.id}`).toBeGreaterThanOrEqual(16)
        }
      })

      it('keeps the Registrar and every amenity 16 from every district and park', () => {
        for (const c of lay.civics) for (const a of areas(lay)) expect(gap(rectOf(c.box), a.r), `${c.id} x ${a.id}`).toBeGreaterThanOrEqual(16)
      })

      it('is deterministic, decoration included', () => {
        expect(buildCampusLayout(cat)).toEqual(lay)
      })
    })
  }
})

describe('the ground fills the canvas with a jungle edge', () => {
  for (const [name, cat] of CAMPUSES) {
    describe(name, () => {
      const lay = buildCampusLayout(cat)
      const placed: Rect[] = [lay.plaza, ...lay.districts.map((d) => d.rect), ...lay.parks.map((p) => p.rect), ...lay.civics.map((c) => rectOf(c.box))]
      const trees = lay.decor.filter((k) => k.kind === 'tree')

      it('reaches at least 4 tiles past everything on the campus', () => {
        for (const r of placed) {
          expect(r.x0 - lay.ground.x0).toBeGreaterThanOrEqual(4 * T)
          expect(r.y0 - lay.ground.y0).toBeGreaterThanOrEqual(4 * T)
          expect(lay.ground.x1 - r.x1).toBeGreaterThanOrEqual(4 * T)
          expect(lay.ground.y1 - r.y1).toBeGreaterThanOrEqual(4 * T)
        }
      })

      it('puts no tree on a road, walkway, district, plaza, civic building, hedge, gate or signboard, or on another tree', () => {
        const paths = [...lay.roads.flatMap((r) => strips(r.pts, ROAD_W / 2)), ...lay.walkways.flatMap((w) => strips(w.pts, 1.5))]
        const solid = [lay.plaza, ...lay.districts.map((d) => d.rect),...lay.civics.map((c) => rectOf(c.box)), ...lay.districts.map((d) => rectOf(d.sign)), ...lay.districts.flatMap((d) => d.hedges.map(rectOf))]
        expect(trees.length).toBeGreaterThan(0)
        // Plain loops that remember the first offence: an expect() per tree pair (about 500 000 of them
        // at 30 schools) cost seconds on its own, and a loaded machine turned seconds into a timeout.
        let offence: string | null = null
        const boxes = trees.map((t) => rectOf(t.box))
        for (let i = 0; i < boxes.length && offence === null; i++) {
          const r = boxes[i]!
          if (!(r.x0 >= lay.ground.x0 && r.y0 >= lay.ground.y0 && r.x1 <= lay.ground.x1 && r.y1 <= lay.ground.y1)) offence = `tree ${i} off the ground`
          else if (paths.some((p) => overlap(r, p))) offence = `tree ${i} on a path`
          else {
            const s = solid.find((q) => overlap(r, q))
            if (s) offence = `tree ${i} on ${JSON.stringify(s)}`
            else {
              const j = boxes.findIndex((o, k) => k > i && overlap(r, o))
              if (j >= 0) offence = `tree ${i} x ${j}`
            }
          }
        }
        expect(offence).toBeNull()
      })

      it('grows denser toward the edge: the outer 3 tiles hold at least twice the trees per free area of the inside', () => {
        const band = 3 * T
        const nearEdge = (x: number, y: number) => Math.min(x - lay.ground.x0, lay.ground.x1 - x, y - lay.ground.y0, lay.ground.y1 - y) <= band
        const busy = [...placed, ...lay.roads.flatMap((r) => strips(r.pts, ROAD_W / 2)), ...lay.walkways.flatMap((w) => strips(w.pts, 1.5))]
        const free = { edge: 0, inner: 0 }
        for (let x = lay.ground.x0 + 1; x < lay.ground.x1; x += 2) {
          for (let y = lay.ground.y0 + 1; y < lay.ground.y1; y += 2) {
            const p: Rect = { x0: x - 0.01, y0: y - 0.01, x1: x + 0.01, y1: y + 0.01 }
            if (busy.some((b) => overlap(b, p))) continue
            free[nearEdge(x, y) ? 'edge' : 'inner']++
          }
        }
        const count = { edge: 0, inner: 0 }
        for (const t of trees) {
          const r = rectOf(t.box)
          count[nearEdge((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2) ? 'edge' : 'inner']++
        }
        expect(free.edge).toBeGreaterThan(0)
        expect(free.inner).toBeGreaterThan(0)
        expect(count.edge / free.edge, `edge ${count.edge}/${free.edge}, inner ${count.inner}/${free.inner}`).toBeGreaterThanOrEqual(2 * (count.inner / free.inner))
      })

      it('plants a bounded number of trees: at most one per tile of ground, and under the ceiling', () => {
        const tiles = ((lay.ground.x1 - lay.ground.x0) / T) * ((lay.ground.y1 - lay.ground.y0) / T)
        expect(trees.length).toBeLessThanOrEqual(tiles)
        // Scattered trees are capped at 1000; a park adds a few dozen of its own.
        expect(trees.length).toBeLessThanOrEqual(1200)
        const ceiling = TREE_CEILING[name]
        if (ceiling !== undefined) expect(trees.length).toBeLessThanOrEqual(ceiling)
      })
    })
  }
})
