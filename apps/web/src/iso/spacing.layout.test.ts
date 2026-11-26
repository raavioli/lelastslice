import { describe, expect, it } from 'vitest'
import type { Catalogue, Slot } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import { buildCampusLayout, ISLAND_GAP, reachOf, tooClose, type CampusLayout } from './layout'
import { TILE, tileBounds, tilesOf } from './pieces/ground/island'
import { TRUNK_RUN } from './pieces/roads/network'
import { freeSlots, PITCH, slotCentre, slotOrder } from './slots'
import { campusTestBudget } from '../test-campus-budget'

// Lays out campuses of twenty four schools, several times slower under load.
campusTestBudget()

const courses = (school: string, n: number) =>
  Array.from({ length: n }, (_, k) => ({ slug: `${school}-c${k}`, title: `Course ${k}`, seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }] }))
const campusOn = (slots: Slot[], halls: (k: number) => number): Catalogue => ({
  schools: slots.map((slot, k) => ({ slug: `s${k}`, title: `School ${k}`, slot, courses: courses(`s${k}`, halls(k)) })),
})

// courses/campus.json as it stands: two schools, one course each.
const REAL = campusOn([{ i: -1, j: 0 }, { i: 0, j: 1 }], () => 1)
const CAMPUSES: [string, Catalogue][] = [
  ['the demo fixture', campusCatalogue],
  ['courses/campus.json', REAL],
  ['no school at all', { schools: [] }],
  ['every slot of rings 1 to 3, four halls each', campusOn(slotOrder(3), () => 4)],
  ['every slot of rings 1 and 2, one to four halls', campusOn(slotOrder(2), (k) => 1 + (k % 4))],
]

// The least water between two islands, in coast tiles, counted along x or along y, whichever is more.
function waterBetween(a: CampusLayout['islands'][number], b: CampusLayout['islands'][number]): number {
  let least = Infinity
  const bs = tilesOf(b.tiles)
  for (const [i, j] of tilesOf(a.tiles)) for (const [p, q] of bs) least = Math.min(least, Math.max(Math.abs(i - p), Math.abs(j - q)) - 1)
  return least
}

