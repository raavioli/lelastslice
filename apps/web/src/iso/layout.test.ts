import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Catalogue, Course, Slot } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import type { Box3 } from './iso'
import { BD, BW, buildCampusLayout, ROAD_W, WALL_H, type Rect } from './layout'
import { screenBounds } from './iso'
import { ISLAND_TOP } from './pieces/ground/island'
import { LAND_RING, MAINLAND_Y, onLand, onLawn } from './pieces/ground/land'
import { RE } from './pieces/roads/network'
import { LAND_SLOTS, PITCH, slotCentre } from './slots'
import { campusTestBudget } from '../test-campus-budget'
import { liveCatalogue, planFor } from './planFixture'
import type { PlanOnMap } from './planSites'
import { ANNEX_SITES } from './pieces/ground/annex'
import { MAX_SLABS, slabRings, YARD_STRIP } from './pieces/ground/slabs'

// Laying out whole campuses is heavy work, several times slower under load.
campusTestBudget()

const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const rectOf = (b: Box3): Rect => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })

// The ground rectangle a road segment covers.
function segRect(a: [number, number], b: [number, number], half = ROAD_W / 2): Rect {
  return { x0: Math.min(a[0], b[0]) - half, y0: Math.min(a[1], b[1]) - half, x1: Math.max(a[0], b[0]) + half, y1: Math.max(a[1], b[1]) + half }
}

const course = (slug: string, prerequisites?: string[]): Course => ({
  slug,
  title: slug,
  seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }],
  ...(prerequisites ? { prerequisites } : {}),
})
const school = (slug: string, slot: Slot | undefined, courses: Course[]) => ({ slug, title: slug, ...(slot ? { slot } : {}), courses })

// Whether a world point is on a road of the network: on a lattice line a road runs along, inside the road's length.
const onNetwork = (lay: { network: { roads: { axis: 'x' | 'y'; at: number; from: number; to: number }[] } }, x: number, y: number) =>
  lay.network.roads.some((r) => (r.axis === 'x' ? y === r.at && x >= r.from && x <= r.to : x === r.at && y >= r.from && y <= r.to))
// Every corner of a rect grown by m is on the lawn.
const lawnAround = (r: Rect, m: number) => [[r.x0 - m, r.y0 - m], [r.x1 + m, r.y0 - m], [r.x1 + m, r.y1 + m], [r.x0 - m, r.y1 + m]].every(([x, y]) => onLawn(x!, y!))
// A school of four halls on each of the five land slots.
const FIVE: Catalogue = { schools: LAND_SLOTS.map((slot, k) => school(`s${k}`, slot, [course(`s${k}a`), course(`s${k}b`), course(`s${k}c`), course(`s${k}d`)])) }
const warnings = () => vi.spyOn(console, 'warn').mockImplementation(() => {})

