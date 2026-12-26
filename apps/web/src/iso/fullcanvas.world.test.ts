import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import type { Catalogue } from '../catalogue'
import { buildCampusLayout, type CampusLayout, type Rect } from './layout'
import { inBeach, inCrust, onLawn } from './pieces/ground/land'
import { HOUSES } from './pieces/ground/mainland'
import { PATH_KEEP_CLEAR } from './pieces/ground/paths'
import { POND_KEEP_CLEAR } from './pieces/ground/pond'
import { MAX_TREES } from './pieces/ground/trees'
import { LAND_SLOTS, slotCentre } from './slots'
import { planFor } from './planFixture'
import { buildWorld } from './world'
import { campusTestBudget } from '../test-campus-budget'

// Builds the fullest campus the peninsula seats.
campusTestBudget()

const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const far = buildWorld(campusCatalogue, layout, {}, campusDone, { band: 'far' })
const isTree = (id: string) => id.startsWith('tree/')

// Every slot of the peninsula holds a school of four halls: the fullest campus the land seats.
const big: Catalogue = {
  schools: LAND_SLOTS.map((slot, i) => ({
    slug: `s${i}`,
    title: `School ${i}`,
    slot,
    courses: Array.from({ length: 4 }, (_, j) => ({
      slug: `c${i}-${j}`,
      title: `Course ${i}-${j}`,
      seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }],
    })),
  })),
}

describe('the sea in the draw list', () => {
  it('has no ground sheet of grass and no wild tree: the sea is the backdrop, and the land is the peninsula', () => {
    expect(world.items.find((i) => i.id === 'ground')).toBeUndefined()
    expect(world.items.filter((i) => i.id.startsWith('tree-'))).toEqual([])
    // Nothing of the old districts and parks: no lawn, hedge, gate or signboard of a school, no bench, no notice board.
    const gone = layout.districts.flatMap((d) => [`${d.id}/lawn`, `${d.id}/gate`, `${d.id}/sign`, `${d.id}/hedge-0`])
    expect(world.items.filter((i) => gone.includes(i.id) || /^(bench|notice|park)/.test(i.id))).toEqual([])
  })

  it('paints the ground sheets before everything that stands', () => {
    expect(world.ground).toBeGreaterThan(0)
    expect(world.items[0]!.id).toBe('coast/shallows')
  })
})

