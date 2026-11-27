// Growing the campus is a data change (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md): one school
// added to the demo fixture, four times over, and the world built from data
// alone.
import { describe, expect, it } from 'vitest'
import type { Catalogue, School } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import { buildCampusLayout, tooClose } from './layout'
import { tileAt, tileKey } from './pieces/ground/island'
import { slotOrder } from './slots'
import spec from '../../../../backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md?raw'
import { buildWorld } from './world'
import { campusTestBudget } from '../test-campus-budget'

campusTestBudget()

const school = (i: number, j: number): School => ({
  slug: 'new-school',
  title: 'New School',
  slot: { i, j },
  courses: [{ slug: 'new-course', title: 'New Course', seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }] }],
})
const withSchool = (i: number, j: number): Catalogue => ({ schools: [...campusCatalogue.schools, school(i, j)] })
const build = (cat: Catalogue) => {
  const layout = buildCampusLayout(cat)
  return { layout, world: buildWorld(cat, layout, {}, new Set()) }
}
const before = build(campusCatalogue)
const ids = (w: typeof before.world) => new Set(w.items.map((i) => i.id))
const woodenSpans = (b: typeof before, ring: number) => b.world.items.filter((i) => i.id.startsWith(`ring/${ring}/`) && i.id.endsWith('/below')).length

// What holds in all four, and before any is added: the gap rule for every pair of islands, and every bridge span ending on land.
function sound(b: typeof before) {
  const isl = b.layout.islands
  for (let p = 0; p < isl.length; p++) for (let q = p + 1; q < isl.length; q++) expect(tooClose(isl[p]!.tiles, isl[q]!.tiles), `${isl[p]!.id} x ${isl[q]!.id}`).toBe(false)
  const land = new Set(isl.flatMap((i) => [...i.tiles]))
  const dry = (axis: 'x' | 'y', at: number, t: number) => land.has(tileKey(...(axis === 'x' ? tileAt(t, at) : tileAt(at, t))))
  for (const s of b.layout.spans) {
    const half = b.layout.network.half
    if (!s.joinFrom && s.from > -half) expect(dry(s.axis, s.at, s.from), `${s.id} starts on land`).toBe(true)
    if (!s.joinTo && s.to < half) expect(dry(s.axis, s.at, s.to), `${s.id} ends on land`).toBe(true)
  }
}

