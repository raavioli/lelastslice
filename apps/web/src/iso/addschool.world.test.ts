// Growing the campus is a data change (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md; the peninsula of LLS-171 slice 1
// holds five schools): one school added to the demo fixture, three times over, and the world built from data alone.
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Catalogue, School } from '../catalogue'
import { campusCatalogue } from './campusFixture'
import { buildCampusLayout } from './layout'
import { onLawn } from './pieces/ground/land'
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

describe('adding a school to the fixture shows its yard, halls and roads with no code change', () => {
  afterEach(() => vi.restoreAllMocks())

  it('before: three schools, two plots, at (-1, -1) and (1, 1)', () => {
    expect(before.layout.plots.map((p) => `${p.slot!.i},${p.slot!.j}`)).toEqual(['-1,-1', '1,1'])
    expect(before.layout.network.rings).toEqual([1])
  })

  for (const slot of [[-1, -1], [1, 1]] as const) {
    it(`at (${slot[0]}, ${slot[1]}) the school takes its plot and one plot is left`, () => {
      const b = build(withSchool(slot[0], slot[1]))
      const t = b.world.targets.get('new-school')!
      expect([t.name, t.level]).toEqual(['School: New School', 'school'])
      const d = b.layout.districts.find((x) => x.id === 'new-school')!
      expect([d.centre.x, d.centre.y]).toEqual([64 * slot[0], 64 * slot[1]])
      const has = ids(b.world)
      for (const id of ['yard/new-school', 'new-school/new-course/roof']) expect(has.has(id), id).toBe(true)
      expect(b.layout.plots).toHaveLength(1)
      expect(b.layout.plots[0]!.slot).not.toEqual({ i: slot[0], j: slot[1] })
      expect(b.layout.plots[0]!.hit).toBe('plot:1') // the plot left is plot 1 again: plots count from one
      expect(has.has('plot/1')).toBe(true)
      expect(has.has('plot/2')).toBe(false)
      expect(b.world.targets.has('plot:2')).toBe(false)
      expect(b.world.labels.filter((l) => l.text === 'new school')).toHaveLength(1)
      expect(b.world.items.filter((i) => /^plot:\d+\/signpost$/.test(i.id))).toHaveLength(1)
      // Its roundabout: four more shapes in the road ground.
      const shapes = (x: typeof before) => x.world.items.find((i) => i.id === 'roads/ground')!.shapes.length
      expect(shapes(b)).toBe(shapes(before) + 4)
      // Its hall stands on the lawn, and its yard carries its click.
      const hall = b.layout.buildings.find((x) => x.id === 'new-school/new-course')!
      expect([onLawn(hall.box.x - 2, hall.box.y - 2), onLawn(hall.box.x + hall.box.w + 2, hall.box.y + hall.box.d + 2)]).toEqual([true, true])
      expect(b.world.items.find((i) => i.id === 'yard/new-school')).toMatchObject({ hit: 'new-school', primary: true })
    })
  }

  it('at (2, 1), off the peninsula, the school is left off the campus and the plots are unchanged', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const b = build(withSchool(2, 1))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(b.world.targets.has('new-school')).toBe(false)
    expect(ids(b.world).has('yard/new-school')).toBe(false)
    expect(b.layout.plots.map((p) => p.slot)).toEqual(before.layout.plots.map((p) => p.slot))
  })
})