describe('the islands keep their own shore', () => {
  it('asks for 8 world units, two coast tiles, of water between any two islands', () => {
    expect(ISLAND_GAP).toBe(8)
    expect(ISLAND_GAP).toBe(2 * TILE)
  })

  for (const [name, cat] of CAMPUSES) {
    describe(name, () => {
      const lay = buildCampusLayout(cat)

      it('the gap rule: no tile of one island lies within two coast tiles of a tile of another, for every pair shown', () => {
        const bad: string[] = []
        for (let a = 0; a < lay.islands.length; a++) {
          for (let b = a + 1; b < lay.islands.length; b++) {
            const [p, q] = [lay.islands[a]!, lay.islands[b]!]
            // Islands far apart need no tile by tile count.
            const [r, s] = [tileBounds(p.tiles), tileBounds(q.tiles)]
            if (r.x1 + 3 * TILE <= s.x0 || s.x1 + 3 * TILE <= r.x0 || r.y1 + 3 * TILE <= s.y0 || s.y1 + 3 * TILE <= r.y0) continue
            if (waterBetween(p, q) < 2) bad.push(`${p.id} x ${q.id}`)
            expect(tooClose(p.tiles, q.tiles), `${p.id} x ${q.id}`).toBe(waterBetween(p, q) < 2)
          }
        }
        expect(bad).toEqual([])
      })

      it('keeps every island on a slot inside the reach of its slot: 50 on the long side, 6 on the short one, 30 up and 26 down', () => {
        let seen = 0
        for (const isl of lay.islands) {
          if (!isl.slot) continue // the islet is off the lattice
          const [b, r] = [tileBounds(isl.tiles), reachOf(isl.slot)]
          seen++
          expect([b.x0 >= r.x0, b.y0 >= r.y0, b.x1 <= r.x1, b.y1 <= r.y1], `${isl.id}: tiles ${JSON.stringify(b)}, reach ${JSON.stringify(r)}`).toEqual([true, true, true, true])
          // An empty plot is short both ways along x.
          if (isl.kind === 'plot') expect([b.x0 >= isl.centre.x - 6, b.x1 <= isl.centre.x + 6], isl.id).toEqual([true, true])
        }
        expect(seen).toBe(lay.islands.length - 1)
      })

      it('shows the hub, the sports island, the islet, one island for each school and the first 8 free slots as empty plots', () => {
        const slots = cat.schools.map((s) => s.slot!)
        const plots = freeSlots(slots, 8)
        expect(lay.plots.map((p) => p.slot)).toEqual(plots)
        expect(lay.plots.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
        expect(lay.islands.map((i) => i.kind)).toEqual(['hub', 'sports', 'islet', ...slots.map(() => 'school'), ...plots.map(() => 'plot')])
        for (const p of lay.plots) expect(lay.islands.find((i) => i.id === p.hit)).toMatchObject({ kind: 'plot', centre: slotCentre(p.slot), hit: p.hit })
      })

      it('runs both trunks 102 world units past the last slot shown, the same both ways', () => {
        const shown = [{ i: 1, j: 0 }, ...cat.schools.map((s) => s.slot!), ...lay.plots.map((p) => p.slot)]
        const reach = Math.max(...shown.map((s) => Math.max(Math.abs(s.i), Math.abs(s.j))))
        expect(TRUNK_RUN).toBe(102)
        for (const id of ['trunk/x', 'trunk/y']) expect(lay.network.roads.find((r) => r.id === id)).toMatchObject({ from: -(PITCH * reach + TRUNK_RUN), to: PITCH * reach + TRUNK_RUN })
      })

      it('ends every bridge span on land, or where a trunk runs off the picture, or at a road that meets it over water', () => {
        const land = new Set(lay.islands.flatMap((i) => [...i.tiles]))
        const dry = (x: number, y: number) => land.has(`${Math.round(x / TILE)},${Math.round(y / TILE)}`)
        expect(lay.spans.length).toBeGreaterThan(0)
        for (const s of lay.spans) {
          const road = lay.network.roads.find((r) => r.id === s.road)!
          const at = (t: number): [number, number] => (s.axis === 'x' ? [t, s.at] : [s.at, t])
          if (!s.joinFrom && s.from > road.from) expect(dry(...at(s.from)), `${s.id} starts on land`).toBe(true)
          if (!s.joinTo && s.to < road.to) expect(dry(...at(s.to)), `${s.id} ends on land`).toBe(true)
        }
      })

      it('is deterministic', () => {
        const again = buildCampusLayout(cat)
        expect(again.islet).toEqual(lay.islet)
        expect(again.spans).toEqual(lay.spans)
        expect(again.frame).toEqual(lay.frame)
      })
    })
  }

  it('gives the reach by the side of the plaza a slot is on', () => {
    expect(reachOf({ i: 0, j: 0 })).toEqual({ x0: -50, y0: -30, x1: 50, y1: 26 })
    expect(reachOf({ i: 0, j: 1 })).toEqual({ x0: -50, y0: 34, x1: 50, y1: 90 })
    expect(reachOf({ i: 1, j: 0 })).toEqual({ x0: 58, y0: -30, x1: 114, y1: 26 })
    expect(reachOf({ i: -1, j: 0 })).toEqual({ x0: -114, y0: -30, x1: -58, y1: 26 })
    expect(reachOf({ i: 2, j: -1 })).toEqual({ x0: 122, y0: -94, x1: 178, y1: -38 })
  })

  it('seats one to four halls inside the reach on a slot west of the plaza, in its column and east of it', () => {
    for (const slot of [{ i: -1, j: 0 }, { i: 0, j: 1 }, { i: 2, j: -1 }]) {
      for (const n of [1, 2, 3, 4]) {
        const lay = buildCampusLayout(campusOn([slot], () => n))
        const [b, r] = [tileBounds(lay.districts[0]!.island.tiles), reachOf(slot)]
        expect(lay.buildings).toHaveLength(n)
        expect([b.x0 >= r.x0, b.y0 >= r.y0, b.x1 <= r.x1, b.y1 <= r.y1], `${n} halls on ${slot.i}, ${slot.j}: tiles ${JSON.stringify(b)}, reach ${JSON.stringify(r)}`).toEqual([true, true, true, true])
        for (const h of lay.buildings) expect([h.box.x >= b.x0, h.box.y >= b.y0, h.box.x + h.box.w <= b.x1, h.box.y + h.box.d <= b.y1], h.id).toEqual([true, true, true, true])
      }
    }
  })

  it('records the hub and the sports island of the demo fixture as the spec has them', () => {
    const lay = buildCampusLayout(campusCatalogue)
    const of = (id: string) => tileBounds(lay.islands.find((i) => i.id === id)!.tiles)
    // The hub: 50 west to 42 east of its centre, 30 up to 26 down. The sports island, centre (64, 0): 6 west to 42 east.
    expect(of('hub')).toEqual({ x0: -50, y0: -30, x1: 42, y1: 26 })
    expect(of('sports')).toEqual({ x0: 58, y0: -30, x1: 106, y1: 26 })
  })

  it('keeps the helper honest: tooClose says yes at one tile of water and no at two', () => {
    const a = new Set(['0,0'])
    expect(tooClose(a, new Set(['2,0']))).toBe(true)
    expect(tooClose(a, new Set(['2,2']))).toBe(true)
    expect(tooClose(a, new Set(['3,0']))).toBe(false)
    expect(tooClose(a, new Set(['0,-3']))).toBe(false)
  })
})
