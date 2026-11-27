import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import type { Catalogue } from '../catalogue'
import { buildCampusLayout } from './layout'
import { MAX_ISLAND_TREES } from './pieces/ground/islandTrees'
import { tileAt, tileKey } from './pieces/ground/island'
import { slotOrder } from './slots'
import { buildWorld } from './world'
import { campusTestBudget } from '../test-campus-budget'

// Builds a campus of 30 schools.
campusTestBudget()

const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const far = buildWorld(campusCatalogue, layout, {}, campusDone, { band: 'far' })
const isTree = (id: string) => id.startsWith('tree/')

// Thirty schools, one to four courses each, on the first thirty slots in slot order.
const SLOTS = slotOrder(5)
const big: Catalogue = {
  schools: Array.from({ length: 30 }, (_, i) => ({
    slug: `s${i}`,
    title: `School ${i}`,
    slot: SLOTS[i]!,
    courses: Array.from({ length: 1 + (i % 4) }, (_, j) => ({
      slug: `c${i}-${j}`,
      title: `Course ${i}-${j}`,
      seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }],
    })),
  })),
}

describe('the sea in the draw list', () => {
  it('has no ground sheet of grass and no wild tree: the sea is the backdrop, and land is islands', () => {
    expect(world.items.find((i) => i.id === 'ground')).toBeUndefined()
    expect(world.items.filter((i) => i.id.startsWith('tree-'))).toEqual([])
    // Nothing of the old districts and parks: no lawn, hedge, gate or signboard of a school, no bench, no notice board.
    const gone = layout.districts.flatMap((d) => [`${d.id}/lawn`, `${d.id}/gate`, `${d.id}/sign`, `${d.id}/hedge-0`])
    expect(world.items.filter((i) => gone.includes(i.id) || /^(bench|notice|park)/.test(i.id))).toEqual([])
  })

  it('paints the ground sheets before everything that stands', () => {
    expect(world.ground).toBeGreaterThan(0)
    expect(world.items[0]!.id.startsWith('shore/')).toBe(true)
  })
})

describe('island trees in the draw list', () => {
  const trees = world.items.filter((i) => isTree(i.id))

  it('stay under their cap of 60, on the demo campus and on a campus of 30 schools', () => {
    expect(MAX_ISLAND_TREES).toBe(60)
    expect(trees.length).toBeGreaterThan(10)
    expect(trees.length).toBeLessThanOrEqual(MAX_ISLAND_TREES)
    const lay = buildCampusLayout(big)
    const w = buildWorld(big, lay, {}, new Set())
    expect(lay.districts).toHaveLength(30)
    // The cap binds: the big campus has land for many more.
    expect(w.items.filter((i) => isTree(i.id))).toHaveLength(MAX_ISLAND_TREES)
  })

  // The A4 look (spec, "The A4 look", item 5). Before this pass the demo campus held 6 groves and clusters and 30 palms.
  it('are mostly round groves and clusters, on every island that has room: 25 at least on the demo campus, 3 at least on each island but the islet', () => {
    const round = trees.filter((t) => t.shapes.length === 4)
    expect(round.length).toBeGreaterThanOrEqual(25) // rule: demo-campus-groves
    expect(trees.length - round.length).toBeLessThanOrEqual(round.length / 2)
    for (const isl of layout.islands.filter((i) => i.kind !== 'plot')) {
      const on = round.filter((t) => isl.tiles.has(tileKey(...tileAt(t.box.x + t.box.w / 2, t.box.y + t.box.d / 2))))
      expect(on.length, isl.id).toBeGreaterThanOrEqual(isl.kind === 'islet' ? 1 : 3)
    }
  })

  it('are kept, when the cap binds, for the schools first in slot order, whatever order the catalogue lists the schools in', () => {
    const treesOf = (cat: Catalogue) => buildWorld(cat, buildCampusLayout(cat), {}, new Set()).items.filter((i) => isTree(i.id)).map((i) => i.id)
    const listed = treesOf(big)
    const backwards = treesOf({ schools: [...big.schools].reverse() })
    expect(listed).toHaveLength(MAX_ISLAND_TREES)
    expect([...backwards].sort()).toEqual([...listed].sort())
  })

  it('stand on island land only, never on an empty plot, and are scenery', () => {
    const land = new Set(layout.islands.filter((i) => i.kind !== 'plot').flatMap((i) => [...i.tiles]))
    for (const t of trees) {
      const [x, y] = [t.box.x + t.box.w / 2, t.box.y + t.box.d / 2]
      expect(land.has(tileKey(...tileAt(x, y))), t.id).toBe(true)
      expect(t.inert, t.id).toBe(true)
    }
  })

  it('stand on no building, no road and no label anchor', () => {
    const feet = [...layout.buildings, ...layout.civics].map((b) => b.box)
    for (const t of trees) {
      const [x, y] = [t.box.x + t.box.w / 2, t.box.y + t.box.d / 2]
      for (const b of feet) expect(x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.d, `${t.id} on a building`).toBe(false)
      for (const r of layout.network.roads) {
        const [across, along] = r.axis === 'x' ? [y, x] : [x, y]
        expect(Math.abs(across - r.at) < 4.6 && along > r.from && along < r.to, `${t.id} on ${r.id}`).toBe(false)
      }
      for (const l of world.labels) expect(Math.abs(l.at.x - x) < 0.5 && Math.abs(l.at.y - y) < 0.5, `${l.id} under ${t.id}`).toBe(false)
    }
  })
})

// Measured on 2026-11-13 with the demo fixture and no bookmarked folder: 394 items in the near band and 389 in the far band, of which 35 are ground sheets.
// The ceilings leave room for a few bookmarked folders, not for a new kind of scenery.
// Measured again on 2026-11-17, after the look pass: 395 and 390, one more tree. The ceilings did not move.
describe('the draw list ceilings', () => {
  it('keeps the whole draw list of the demo campus under its ceiling, in each band', () => {
    expect(world.items.length).toBeLessThanOrEqual(NEAR_CEILING)
    expect(far.items.length).toBeLessThanOrEqual(FAR_CEILING)
    expect(far.items.length).toBeLessThan(world.items.length)
  })

  it('grows with a school by its island and its halls only: boats, buses, trees and waves do not grow', () => {
    const lay = buildCampusLayout(big)
    const w = buildWorld(big, lay, {}, new Set())
    const count = (items: typeof w.items, re: RegExp) => items.filter((i) => re.test(i.id)).length
    for (const re of [/^bus-/, /^(sail-boat|row-boat|fishing-boat|ferry)-/, /^waves$/, /^lighthouse/, /^dock\//, /^buoy\//]) {
      expect(count(w.items, re), String(re)).toBeLessThanOrEqual(count(world.items, re))
    }
  })
})

const NEAR_CEILING = 400
const FAR_CEILING = 395
