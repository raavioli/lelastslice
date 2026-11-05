import { describe, expect, it } from 'vitest'
import { campusCatalogue, campusDone } from './campusFixture'
import { buildCampusLayout } from './layout'
import { GRASS } from './shapes'
import { buildWorld } from './world'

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