describe('campus layout', () => {
  afterEach(() => vi.restoreAllMocks())
  const lay = buildCampusLayout(campusCatalogue)

  it('has a built frame that leaves out the mainland, inside the full frame', () => {
    // From the ring points and every building, worked out here and not read from the layout, so a frame that drifts fails on every edge.
    const standing = [...lay.buildings, ...lay.civics].map((b) => screenBounds(b.box))
    const rects = (pts: typeof LAND_RING) => [...pts.map((p) => screenBounds({ x: p.x, y: p.y, z: 0, w: 0, d: 0, h: ISLAND_TOP })), ...standing]
    const edges = (rs: { x: number; y: number; w: number; h: number }[]) => {
      const [x0, y0] = [Math.min(...rs.map((r) => r.x)), Math.min(...rs.map((r) => r.y))]
      const [x1, y1] = [Math.max(...rs.map((r) => r.x + r.w)), Math.max(...rs.map((r) => r.y + r.h))]
      return { x0, y0, x1, y1 }
    }
    const e = edges(rects(LAND_RING.filter((p) => p.y >= MAINLAND_Y))) // rule: built-frame-leaves-out-the-mainland
    const built = screenBounds(lay.built)
    const full = screenBounds(lay.frame)
    expect(built.x).toBeCloseTo(e.x0, 6)
    expect(built.x + built.w).toBeCloseTo(e.x1, 6)
    // The frame is never flatter than two to one (camera.ts frameBox): then it is that tall about the same middle.
    const high = Math.max(e.y1 - e.y0, (e.x1 - e.x0) / 2)
    expect(built.y).toBeCloseTo((e.y0 + e.y1) / 2 - high / 2, 6)
    expect(built.y + built.h).toBeCloseTo((e.y0 + e.y1) / 2 + high / 2, 6)
    // The full frame holds the mainland too, so it is taller, and the built frame lies inside it.
    const f = edges(rects(LAND_RING))
    expect(full.x).toBeCloseTo(f.x0, 6)
    expect(full.h).toBeGreaterThan(built.h + 5)
    expect(built.w * built.h).toBeLessThan(full.w * full.h)
    expect([built.x >= full.x - 1e-6, built.x + built.w <= full.x + full.w + 1e-6, built.y >= full.y - 1e-6, built.y + built.h <= full.y + full.h + 1e-6]).toEqual([true, true, true, true])
    expect(lay.plots.length).toBeGreaterThan(0)
  })

  it('a school takes its slot: its district, its yard and its halls stand at the slot its data gives', () => {
    for (const s of campusCatalogue.schools) {
      const d = lay.districts.find((x) => x.id === s.slug)!
      expect(d.slot).toEqual(s.slot)
      const c = slotCentre(s.slot!)
      expect(d.centre).toEqual(c)
      expect(lay.yards.find((y) => y.id === s.slug)).toEqual({ id: s.slug, rect: d.rect, hit: s.slug })
      for (const b of d.buildings) {
        expect(Math.abs(b.box.x + b.box.w / 2 - c.x), b.id).toBeLessThan(PITCH / 2)
        expect(Math.abs(b.box.y + b.box.d / 2 - c.y), b.id).toBeLessThan(PITCH / 2)
      }
    }
    // The same school on another land slot on its side of the plaza: the halls move with the data, by the same offsets.
    const moved = buildCampusLayout({ schools: campusCatalogue.schools.map((s) => (s.slug === 'sample' ? { ...s, slot: { i: -1, j: -1 } } : s)) })
    const [was, now] = [lay, moved].map((l) => l.districts.find((d) => d.id === 'sample')!)
    expect(now!.centre).toEqual({ x: -PITCH, y: -PITCH })
    const r2 = (v: number) => Math.round(v * 100) / 100
    expect(now!.buildings.map((b) => [b.box.x, r2(b.box.y + PITCH)])).toEqual(was!.buildings.map((b) => [b.box.x, r2(b.box.y)]))
  })

  it('draws a school only at a slot: a school with none has no district, no yard and no hall', () => {
    const bare = buildCampusLayout({ schools: [...campusCatalogue.schools, school('unplaced', undefined, [course('lost')])] })
    expect(bare.districts.map((d) => d.id)).not.toContain('unplaced')
    expect(bare.buildings.map((b) => b.id)).not.toContain('unplaced/lost')
    expect(bare.yards.map((y) => y.id)).toEqual(lay.yards.map((y) => y.id))
  })

  it('refuses two schools on one slot and a school on a reserved slot, as the validator does', () => {
    expect(() => buildCampusLayout({ schools: [school('a', { i: -1, j: 0 }, [course('a1')]), school('b', { i: -1, j: 0 }, [course('b1')])] })).toThrow(/slot \(-1, 0\)/)
    expect(() => buildCampusLayout({ schools: [school('a', { i: 0, j: 0 }, [course('a1')])] })).toThrow(/reserved/)
    expect(() => buildCampusLayout({ schools: [school('a', { i: 1, j: 0 }, [course('a1')])] })).toThrow(/reserved/)
  })

  it('gives every school a district and every course a building', () => {
    expect(lay.districts.map((d) => d.id)).toEqual(campusCatalogue.schools.map((s) => s.slug))
    const courses = campusCatalogue.schools.flatMap((s) => s.courses.map((c) => `${s.slug}/${c.slug}`))
    expect(lay.buildings.map((b) => b.id).sort()).toEqual([...courses].sort())
  })

  it('makes every course building the same fixed size, standing on the island top', () => {
    for (const b of lay.buildings) expect(b.box).toMatchObject({ w: BW, d: BD, h: WALL_H, z: ISLAND_TOP })
  })

  it('stands every hall, every civic building and every plot on the lawn', () => {
    for (const l of [lay, buildCampusLayout(FIVE)]) {
      for (const b of [...l.buildings, ...l.civics]) expect(lawnAround(rectOf(b.box), 2), b.id).toBe(true)
      for (const [k, r] of l.plotRects.entries()) expect(lawnAround(r, 2), `plot ${k + 1}`).toBe(true)
    }
  })

  it('gives every school a yard that holds its roundabout and its halls, and yards do not overlap', () => {
    for (const l of [lay, buildCampusLayout(FIVE)]) {
      expect(l.yards.map((y) => y.id)).toEqual(l.districts.map((d) => d.id))
      for (const d of l.districts) {
        const y = l.yards.find((x) => x.id === d.id)!
        expect([y.hit, y.rect], d.id).toEqual([d.id, d.rect])
        const c = d.centre
        const inRound = [[c.x - 1.9, c.y - 1.9], [c.x + 1.9, c.y + 1.9]]
        for (const [x, yy] of inRound) expect(x! >= y.rect.x0 && x! <= y.rect.x1 && yy! >= y.rect.y0 && yy! <= y.rect.y1, `${d.id} roundabout`).toBe(true)
        for (const b of d.buildings) {
          const r = rectOf(b.box)
          expect([r.x0 >= y.rect.x0, r.y0 >= y.rect.y0, r.x1 <= y.rect.x1, r.y1 <= y.rect.y1], b.id).toEqual([true, true, true, true])
        }
        // The yard is the bounds of the roundabout and the halls, grown by 5.
        const rs = [{ x0: c.x - 1.9, y0: c.y - 1.9, x1: c.x + 1.9, y1: c.y + 1.9 }, ...d.buildings.map((b) => rectOf(b.box))]
        expect([y.rect.x0, y.rect.y0, y.rect.x1, y.rect.y1].map((v) => Math.round(v * 100) / 100)).toEqual([Math.min(...rs.map((r) => r.x0)) - 5, Math.min(...rs.map((r) => r.y0)) - 5, Math.max(...rs.map((r) => r.x1)) + 5, Math.max(...rs.map((r) => r.y1)) + 5].map((v) => Math.round(v * 100) / 100))
      }
      for (let a = 0; a < l.yards.length; a++) for (let b = a + 1; b < l.yards.length; b++) expect(overlap(l.yards[a]!.rect, l.yards[b]!.rect), `${l.yards[a]!.id} x ${l.yards[b]!.id}`).toBe(false)
    }
  })

  it('shows the free land slots as plots: 2 in the demo, in slot order', () => {
    expect(lay.plots.map((p) => [p.n, p.hit, p.slot])).toEqual([[1, 'plot:1', { i: -1, j: -1 }], [2, 'plot:2', { i: 1, j: 1 }]])
    // The first lot of its slot, grown by 1.5, worked out by hand: (-64, -64) puts the hall at x -88 to -68, y -82.4 to -68.4; (64, 64) at x 68 to 88, y 45.6 to 59.6.
    expect(lay.plotRects).toEqual([{ x0: -89.5, y0: -83.9, x1: -66.5, y1: -66.9 }, { x0: 66.5, y0: 44.1, x1: 89.5, y1: 61.1 }])
    expect(buildCampusLayout(FIVE).plots).toEqual([])
  })

  it('leaves a school on a slot off the peninsula off the campus, and says so once', () => {
    const warn = warnings()
    const off = buildCampusLayout({ schools: [...campusCatalogue.schools, school('far', { i: 2, j: 1 }, [course('f1')])] })
    expect(off.districts.map((d) => d.id)).toEqual(lay.districts.map((d) => d.id)) // rule: school-on-the-land
    expect(off.buildings.map((b) => b.id)).not.toContain('far/f1')
    expect(off.yards.map((y) => y.id)).not.toContain('far')
    expect(off.plots).toEqual(lay.plots) // the slot it sits on is no plot
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toBe('School "far" is on slot (2, 1), off the peninsula: left off the campus')
  })

  it('seats four halls and leaves a fifth off, and says so once', () => {
    const warn = warnings()
    const five = buildCampusLayout({ schools: [school('big', { i: -1, j: 0 }, ['a', 'b', 'c', 'd', 'e'].map((c) => course(c)))] })
    expect(five.buildings.map((b) => b.id)).toEqual(['big/a', 'big/b', 'big/c', 'big/d']) // rule: school-seats-four
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toBe('School "big" seats four courses: "e" left off the campus')
    warn.mockClear()
    buildCampusLayout({ schools: [school('big', { i: -1, j: 0 }, ['a', 'b', 'c', 'd'].map((c) => course(c)))] })
    expect(warn).not.toHaveBeenCalled()
  })

  it('has six roads, all on land with their kerbs', () => {
    expect(lay.network.roads.map((r) => r.id)).toEqual(['trunk/x', 'trunk/y', 'ring/1/x/low', 'ring/1/y/low', 'ring/1/x/high', 'ring/1/y/high'])
    const bad: string[] = []
    for (const r of lay.network.roads) {
      for (let t = r.from; t <= r.to; t++) {
        for (const off of [-4, 0, 4]) {
          const [x, y] = r.axis === 'x' ? [t, r.at + off] : [r.at + off, t]
          if (!onLand(x, y)) bad.push(`${r.id} at ${x}, ${y}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('keeps every hall off the roads, off the roundabout and off every other building', () => {
    const all = [...lay.buildings, ...lay.civics]
    for (const b of lay.buildings) {
      const r = rectOf(b.box)
      for (const o of all) if (o.id !== b.id) expect(overlap(r, rectOf(o.box)), `${b.id} x ${o.id}`).toBe(false)
      // Clear of the kerb of both lattice lines through its slot centre, whether or not a road runs there today.
      const c = lay.districts[lay.districts.findIndex((d) => d.buildings.includes(b))]!.centre
      expect(r.x0 >= c.x + RE || r.x1 <= c.x - RE, `${b.id} on the line along y`).toBe(true)
      expect(r.y0 >= c.y + RE || r.y1 <= c.y - RE, `${b.id} on the line along x`).toBe(true)
    }
  })

  it('puts each door on a visible face, with its door point just outside', () => {
    for (const b of lay.buildings) {
      expect(['x', 'y']).toContain(b.door)
      const [px, py] = b.doorPt
      if (b.door === 'y') expect(py > b.box.y + b.box.d && px > b.box.x && px < b.box.x + b.box.w, b.id).toBe(true)
      else expect(px > b.box.x + b.box.w && py > b.box.y && py < b.box.y + b.box.d, b.id).toBe(true)
    }
  })

  it('has a road for every prerequisite, from the prerequisite to the course that needs it', () => {
    const want = campusCatalogue.schools.flatMap((s) => s.courses.flatMap((c) => (c.prerequisites ?? []).map((p) => `${p}->${c.slug}`)))
    expect(lay.roads.map((r) => `${r.from.split('/')[1]}->${r.to.split('/')[1]}`).sort()).toEqual([...want].sort())
    const byId = new Map(lay.buildings.map((b) => [b.id, b]))
    for (const r of lay.roads) {
      expect(r.pts[0], r.id).toEqual(byId.get(r.from)!.doorPt)
      expect(r.pts[r.pts.length - 1], r.id).toEqual(byId.get(r.to)!.doorPt)
      // Straight pieces along x or along y only.
      for (let i = 1; i < r.pts.length; i++) {
        const [a, b] = [r.pts[i - 1]!, r.pts[i]!]
        expect(a[0] === b[0] || a[1] === b[1], `${r.id} piece ${i}`).toBe(true)
        expect(a[0] !== b[0] || a[1] !== b[1], `${r.id} piece ${i} has no length`).toBe(true)
      }
    }
  })

  it('carries a road between two schools along the trunk and ring roads, all of it on land', () => {
    const across = lay.roads.filter((r) => r.from.split('/')[0] !== r.to.split('/')[0])
    expect(across.length).toBeGreaterThan(0)
    let onRoads = 0
    for (const r of across) {
      for (let i = 1; i < r.pts.length; i++) {
        const [a, b] = [r.pts[i - 1]!, r.pts[i]!]
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
        for (let k = 0; k <= n; k++) {
          const [x, y] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]
          expect(onLand(x, y), `${r.id} on the water at ${x}, ${y}`).toBe(true)
          if (onNetwork(lay, x, y)) onRoads++
        }
      }
    }
    expect(onRoads, 'it runs along the network').toBeGreaterThan(0)
  })

  it('routes roads around buildings, never through them', () => {
    const blocks = [...lay.buildings, ...lay.civics].map((b) => rectOf(b.box))
    for (const r of lay.roads) {
      for (let i = 1; i < r.pts.length; i++) {
        const seg = segRect(r.pts[i - 1]!, r.pts[i]!)
        for (const b of blocks) expect(overlap(seg, b), `${r.id} piece ${i}`).toBe(false)
      }
    }
  })

  it('rejects a prerequisite that names no course, and duplicate course slugs', () => {
    const one = (courses: Course[]): Catalogue => ({ schools: [school('s', { i: -1, j: 0 }, courses)] })
    expect(() => buildCampusLayout(one([course('a', ['nope'])]))).toThrow(/Unknown prerequisite "nope"/)
    expect(() => buildCampusLayout(one([course('a'), course('a')]))).toThrow(/Duplicate course slug "a"/)
  })

  it('skips a prerequisite whose course lies in a hidden school (named undrawn), as for a school with no slot, and still rejects one that names no course', () => {
    const cat = (undrawn: string[]): Catalogue => ({ schools: [school('s', { i: -1, j: 0 }, [course('a', ['hidden-one']), course('b')])], undrawn })
    const lay = buildCampusLayout(cat(['hidden-one'])) // rule: undrawn-prerequisite-skipped
    expect(lay.roads).toEqual([])
    expect(lay.buildings.map((b) => b.id).sort()).toEqual(['s/a', 's/b'])
    expect(() => buildCampusLayout(cat([]))).toThrow(/Unknown prerequisite "hidden-one"/)
    expect(() => buildCampusLayout(cat(['other']))).toThrow(/Unknown prerequisite "hidden-one"/)
  })

  it('seats one to four halls on a school without one overlapping another, on each slot of the peninsula', () => {
    const big = (n: number, slot: Slot) => buildCampusLayout({ schools: [school('big', slot, Array.from({ length: n }, (_, k) => course(`c${k}`)))] })
    for (const slot of LAND_SLOTS) {
      for (const n of [1, 2, 3, 4]) {
        const l = big(n, slot)
        expect(l.buildings).toHaveLength(n)
        const rs = l.buildings.map((b) => rectOf(b.box))
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(overlap(rs[i]!, rs[j]!), `${n} halls on ${slot.i}, ${slot.j}: ${i} x ${j}`).toBe(false)
      }
    }
  })

  it('is deterministic', () => {
    const again = buildCampusLayout(campusCatalogue)
    expect(again.buildings).toEqual(lay.buildings)
    expect(again.roads).toEqual(lay.roads)
    expect(again.yards).toEqual(lay.yards)
    expect(again.plotRects).toEqual(lay.plotRects)
    expect(again.frame).toEqual(lay.frame)
    expect(again.built).toEqual(lay.built)
  })
})

describe('the planned schools in the layout', () => {
  afterEach(() => vi.restoreAllMocks())
  const NONE: PlanOnMap = { sites: [], more: [] }

  it('live shape: 7 plots, the 4 free slots first and then annex sites 1 to 3, each holding its planned school in plan order', () => {
    const lay = buildCampusLayout(liveCatalogue, undefined, planFor(liveCatalogue))
    expect(lay.plots).toHaveLength(7)
    expect(lay.plots.map((p) => p.slot)).toEqual([...LAND_SLOTS.filter((s) => s.i !== 0 || s.j !== 1), undefined, undefined, undefined])
    expect(lay.plotRects.slice(4)).toEqual(ANNEX_SITES.slice(0, 3))
    expect(lay.plots.map((p) => p.planned?.code)).toEqual(['ML', 'LANG', 'MEDIA', 'APP', 'PROD', 'SAFE', 'CAP'])
    expect(lay.plots.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('demo shape: the 2 free slots, then annex sites 1 to 5', () => {
    const lay = buildCampusLayout(campusCatalogue, undefined, planFor(campusCatalogue))
    expect(lay.plots.map((p) => p.slot)).toEqual([{ i: -1, j: -1 }, { i: 1, j: 1 }, undefined, undefined, undefined, undefined, undefined])
    expect(lay.plotRects.slice(2)).toEqual(ANNEX_SITES.slice(0, 5))
    expect(lay.plots.map((p) => p.planned?.n)).toEqual([5, 8, 8, 15, 7, 5, 10])
  })

  it('takes the free land slots first, and an annex site only for a school past the last slot', () => {
    const few = { sites: planFor(campusCatalogue).sites.slice(0, 2), more: [] }
    const lay = buildCampusLayout(campusCatalogue, undefined, few)
    expect(lay.plots.map((p) => p.slot)).toEqual([{ i: -1, j: -1 }, { i: 1, j: 1 }])
    expect(lay.plotRects).toHaveLength(2)
  })

  it('leaves a plot with no planned school as a "new school" plot, when the plan has fewer schools than free slots', () => {
    const one = { sites: planFor(liveCatalogue).sites.slice(0, 1), more: [] }
    const lay = buildCampusLayout(liveCatalogue, undefined, one)
    expect(lay.plots).toHaveLength(4)
    expect(lay.plots.map((p) => p.planned === undefined)).toEqual([false, true, true, true])
    expect(lay.plots[1]!.name).toBe('New school plot 2')
  })

  it('warns once and leaves off a planned school past the last site', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const sites = planFor(campusCatalogue).sites
    const nine = { sites: [...sites, { code: 'Y', title: 'Eighth', n: 2, tiles: [] }, { code: 'X', title: 'Ninth', n: 3, tiles: [] }], more: [] }
    const lay = buildCampusLayout(campusCatalogue, undefined, nine)
    expect(lay.plots).toHaveLength(8) // 2 slots and 6 annex sites
    expect(lay.plots.map((p) => p.planned?.title)).toContain('Eighth')
    expect(lay.plots.map((p) => p.planned?.title)).not.toContain('Ninth')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toBe('Planned school "Ninth" has no site left: left off the campus')
  })

  it('holds every slab of the yard strip inside its rect, for an odd count too', () => {
    for (const n of [1, 2, 3, 8, 9, 10]) {
      const cat: Catalogue = { schools: [{ ...campusCatalogue.schools.find((x) => x.slug === 'maths')! }] }
      const lay = buildCampusLayout(cat, undefined, { sites: [], more: [{ school: 'maths', code: 'MATH', title: 'Mathematics', n, tiles: [] }] })
      const r = lay.slabs[0]!.rect
      for (const sl of slabRings(r, n, YARD_STRIP)) expect([sl.x0 >= r.x0, sl.x1 <= r.x1, sl.y0 >= r.y0, sl.y1 <= r.y1], `n ${n}`).toEqual([true, true, true, true])
    }
  })

  it('caps the slabs of a planned school at 15 with one warning, never throwing, and keeps its true count in its name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const big = { sites: [{ code: 'BIG', title: 'Big School', n: MAX_SLABS + 1, tiles: [] }], more: [] }
    const lay = buildCampusLayout(campusCatalogue, undefined, big)
    expect(lay.plots[0]!.planned!.n).toBe(16)
    expect(lay.plots[0]!.name).toContain('16 courses planned')
    expect(lay.plots[0]!.slabs).toBe(MAX_SLABS) // rule: slabs-capped-with-a-warning
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toBe('Planned school "Big School" has 16 courses: 15 slabs drawn')
  })

  it('caps the slabs of an open school at the 10 of the yard strip with one warning, and keeps its true count', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const cat: Catalogue = { schools: [{ ...campusCatalogue.schools.find((x) => x.slug === 'maths')! }] }
    const lay = buildCampusLayout(cat, undefined, { sites: [], more: [{ school: 'maths', code: 'MATH', title: 'Mathematics', n: 11, tiles: [] }] })
    expect([lay.slabs[0]!.n, lay.slabs[0]!.shown]).toEqual([11, YARD_STRIP.perRow])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toBe('Open school "Mathematics" has 11 courses still to come: 10 slabs drawn')
    warn.mockClear()
    const ten = buildCampusLayout(cat, undefined, { sites: [], more: [{ school: 'maths', code: 'MATH', title: 'Mathematics', n: 10, tiles: [] }] })
    expect(ten.slabs[0]!.shown).toBe(10)
    expect(warn).not.toHaveBeenCalled()
  })

  it('names a plot after the school it holds', () => {
    const lay = buildCampusLayout(campusCatalogue, undefined, planFor(campusCatalogue))
    const app = lay.plots[3]!
    expect(app.planned).toMatchObject({ code: 'APP', title: 'AI Applications', n: 15 })
    expect(app.name).toBe('Planned school: AI Applications (APP), 15 courses planned')
    expect(app.announce).toBe('Planned school: AI Applications (APP), 15 courses planned: not open yet')
  })

  it('gives an open school with fewer than four halls a slab strip in front of its halls, and a school of four none', () => {
    const lay = buildCampusLayout(campusCatalogue, undefined, planFor(campusCatalogue))
    expect(lay.slabs.map((s) => [s.school, s.n])).toEqual([['maths', 9]])
    const maths = lay.districts.find((d) => d.id === 'maths')!
    expect(maths.buildings).toHaveLength(2)
    const four = buildCampusLayout(FIVE, undefined, { sites: [], more: [{ school: 's0', code: 'MATH', title: 's0', n: 3, tiles: [] }] })
    expect(four.slabs).toEqual([])
  })

  it('with no plan, or an empty one, lays out exactly what it did before: the demo and the fullest campus', () => {
    for (const c of [campusCatalogue, FIVE]) expect(buildCampusLayout(c)).toEqual(buildCampusLayout(c, undefined, NONE))
    expect(buildCampusLayout(campusCatalogue).plots.map((p) => p.planned)).toEqual([undefined, undefined])
    expect(buildCampusLayout(campusCatalogue).slabs).toEqual([])
  })
})
