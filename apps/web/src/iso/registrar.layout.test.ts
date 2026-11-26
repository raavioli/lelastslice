import { describe, expect, it } from 'vitest'
import type { Catalogue } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import type { Box3 } from './iso'
import { BD, BW, buildCampusLayout, ROAD_W, WALL_H, type Rect } from './layout'
import { ISLAND_TOP, TILE, tileAt, tileKey } from './pieces/ground/island'
import { EDGE } from './pieces/roads/network'
import { slotOrder } from './slots'
import { campusTestBudget } from '../test-campus-budget'

campusTestBudget()

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })

const crowded: Catalogue = {
  schools: slotOrder(2).map((slot, k) => ({
    slug: `s${k}`,
    title: `School ${k}`,
    slot,
    courses: [{ slug: `c${k}`, title: `Course ${k}`, seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }], ...(k > 0 ? { prerequisites: [`c${k - 1}`] } : {}) }],
  })),
}

const CAMPUSES: [string, Catalogue][] = [
  ['the demo fixture', campusCatalogue],
  ['no school at all', { schools: [] }],
  ['a school on every slot of rings 1 and 2', crowded],
]

describe('the Registrar layout', () => {
  for (const [name, cat] of CAMPUSES) {
    describe(name, () => {
      const lay = buildCampusLayout(cat)
      const reg = rectOf(lay.registrar.box)

      it('has a Registrar building of the fixed building size, on the island top', () => {
        expect(lay.registrar).toMatchObject({ id: 'registrar', title: "Registrar's Office", box: { w: BW, d: BD, h: WALL_H, z: ISLAND_TOP } })
        expect(lay.civics[0]).toBe(lay.registrar)
      })

      it('stands on the hub island, a coast tile of land all round it, beside the plaza', () => {
        const hub = lay.islands.find((i) => i.kind === 'hub')!
        for (let x = reg.x0 - TILE; x <= reg.x1 + TILE; x += TILE / 2) {
          for (let y = reg.y0 - TILE; y <= reg.y1 + TILE; y += TILE / 2) expect(hub.tiles.has(tileKey(...tileAt(x, y))), `${x}, ${y}`).toBe(true)
        }
        const gap = Math.max(lay.plaza.x0 - reg.x1, reg.x0 - lay.plaza.x1, lay.plaza.y0 - reg.y1, reg.y0 - lay.plaza.y1)
        expect(gap).toBeGreaterThan(0)
        expect(gap).toBeLessThanOrEqual(8)
      })

      it('overlaps no plaza, road, course building, place or prerequisite road', () => {
        expect(overlap(reg, lay.plaza)).toBe(false)
        for (const r of lay.network.roads) {
          const k: Rect = r.axis === 'x' ? { x0: r.from, y0: r.at - EDGE, x1: r.to, y1: r.at + EDGE } : { x0: r.at - EDGE, y0: r.from, x1: r.at + EDGE, y1: r.to }
          expect(overlap(reg, k), r.id).toBe(false)
        }
        for (const b of [...lay.buildings, ...lay.places]) expect(overlap(reg, rectOf(b.box)), b.id).toBe(false)
        for (const road of lay.roads) {
          for (let i = 1; i < road.pts.length; i++) {
            const [a, b] = [road.pts[i - 1]!, road.pts[i]!]
            const seg: Rect = { x0: Math.min(a[0], b[0]) - ROAD_W / 2, y0: Math.min(a[1], b[1]) - ROAD_W / 2, x1: Math.max(a[0], b[0]) + ROAD_W / 2, y1: Math.max(a[1], b[1]) + ROAD_W / 2 }
            expect(overlap(reg, seg), road.id).toBe(false)
          }
        }
      })

      it('faces a visible side, with its door point just outside the door', () => {
        const [px, py] = lay.registrar.doorPt
        if (lay.registrar.door === 'y') expect(py > reg.y1 && py <= reg.y1 + 3 && px > reg.x0 && px < reg.x1).toBe(true)
        else expect(px > reg.x1 && px <= reg.x1 + 3 && py > reg.y0 && py < reg.y1).toBe(true)
      })
    })
  }

  it('stands at the same place however many schools there are: the hub does not move', () => {
    expect(buildCampusLayout(crowded).registrar).toEqual(buildCampusLayout(campusCatalogue).registrar)
  })

  it('keeps the helper honest: a rectangle on the plaza overlaps it', () => {
    const lay = buildCampusLayout(campusCatalogue)
    expect(overlap({ x0: -1, y0: -1, x1: 1, y1: 1 }, lay.plaza)).toBe(true)
  })
})
