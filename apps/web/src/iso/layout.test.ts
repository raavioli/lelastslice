import { describe, expect, it } from 'vitest'
import type { Catalogue, Course, Slot } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import type { Box3 } from './iso'
import { BD, BW, buildCampusLayout, ROAD_W, WALL_H, type CampusLayout, type Rect } from './layout'
import { screenBounds } from './iso'
import { ISLAND_TOP, TILE, tileAt, tileBounds, tileKey } from './pieces/ground/island'
import { RE } from './pieces/roads/network'
import { PITCH, slotCentre } from './slots'
import { campusTestBudget } from '../test-campus-budget'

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
const onNetwork = (lay: CampusLayout, x: number, y: number) =>
  lay.network.roads.some((r) => (r.axis === 'x' ? y === r.at && x >= r.from && x <= r.to : x === r.at && y >= r.from && y <= r.to))
const landOf = (lay: CampusLayout) => {
  const land = new Set<string>()
  for (const isl of lay.islands) for (const k of isl.tiles) land.add(k)
  return (x: number, y: number) => land.has(tileKey(...tileAt(x, y)))
}

describe('campus layout', () => {
  const lay = buildCampusLayout(campusCatalogue)

  it('has a built campus frame beside the full one: the islands that stand, no empty plot, so it is smaller than the full frame', () => {
    // The islands that stand, from their tiles: floor at z 0, walls up to ISLAND_TOP + WALL_H, as the layout draws them.
    const rects = lay.islands.filter((i) => i.kind !== 'plot').map((i) => {
      const b = tileBounds(i.tiles)
      return screenBounds({ x: b.x0, y: b.y0, z: 0, w: b.x1 - b.x0, d: b.y1 - b.y0, h: ISLAND_TOP + WALL_H })
    })
    const [x0, y0] = [Math.min(...rects.map((r) => r.x)), Math.min(...rects.map((r) => r.y))]
    const [x1, y1] = [Math.max(...rects.map((r) => r.x + r.w)), Math.max(...rects.map((r) => r.y + r.h))]
    const built = screenBounds(lay.built)
    const full = screenBounds(lay.frame)
    // Worked out here from the islands that stand, not read from the layout, so a built frame that drifts fails on every edge.
    expect(built.x).toBeCloseTo(x0, 6)
    expect(built.x + built.w).toBeCloseTo(x1, 6)
    // The frame is never flatter than two to one (camera.ts frameBox): then it is that tall about the same middle.
    const high = Math.max(y1 - y0, (x1 - x0) / 2)
    expect(built.y).toBeCloseTo((y0 + y1) / 2 - high / 2, 6) // no empty plot north of the islands that stand
    expect(built.y + built.h).toBeCloseTo((y0 + y1) / 2 + high / 2, 6) // and none south of them
    expect(built.w * built.h).toBeLessThan(full.w * full.h)
    expect(lay.plots.length).toBeGreaterThan(0)
  })

  it('a school takes its slot island: its district, its island and its halls stand at the slot its data gives', () => {
    for (const s of campusCatalogue.schools) {
      const d = lay.districts.find((x) => x.id === s.slug)!
      expect(d.slot).toEqual(s.slot)
      const c = slotCentre(s.slot!)
      expect(d.island).toMatchObject({ id: s.slug, kind: 'school', centre: c, hit: s.slug })
      expect(d.island.tiles.has(tileKey(...tileAt(c.x, c.y)))).toBe(true)
      for (const b of d.buildings) {
        expect(Math.abs(b.box.x + b.box.w / 2 - c.x), b.id).toBeLessThan(PITCH / 2)
        expect(Math.abs(b.box.y + b.box.d / 2 - c.y), b.id).toBeLessThan(PITCH / 2)
      }
    }
    // The same school on another slot: the island and its halls move with the data, by the same offsets.
    const moved = buildCampusLayout({ schools: campusCatalogue.schools.map((s) => (s.slug === 'maths' ? { ...s, slot: { i: 0, j: 2 } } : s)) })
    const [was, now] = [lay, moved].map((l) => l.districts.find((d) => d.id === 'maths')!)
    expect(now!.island.centre).toEqual({ x: 0, y: 2 * PITCH })
    expect(now!.buildings.map((b) => [b.box.x, b.box.y - PITCH])).toEqual(was!.buildings.map((b) => [b.box.x, b.box.y]))
  })

  it('draws a school only at a slot: a school with none has no district, no island and no hall', () => {
    const bare = buildCampusLayout({ schools: [...campusCatalogue.schools, school('unplaced', undefined, [course('lost')])] })
    expect(bare.districts.map((d) => d.id)).not.toContain('unplaced')
    expect(bare.buildings.map((b) => b.id)).not.toContain('unplaced/lost')
    expect(bare.islands.map((i) => i.id)).toEqual(lay.islands.map((i) => i.id))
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

  it('stands every hall on the land of its own island, a coast tile of land all round it', () => {
    for (const d of lay.districts) {
      for (const b of d.buildings) {
        const r = rectOf(b.box)
        for (let x = r.x0 - TILE; x <= r.x1 + TILE; x += TILE / 2) {
          for (let y = r.y0 - TILE; y <= r.y1 + TILE; y += TILE / 2) expect(d.island.tiles.has(tileKey(...tileAt(x, y))), `${b.id} at ${x}, ${y}`).toBe(true)
        }
      }
    }
  })

  it('keeps every hall off the roads, off the roundabout and off every other building', () => {
    const all = [...lay.buildings, ...lay.civics]
    for (const b of lay.buildings) {
      const r = rectOf(b.box)
      for (const o of all) if (o.id !== b.id) expect(overlap(r, rectOf(o.box)), `${b.id} x ${o.id}`).toBe(false)
      // Clear of the kerb of both lattice lines through its slot centre, whether or not a road runs there today.
      const c = lay.districts[lay.districts.findIndex((d) => d.buildings.includes(b))]!.island.centre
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

  it('carries a road between two islands along the trunk and ring roads: over water it is on the network, never loose on the sea', () => {
    const land = landOf(lay)
    const across = lay.roads.filter((r) => r.from.split('/')[0] !== r.to.split('/')[0])
    expect(across.length).toBeGreaterThan(0)
    for (const r of across) {
      let wet = 0
      for (let i = 1; i < r.pts.length; i++) {
        const [a, b] = [r.pts[i - 1]!, r.pts[i]!]
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
        for (let k = 0; k <= n; k++) {
          const [x, y] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]
          if (land(x, y)) continue
          wet++
          expect(onNetwork(lay, x, y), `${r.id} over water off the network at ${x}, ${y}`).toBe(true)
        }
      }
      expect(wet, `${r.id} crosses water`).toBeGreaterThan(0)
    }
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

  it('seats four halls on one island, and gives a fifth a lot further out instead of dropping it', () => {
    const big = (n: number, slot: Slot) => buildCampusLayout({ schools: [school('big', slot, Array.from({ length: n }, (_, k) => course(`c${k}`)))] })
    for (const slot of [{ i: -1, j: 0 }, { i: 0, j: 1 }, { i: 2, j: -1 }]) {
      for (const n of [4, 5, 7]) {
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
    expect(again.islands.map((i) => [...i.tiles].sort())).toEqual(lay.islands.map((i) => [...i.tiles].sort()))
  })
})