describe('adding a school to the fixture shows its island, bridge and road with no code change', () => {
  it('before: three schools, eight plots on ring 2, ring road 1 drawn and ring road 2 not', () => {
    expect(before.layout.plots.map((p) => `${p.slot.i},${p.slot.j}`)).toEqual(['-1,-1', '0,-2', '1,-1', '2,0', '1,1', '0,2', '-1,1', '-2,0'])
    expect(before.layout.network.rings).toEqual([1])
    expect(woodenSpans(before, 1)).toBeGreaterThan(0)
    expect(woodenSpans(before, 2)).toBe(0)
    sound(before)
  })

  it('at (-1, -1), the next slot in slot order: the school takes plot 1, plot 8 is (-2, -1) and ring road 2 appears', () => {
    const b = build(withSchool(-1, -1))
    const t = b.world.targets.get('new-school')!
    expect([t.name, t.level]).toEqual(['School: New School', 'school'])
    const d = b.layout.districts.find((x) => x.id === 'new-school')!
    expect([d.island.centre.x, d.island.centre.y]).toEqual([-64, -64])
    const has = ids(b.world)
    for (const id of ['island/new-school', 'shore/new-school', 'new-school/new-course/roof']) expect(has.has(id), id).toBe(true)
    // Its roundabout: four more shapes in the road ground.
    const shapes = (x: typeof before) => x.world.items.find((i) => i.id === 'roads/ground')!.shapes.length
    expect(shapes(b)).toBe(shapes(before) + 4)
    // Plot 1 with its signpost, buoy and label is gone from there.
    expect(b.layout.plots).toHaveLength(8)
    expect(b.layout.plots.some((p) => p.slot.i === -1 && p.slot.j === -1)).toBe(false)
    expect(has.has('buoy/-1,-1')).toBe(false)
    expect(b.world.labels.filter((l) => l.text === 'new school')).toHaveLength(8)
    expect(b.world.items.filter((i) => /^plot:\d+\/signpost$/.test(i.id))).toHaveLength(8)
    const last = b.layout.plots[7]!
    expect([last.n, last.slot.i, last.slot.j]).toEqual([8, -2, -1])
    expect(b.world.targets.get('plot:8')!.name).toBe('New school plot 8')
    // Ring road 1 still, and ring road 2 now, with wooden spans: plot 8 sits on it off both trunks.
    expect(b.layout.network.rings).toEqual([1, 2])
    expect(woodenSpans(b, 1)).toBeGreaterThan(0)
    expect(woodenSpans(b, 2)).toBeGreaterThan(0)
    sound(b)
  })

  it('at (2, 1), a ring 3 slot on ring road 2, off both trunks: its island and roundabout stand at (128, 64), the plots are unchanged and ring road 2 is drawn', () => {
    const b = build(withSchool(2, 1))
    // Two different indices (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Slot order" and "Roads and bridges"): the slot order ring is
    // |i| + |j|, the ring road is max(|i|, |j|). The spec and this title must name each by its own index.
    const slotRing = [1, 2, 3].find((r) => slotOrder(r).some((s) => s.i === 2 && s.j === 1))
    const ringRoad = b.layout.network.rings.at(-1)
    expect([slotRing, ringRoad]).toEqual([3, 2])
    const words = `At (2, 1), a ring ${slotRing} slot on ring road ${ringRoad}, off both trunks`
    expect(spec.replace(/\s+/g, ' ')).toContain(words)
    expect(expect.getState().currentTestName).toContain(words.replace('At', 'at'))
    const d = b.layout.districts.find((x) => x.id === 'new-school')!
    expect([d.island.centre.x, d.island.centre.y]).toEqual([128, 64])
    expect(ids(b.world).has('island/new-school')).toBe(true)
    expect(b.layout.plots.map((p) => p.slot)).toEqual(before.layout.plots.map((p) => p.slot))
    expect(b.layout.network.rings).toEqual([1, 2])
    expect(woodenSpans(b, 2)).toBeGreaterThan(0)
    sound(b)
  })

  it('at (1, 1): the islet stays at (42, -106), since it never stood at (42, 42), and the gap rule holds for every pair of islands', () => {
    // With the demo fixture the islet stands at the candidate of slot (1, -2). Slot (1, 1) always holds a school or an
    // empty plot, and the islet is too near either, so (42, 42) is never its site (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Island sizes and the islet").
    expect([before.layout.islet.x, before.layout.islet.y]).toEqual([42, -106])
    const b = build(withSchool(1, 1))
    expect([b.layout.islet.x, b.layout.islet.y]).toEqual([42, -106])
    sound(b)
  })

  it('at (1, -2), the slot whose candidate the islet stands at: the islet moves to (-106, -106), the candidate of slot (-2, -2)', () => {
    const b = build(withSchool(1, -2))
    const d = b.layout.districts.find((x) => x.id === 'new-school')!
    expect([d.island.centre.x, d.island.centre.y]).toEqual([64, -128])
    expect([b.layout.islet.x, b.layout.islet.y]).toEqual([-106, -106])
    // The Meditation Room and the islet's land moved with it.
    const med = b.world.targets.get('meditation')!
    expect([med.frame.x + med.frame.w / 2, med.frame.y + med.frame.d / 2]).toEqual([-106, -106])
    expect(b.layout.islands.find((i) => i.id === 'islet')!.tiles.has(tileKey(...tileAt(-106, -106)))).toBe(true)
    sound(b)
  })
})
