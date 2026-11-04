import { describe, expect, it } from 'vitest'
import type { DrawItem } from '../drawlist'
import { campusCatalogue, campusDone } from '../campusFixture'
import { frameCam } from '../camera'
import { openness } from '../fade'
import { hitTest } from '../hit'
import { buildCampusLayout } from '../layout'
import { buildWorld } from '../world'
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
    const road = world.items.find((i) => i.hit?.startsWith('road:'))!
    const line = road.shapes.find((s) => s.kind === 'line')!
    const pts = line.kind === 'line' ? line.pts : []
    const mid = Math.floor(pts.length / 4) * 2
    const x = (pts[mid]! + pts[mid + 2]!) / 2
    const y = (pts[mid + 1]! + pts[mid + 3]!) / 2
    const got = at(cam, x, y)
    // Something drawn in front of the road may legitimately take the click; the
    // road itself must be pickable somewhere along its length.
    let found = got === road.hit
    for (let i = 0; i + 3 < pts.length && !found; i += 2) found = at(cam, (pts[i]! + pts[i + 2]!) / 2, (pts[i + 1]! + pts[i + 3]!) / 2) === road.hit
    expect(found).toBe(true)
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

  it('returns null on empty ground', () => {
    const cam = { cx: 1e6, cy: 1e6, s: 4 }
    expect(pickAt(world.items, cam, VW, VH, 10, 10, [])).toBeNull()
  })
})
