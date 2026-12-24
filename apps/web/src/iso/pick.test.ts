import { describe, expect, it } from 'vitest'
import type { DrawItem } from './drawlist'
import { campusCatalogue, campusDone } from './campusFixture'
import { frameCam } from './camera'
import { openness } from './fade'
import { hitTest } from './hit'
import { project } from './iso'
import { buildCampusLayout } from './layout'
import { ISLAND_TOP } from './pieces/ground/island'
import { buildWorld, roadLanes } from './world'
import type { Catalogue } from '../catalogue'
import { pickAt } from './pick'

const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)
const VW = 1280
const VH = 760

describe('pickAt', () => {
  const at = (cam: { cx: number; cy: number; s: number }, x: number, y: number, items = world.items, open: number[] = []) =>
    pickAt(items, cam, VW, VH, (x - cam.cx) * cam.s + VW / 2, (y - cam.cy) * cam.s + VH / 2, open)
  const cam1 = { cx: 0, cy: 0, s: 10 }
  const box = { x: 0, y: 0, z: 0, w: 1, d: 1, h: 1 }
  const sq = (id: string, s: number, hit?: string): DrawItem => ({
    id,
    box,
    shapes: [{ kind: 'poly', pts: [0, 0, s, 0, s, s, 0, s], fill: '#fff', stroke: null }],
    ...(hit ? { hit } : {}),
  })

  it('picks the frontmost target, like hitTest does for filled shapes', () => {
    const items = [sq('back', 10, 'a'), sq('front', 5, 'b')]
    expect(at(cam1, 2, 2, items)).toBe('b')
    expect(at(cam1, 8, 8, items)).toBe('a')
    expect(at(cam1, 20, 20, items)).toBeNull()
    expect(at(cam1, 2, 2, items)).toBe(hitTest(items, 2, 2))
  })

  it('lets an item without a target block the click, as a DOM element in front does', () => {
    const items = [sq('back', 10, 'a'), sq('tree', 5)]
    expect(at(cam1, 2, 2, items)).toBeNull()
    expect(at(cam1, 8, 8, items)).toBe('a')
  })

  it('picks a target by its stroke: a road is a wide line, which hitTest alone cannot pick', () => {
    const road: DrawItem = {
      id: 'r',
      box,
      hit: 'road',
      shapes: [{ kind: 'line', pts: [0, 0, 20, 0], stroke: { color: '#000', width: 2, unit: 'iso' } }],
    }
    expect(at(cam1, 10, 0.9, [road])).toBe('road')
    expect(at(cam1, 10, 1.2, [road])).toBeNull()
    expect(at(cam1, 25, 0, [road])).toBeNull()
    const px: DrawItem = { ...road, shapes: [{ kind: 'line', pts: [0, 0, 20, 0], stroke: { color: '#000', width: 10, unit: 'px' } }] }
    expect(at(cam1, 10, 0.4, [px])).toBe('road') // 10 px at 10 px per unit is 1 unit wide
    expect(at({ ...cam1, s: 100 }, 10, 0.4, [px])).toBeNull() // at 100 px per unit it is 0.1 wide
    expect(hitTest([road], 10, 0)).toBeNull()
  })

  it('picks the roads of the real campus', () => {
    const cam = frameCam(world.targets.get('campus')!.frame, VW, VH, 1)
    const roads = world.items.filter((i) => i.hit?.startsWith('road:'))
    expect(roads.map((r) => r.hit).sort()).toEqual(layout.roads.map((r) => r.id).sort())
    expect(roads.length).toBe(3)
    // Two of the three share the trunk through the plaza, and all three share a stretch by the Mathematics halls: each runs in a lane of its own.
    for (const road of roads) {
      // The dashed line down the middle of the road's own lane.
      const line = road.shapes.filter((s) => s.kind === 'line')[2]!
      const pts = line.kind === 'line' ? line.pts : []
      // Something drawn in front of the road may legitimately take the click; the
      // road itself must be pickable along a fair part of its length.
      let found = 0
      for (let i = 0; i + 3 < pts.length; i += 2) if (at(cam, (pts[i]! + pts[i + 2]!) / 2, (pts[i + 1]! + pts[i + 3]!) / 2) === road.hit) found++
      expect(found / (pts.length / 2), road.id).toBeGreaterThan(0.5)
    }
  })

  it('gives a fourth road its own lane where it shares a stretch with the first, so both can be picked there', () => {
    // Four roads: Algebra to Sample Course is the first, Geometry to Large Course the fourth, and both run up the
    // trunk from the Mathematics island to the plaza. Counting lanes round the whole list would lay one on the other.
    const [ai, maths, sample] = campusCatalogue.schools as [Catalogue['schools'][0], Catalogue['schools'][0], Catalogue['schools'][0]]
    const cat: Catalogue = {
      schools: [
        { ...sample, courses: [{ ...sample.courses[0]!, prerequisites: ['algebra'] }, { ...sample.courses[1]!, prerequisites: ['sample-course'] }] },
        { ...ai, courses: [{ ...ai.courses[0]!, prerequisites: ['algebra', 'geometry'] }] },
        { ...maths, courses: maths.courses.map(({ prerequisites: _, ...c }) => c) },
      ],
    }
    const l = buildCampusLayout(cat)
    const w = buildWorld(cat, l, {}, campusDone)
    expect(l.roads.map((r) => r.id)).toEqual([
      'road:maths/algebra->sample/sample-course',
      'road:sample/sample-course->sample/second-course',
      'road:maths/algebra->ai-engineering/large-course',
      'road:maths/geometry->ai-engineering/large-course',
    ])
    const cam = frameCam(w.targets.get('campus')!.frame, VW, VH, 1)
    // Across the carriageway of the y trunk, at several places between the plaza and the Mathematics island:
    // each of the three roads that run there is picked over a fair width of its own (0.5 of a world unit at least).
    const widest = new Map<string, number>()
    for (let y = 30; y <= 44; y += 2) {
      const row = new Map<string, number>()
      for (let x = -2.4; x <= 2.4; x += 0.05) {
        const p = project(x, y, ISLAND_TOP)
        const hit = pickAt(w.items, cam, VW, VH, (p.x - cam.cx) * cam.s + VW / 2, (p.y - cam.cy) * cam.s + VH / 2, [])
        if (hit) row.set(hit, (row.get(hit) ?? 0) + 1)
      }
      for (const [hit, n] of row) widest.set(hit, Math.max(widest.get(hit) ?? 0, n))
    }
    for (const i of [0, 2, 3]) expect(widest.get(l.roads[i]!.id) ?? 0, l.roads[i]!.id).toBeGreaterThanOrEqual(10)
  })

  it('assigns lanes by shared stretch: the lowest lane no earlier road on the same stretch holds', () => {
    const a: [number, number][] = [[0, 0], [0, 64]]
    const far: [number, number][] = [[200, 0], [264, 0]]
    // Roads apart from each other all take the first lane; roads on one stretch take one lane each.
    expect(roadLanes([a, far, [[300, 300], [300, 364]], [[400, 0], [464, 0]]])).toEqual([0, 0, 0, 0])
    expect(roadLanes([a, [[0, 10], [0, 30]], [[0, 64], [0, 20], [50, 20]]])).toEqual([0, 1, 2])
    // Touching at one point, or crossing, is not a shared stretch.
    expect(roadLanes([a, [[0, 64], [0, 128]], [[-10, 32], [10, 32]]])).toEqual([0, 0, 0])
    // The fourth in the list shares with the first only: it is not laid on it.
    expect(roadLanes([a, far, far, [[0, 5], [0, 25]]])).toEqual([0, 0, 1, 1])
    // A fourth road on one stretch has no lane left: it takes the lane it shares the least length in.
    expect(roadLanes([a, a, [[0, 0], [0, 10]], [[0, 0], [0, 64]]])).toEqual([0, 1, 2, 2])
  })

  it('does not pick a faded roof, and then picks what is behind it', () => {
    const b = world.buildings[0]!
    const t = world.targets.get(b.id)!
    const cam = frameCam(t.frame, VW, VH, 0.9)
    const shut = world.buildings.map(() => 0)
    const open = world.buildings.map((x) => openness(x.box, cam, VW, VH))
    expect(open[0]).toBeGreaterThan(0.9)
    expect(pickAt(world.items, cam, VW, VH, VW / 2, VH / 2, shut)).toBe(b.id)
    const inside = pickAt(world.items, cam, VW, VH, VW / 2, VH / 2, open)
    expect(inside).not.toBe(b.id)
    expect(inside).not.toBeNull()
  })

  it('returns null on the open sea', () => {
    const cam = { cx: 1e6, cy: 1e6, s: 4 }
    expect(pickAt(world.items, cam, VW, VH, 10, 10, [])).toBeNull()
  })

  // The first camera, and where a world point at height z is on screen at it.
  const first = frameCam(world.targets.get('campus')!.frame, VW, VH, 1)
  const px = (x: number, y: number, z: number): [number, number] => {
    const p = project(x, y, z)
    return [(p.x - first.cx) * first.s + VW / 2, (p.y - first.cy) * first.s + VH / 2]
  }

  it("a click on a school's yard picks the school, on a plot's ground the plot", () => {
    // The middle of a yard is a hall or a road in some schools, so the yard is scanned: some bare point of it picks the school, and
    // none picks another school or a plot.
    for (const y of layout.yards) {
      const picks = new Set<string | null>()
      for (let x = y.rect.x0; x <= y.rect.x1; x += 2) for (let yy = y.rect.y0; yy <= y.rect.y1; yy += 2) picks.add(pickAt(world.items, first, VW, VH, ...px(x, yy, ISLAND_TOP), []))
      expect(picks.has(y.hit), `${y.id} picks itself somewhere`).toBe(true)
      for (const other of layout.yards) if (other.id !== y.id) expect(picks.has(other.hit), `${y.id} never picks ${other.id}`).toBe(false)
      for (const p of layout.plots) expect(picks.has(p.hit), `${y.id} never picks ${p.hit}`).toBe(false)
    }
    layout.plots.forEach((p, k) => {
      const r = layout.plotRects[k]!
      const got = pickAt(world.items, first, VW, VH, ...px((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, ISLAND_TOP), [])
      expect(got, p.hit).toBe(p.hit)
    })
  })

  it('a click on open lawn, sand, crust, quay or sea picks nothing', () => {
    for (const [x, y, z] of [[-36, -36, ISLAND_TOP], [150, 120, ISLAND_TOP], [-140, -14, ISLAND_TOP], [0, 94, ISLAND_TOP], [0, 120, 0]] as const) {
      expect(pickAt(world.items, first, VW, VH, ...px(x, y, z), []), `${x}, ${y}`).toBeNull()
    }
  })
})