describe('trees in the draw list', () => {
  const trees = world.items.filter((i) => isTree(i.id))

  it('stay under their cap of 110, on the demo campus and on the fullest campus the land seats', () => {
    expect(MAX_TREES).toBe(110)
    expect(trees.length).toBeGreaterThan(10)
    expect(trees.length).toBeLessThanOrEqual(MAX_TREES)
    const lay = buildCampusLayout(big)
    const w = buildWorld(big, lay, {}, new Set())
    expect(lay.districts).toHaveLength(5)
    expect(w.items.filter((i) => isTree(i.id)).length).toBeLessThanOrEqual(MAX_TREES) // rule: world-trees-under-cap
  })

  // Measured on 2026-12-24 with the demo fixture: 102 trees, 39 pine, 47 broadleaf and 16 cypress, as the spec's model has them.
  it('are groves of three kinds, 102 on the demo campus: pine, broadleaf and cypress', () => {
    const kinds: Record<string, number> = {}
    for (const t of trees) kinds[t.id.split('/')[1]!] = (kinds[t.id.split('/')[1]!] ?? 0) + 1
    expect(kinds).toEqual({ pine: 39, broadleaf: 47, cypress: 16 })
    expect(trees).toHaveLength(102)
    for (const t of trees) expect(t.shapes, t.id).toHaveLength(3)
  })

  it('are the same whatever order the catalogue lists the schools in', () => {
    const treesOf = (cat: Catalogue) => buildWorld(cat, buildCampusLayout(cat), {}, new Set()).items.filter((i) => isTree(i.id)).map((i) => i.id)
    const listed = treesOf(big)
    const backwards = treesOf({ schools: [...big.schools].reverse() })
    expect([...backwards].sort()).toEqual([...listed].sort())
  })

  it('stand on the lawn only, never on an empty plot, and are scenery', () => {
    for (const t of trees) {
      const [x, y] = [t.box.x + t.box.w / 2, t.box.y + t.box.d / 2]
      expect(onLawn(x, y), t.id).toBe(true)
      for (const r of layout.plotRects) expect(x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1, `${t.id} on a plot`).toBe(false)
      expect(t.inert, t.id).toBe(true)
    }
  })

  // The trees the world plants, not the sites the trees test plants for itself: none stands on a footpath or the strip of the lamps and seats.
  // Inference, measured: this check is a dead control. Dropping the PATH_KEEP_CLEAR spread from world.ts leaves it green, because the groves
  // never reach a path (the 102 trees do not change), so the wiring test below proves the spread instead.
  it('stand off the footpaths and the strip of the lamps and seats', () => {
    const boxes = trees.map((t) => ({ id: t.id, box: { x0: t.box.x, y0: t.box.y, x1: t.box.x + t.box.w, y1: t.box.y + t.box.d } }))
    for (const r of PATH_KEEP_CLEAR) for (const { id, box } of boxes) expect(box.x0 < r.x1 && r.x0 < box.x1 && box.y0 < r.y1 && r.y0 < box.y1, `${id} on a path`).toBe(false)
  })

  // The wiring: a rect added to PATH_KEEP_CLEAR over a tree the world plants takes that tree away, as T5 does with a grove.
  it('take their footprints from PATH_KEEP_CLEAR: a rect over a planted tree clears it', () => {
    const t = trees[0]!
    const over: Rect = { x0: t.box.x, y0: t.box.y, x1: t.box.x + t.box.w, y1: t.box.y + t.box.d }
    PATH_KEEP_CLEAR.push(over)
    try {
      const after = buildWorld(campusCatalogue, layout, {}, campusDone).items.filter((i) => isTree(i.id))
      for (const a of after) expect(meets(rect(a.box), over), `${a.id} on the added rect`).toBe(false) // rule: world-trees-off-the-paths
    } finally {
      PATH_KEEP_CLEAR.pop()
    }
  })

  // The same wiring for the pond: a rect added to POND_KEEP_CLEAR over a planted tree takes that tree away (T7).
  it('T7 take their footprints from POND_KEEP_CLEAR: a rect over a planted tree clears it', () => {
    const t = trees[0]!
    const over: Rect = { x0: t.box.x, y0: t.box.y, x1: t.box.x + t.box.w, y1: t.box.y + t.box.d }
    POND_KEEP_CLEAR.push(over)
    try {
      const after = buildWorld(campusCatalogue, layout, {}, campusDone).items.filter((i) => isTree(i.id))
      for (const a of after) expect(meets(rect(a.box), over), `${a.id} on the added rect`).toBe(false) // rule: world-trees-off-the-pond
    } finally {
      POND_KEEP_CLEAR.pop()
    }
  })

  // The whole box of every tree, not its centre: all four corners on the lawn and off the crust and the beach, and the box clear of the door
  // strip of every building, of every plot, of the quay aprons, the lighthouse and the houses (spec T3; rules trees-stand-on-the-lawn,
  // trees-off-the-door-strip). Run on the demo world and on the fullest world the land seats.
  const rect = (b: { x: number; y: number; w: number; d: number }): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
  const meets = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
  const checkBoxes = (lay: CampusLayout, items: typeof trees) => {
    expect(items.length).toBeGreaterThan(10)
    const strips = [...lay.buildings, ...lay.civics].map((b) => ({ x0: b.box.x, y0: b.box.y + b.box.d, x1: b.box.x + b.box.w, y1: b.box.y + b.box.d + 8 }))
    // The roundabout of every district and of the sports slot, 4.9 each way from the slot centre.
    const roundabouts = [{ i: 1, j: 0 }, ...lay.districts.map((d) => d.slot)].map((sl): Rect => {
      const c = slotCentre(sl)
      return { x0: c.x - 4.9, y0: c.y - 4.9, x1: c.x + 4.9, y1: c.y + 4.9 }
    })
    const clear: Rect[] = [...lay.plotRects, ...roundabouts, { x0: -32, y0: 92, x1: 32, y1: 96 }, { x0: 28, y0: 92, x1: 32, y1: 134 }, { x0: 144, y0: 144, x1: 148, y1: 148 }, ...HOUSES]
    for (const t of items) {
      for (const x of [t.box.x, t.box.x + t.box.w]) {
        for (const y of [t.box.y, t.box.y + t.box.d]) {
          expect(onLawn(x, y), `${t.id} corner ${x},${y} on the lawn`).toBe(true)
          expect(inCrust(x, y) || inBeach(x, y), `${t.id} corner ${x},${y} in the crust or the beach`).toBe(false)
        }
      }
      const box = rect(t.box)
      strips.forEach((s, k) => expect(meets(box, s), `${t.id} in the door strip ${k}`).toBe(false))
      clear.forEach((r, k) => expect(meets(box, r), `${t.id} on the clear rect ${k}`).toBe(false))
    }
  }

  it('have their whole box on the lawn and clear of every door strip, plot, apron, the lighthouse and the houses, on the demo world', () => {
    checkBoxes(layout, trees)
  })

  it('have their whole box on the lawn and clear of every door strip, plot, apron, the lighthouse and the houses, on the fullest world', () => {
    const lay = buildCampusLayout(big)
    checkBoxes(lay, buildWorld(big, lay, {}, new Set()).items.filter((i) => isTree(i.id)))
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

// Measured on 2026-12-24 with the demo fixture and no bookmarked folder, on the peninsula with the ground and still things of the life layer
// and the movers of the life layer (LLS-171 slice 2, sub slices C and D: the footpath, the chimney and smoke, the vans, scooters, gulls and walkers, and in
// the near band the seats, lamps, crates and people standing):
// LLS-184 (2026-12-26): the Stadium at 20 by 14 changes no item count (430 near, 396 far, as below); drawn by a picture it is 2 items fewer in each band (doc-19 section 2), so the ceilings need no room for the art.
// 424 items in the near band and 394 in the far band, of which 19 were ground sheets. Measured on 2026-12-25 with the ground slice (the pond, three reeds, the duck and the shadows sheet): 430 near, 396 far, of which 21 are ground sheets in each band. The ceilings are the counts plus 5: room for a few bookmarked folders, not for a new kind of scenery.
// G5: the one shadow polygon stays small. Measured on 2026-12-25: 1190 points on the demo campus and 1310 on the fullest campus the land seats (134 rings); they were 1166 and 1286 before the Stadium's shadow took the bowl's 32 points. Measured again 2026-12-26 with the Stadium at 20 by 14 and its bowl at 24 points (LLS-184): 1182 and 1302.
const SHADOW_POINTS_CEILING = 1400 // rule: shadow-points-under-ceiling
describe('the shadow sheet on the fullest campus', () => {
  it('G5 keeps the shadow polygon under its ceiling, as one item of one shape', () => {
    const lay = buildCampusLayout(big)
    const w = buildWorld(big, lay, {}, new Set())
    const sheets = w.items.filter((i) => i.id === 'shadows')
    expect(sheets).toHaveLength(1)
    expect(sheets[0]!.shapes).toHaveLength(1)
    const points = (sheets[0]!.shapes[0] as { pts: number[] }).pts.length / 2
    expect(points).toBeLessThanOrEqual(SHADOW_POINTS_CEILING)
  })
})

describe('the draw list ceilings', () => {
  it('keeps the whole draw list of the demo campus under its ceiling, in each band', () => {
    expect(world.items.length).toBeLessThanOrEqual(NEAR_CEILING)
    expect(far.items.length).toBeLessThanOrEqual(FAR_CEILING)
    expect(far.items.length).toBeLessThan(world.items.length)
  })

  it('grows with a school by its yard and its halls only: boats, buses, trees and waves do not grow', () => {
    const lay = buildCampusLayout(big)
    const w = buildWorld(big, lay, {}, new Set())
    const count = (items: typeof w.items, re: RegExp) => items.filter((i) => re.test(i.id)).length
    for (const re of [/^bus-/, /^(sail-boat|row-boat|fishing-boat|ferry)-/, /^waves$/, /^lighthouse/, /^pier\//, /^buoy\//, /^breakwater\//, /^mainland\//]) {
      expect(count(w.items, re), String(re)).toBeLessThanOrEqual(count(world.items, re))
    }
  })
})

// LLS-171 slice 2: what the life layer stands on the land shares no volume with anything else that stands, on the fullest campus.
describe('the life layer on the fullest campus', () => {
  const LIFE = /^(seat|stander|crates|van|smoke|walker|scooter|gull)\/|^lamp-.*\.4$|^lamp-.*-95\.4$/
  const meet = (a: { x: number; y: number; z: number; w: number; d: number; h: number }, b: typeof a) =>
    a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.d - 1e-6 && b.y < a.y + a.d - 1e-6 && a.z < b.z + b.h - 1e-6 && b.z < a.z + a.h - 1e-6

  it('F3 shares no volume with the 800 or so standing boxes of five schools of four halls', () => {
    const lay = buildCampusLayout(big)
    const w = buildWorld(big, lay, {}, new Set())
    const items = w.items.slice(w.ground)
    const life = items.filter((i) => LIFE.test(i.id))
    expect(life.length).toBeGreaterThanOrEqual(25)
    const hits = life.flatMap((a) => items.filter((b) => b !== a && meet(a.box, b.box)).map((b) => `${a.id} x ${b.id}`))
    expect(hits.slice(0, 10)).toEqual([])
  })

  it('reports a walker through the fountain (the control)', () => {
    const lay = buildCampusLayout(big)
    const items = buildWorld(big, lay, {}, new Set()).items
    const fountain = items.find((i) => i.id === 'fountain')!
    const walker = { x: fountain.box.x + 0.5, y: fountain.box.y + 0.5, z: fountain.box.z, w: 0.3, d: 0.3, h: 1.7 }
    expect(meet(walker, fountain.box)).toBe(true)
  })
})

const NEAR_CEILING = 435
const FAR_CEILING = 401

// W3, the campus catalogue spec: the demo with the plan adds one ground sheet for each of its 5 annex sites and one for the slabs in the
// Mathematics yard, so 436 items near and 402 far (measured 2026-12-26, five more than the ceilings above give room for the plan itself).
// The ceilings are the counts plus 5.
describe('the draw list ceilings with the plan', () => {
  const planned = buildCampusLayout(campusCatalogue, undefined, planFor(campusCatalogue))
  const nearPlan = buildWorld(campusCatalogue, planned, {}, campusDone)
  const farPlan = buildWorld(campusCatalogue, planned, {}, campusDone, { band: 'far' })
  it('W3 keeps the demo with its planned schools under 441 items near and 407 far', () => {
    expect(nearPlan.items.length).toBe(world.items.length + 6)
    expect(farPlan.items.length).toBe(far.items.length + 6)
    expect(nearPlan.items.length).toBeLessThanOrEqual(NEAR_CEILING + 6)
    expect(farPlan.items.length).toBeLessThanOrEqual(FAR_CEILING + 6)
  })
})
