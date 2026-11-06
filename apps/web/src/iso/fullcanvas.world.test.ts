import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import type { Catalogue } from '../catalogue'
import { buildCampusLayout } from './layout'
import type { Box3 } from './iso'
import { GRASS } from './shapes'
import { buildWorld, campusPart } from './world'
import { campusTestBudget } from '../test-campus-budget'

// Builds campuses of 30 schools: about 1 s idle per build, several times that under load.
campusTestBudget()

const layout = buildCampusLayout(campusCatalogue)
const world = buildWorld(campusCatalogue, layout, {}, campusDone)

describe('the ground in the draw list', () => {
  it('is painted before everything else, which is what lets the far jungle lie right over it', () => {
    expect(world.items[0]!.id).toBe('ground')
  })

  it('is one flat sheet of grass over the whole ground: no side faces, no outline, so it melts into the backdrop', () => {
    const ground = world.items.find((i) => i.id === 'ground')!
    expect(ground.shapes).toHaveLength(1)
    const [sheet] = ground.shapes
    expect(sheet).toMatchObject({ kind: 'poly', fill: GRASS, stroke: null })
    const xs = (sheet as { pts: number[] }).pts.filter((_, i) => i % 2 === 0)
    const g = layout.ground
    // The sheet's corners project to the ground's screen bounds (jitter moves them a fraction of a unit).
    expect(Math.min(...xs)).toBeCloseTo(g.x0 - g.y1, 0)
    expect(Math.max(...xs)).toBeCloseTo(g.x1 - g.y0, 0)
  })
})

describe('trees in the draw list', () => {
  const trees = world.items.filter((i) => i.id.startsWith('tree-'))

  it('draws one item per tree in the layout, and no more than the ceiling', () => {
    expect(trees).toHaveLength(layout.decor.filter((k) => k.kind === 'tree').length)
    expect(trees.length).toBeLessThanOrEqual(450)
    expect(trees.length).toBeLessThanOrEqual(1200)
  })

  it('keeps the whole draw list under its ceiling', () => {
    expect(world.items.length).toBeLessThanOrEqual(1700)
  })

  it('stands no tree on a label anchor: signboards, course names, roads and places keep their ground', () => {
    const boxes = layout.decor.filter((k) => k.kind === 'tree').map((k) => k.box)
    expect(world.labels.length).toBeGreaterThan(0)
    for (const l of world.labels) {
      for (const b of boxes) {
        const inside = l.at.x >= b.x - 0.5 && l.at.x <= b.x + b.w + 0.5 && l.at.y >= b.y - 0.5 && l.at.y <= b.y + b.d + 0.5
        expect(inside, `${l.id} under a tree at ${b.x},${b.y}`).toBe(false)
      }
    }
  })
})

describe('the tree cap, at the world level', () => {
  it('draws at most 1200 trees (1000 scattered, a few dozen a park) however many schools there are', () => {
    const big: Catalogue = {
      schools: Array.from({ length: 30 }, (_, i) => ({
        slug: `s${i}`,
        title: `School ${i}`,
        courses: Array.from({ length: 1 + (i % 4) }, (_, j) => ({
          slug: `c${i}-${j}`,
          title: `Course ${i}-${j}`,
          seasons: [{ slug: 's1', title: 'Season 1', episodes: [{ slug: 'e1', title: 'E1', lesson: 'L1' }] }],
        })),
      })),
    }
    const lay = buildCampusLayout(big)
    const wide = lay.decor.filter((k) => k.kind === 'tree').length
    const drawn = campusPart(big, lay).items.filter((i) => i.id.startsWith('tree-')).length
    expect(wide, 'trees in the layout, the cap reached').toBeGreaterThanOrEqual(1000) // 1643 without the cap
    expect(drawn).toBe(wide)
    expect(drawn).toBeLessThanOrEqual(1200)
  })
})

describe('label footprints', () => {
  // A label's footprint is the box of the thing it names: the signboard, the roof's building, the civic building. No tree box may overlap it.
  it('is clear of every tree box, and every label sits on such a box', () => {
    const trees = layout.decor.filter((k) => k.kind === 'tree').map((k) => k.box)
    const stands: { id: string; box: Box3 }[] = [
      ...layout.districts.map((d) => ({ id: `${d.id}/sign`, box: d.sign })),
      ...layout.buildings.map((b) => ({ id: b.id, box: b.box })),
      ...layout.civics.map((c) => ({ id: c.id, box: c.box })),
    ]
    const touches = (a: Box3, b: Box3) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d
    for (const l of world.labels) {
      const on = stands.filter((i) => l.at.x >= i.box.x && l.at.x <= i.box.x + i.box.w && l.at.y >= i.box.y && l.at.y <= i.box.y + i.box.d)
      expect(on.length, `${l.id} sits on a sign, building or civic building`).toBeGreaterThan(0)
      for (const i of on) for (const t of trees) expect(touches(i.box, t), `${l.id}: ${i.id} under a tree at ${t.x},${t.y}`).toBe(false)
    }
  })
})
