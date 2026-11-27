// The lighthouse and the rule that places it (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md,
// "Lighthouse" row and the lighthouse rule).
import { describe, expect, it } from 'vitest'
import { checkPiece, drawnElements } from '../harness'
import { crustTiles, islandTiles, ISLAND_TOP, TILE, tileKey, tilesOf } from './island'
import { standsClear } from './islandTrees'
import { firstSchoolSlot, lighthouse, lighthouseSite } from './lighthouse'

const school = islandTiles({ centre: { x: -64, y: 0 }, radius: 16, seed: 2, cover: [{ x0: -76, y0: -10, x1: -52, y1: 10 }], envelope: { x0: -92, y0: -28, x1: -36, y1: 28 } })
const roads = [{ x0: -230, y0: 0, x1: 230, y1: 0 }]
const footprints = [{ x0: -74, y0: -14, x1: -60, y1: -6 }]

describe('lighthouse', () => {
  it('has 8 elements and follows the piece rules', () => {
    checkPiece({
      name: 'lighthouse',
      build: () => lighthouse({ x: -88, y: 8 }),
      elements: 8,
      // The beam is its own item, so the tower's box stays one tile wide.
      before: [['lighthouse', 'lighthouse/beam']],
    })
  })

  it('is a tower on one coast tile, standing on the island top', () => {
    const [tower, beam] = lighthouse({ x: -88, y: 8 })
    expect(tower!.box).toMatchObject({ x: -90, y: 6, z: ISLAND_TOP, w: TILE, d: TILE })
    expect(drawnElements([tower!])).toBe(7)
    expect(drawnElements([beam!])).toBe(1)
    expect(beam!.box.z).toBeGreaterThan(ISLAND_TOP + 8)
  })

  it('stands on the crust tile farthest from the plaza that is clear as a tree must be', () => {
    const site = lighthouseSite({ tiles: school, roads, footprints })!
    const crust = crustTiles(school)
    expect(crust.has(tileKey(site.i, site.j))).toBe(true)
    expect([site.x, site.y]).toEqual([site.i * TILE, site.j * TILE])
    expect(standsClear(site.x, site.y, roads, footprints)).toBe(true)
    const far = (i: number, j: number) => (i * TILE) ** 2 + (j * TILE) ** 2
    for (const [i, j] of tilesOf(crust)) {
      if (far(i, j) > far(site.i, site.j)) expect(standsClear(i * TILE, j * TILE, roads, footprints), `${i}, ${j} is farther`).toBe(false)
    }
    // Something built on that tile sends the lighthouse to another, no farther out.
    const built = [...footprints, { x0: site.x - 1, y0: site.y - 1, x1: site.x + 1, y1: site.y + 1 }]
    const moved = lighthouseSite({ tiles: school, roads, footprints: built })!
    expect([moved.i, moved.j]).not.toEqual([site.i, site.j])
    expect(far(moved.i, moved.j)).toBeLessThanOrEqual(far(site.i, site.j))
  })

  it('keeps off a road as a tree does', () => {
    const square = new Set<string>()
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) square.add(tileKey(i, j))
    // A road along the far row: the corner tiles on it are out, so the next row holds the farthest clear tile.
    expect(lighthouseSite({ tiles: square, roads: [{ x0: -40, y0: -8, x1: 40, y1: -8 }], footprints: [] })).toMatchObject({ i: -2, j: 2 })
  })

  it('breaks a tie by the lower j, then the lower i', () => {
    const square = new Set<string>()
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) square.add(tileKey(i, j))
    expect(lighthouseSite({ tiles: square, roads: [], footprints: [] })).toMatchObject({ i: -2, j: -2 })
    expect(lighthouseSite({ tiles: square, roads: [], footprints: [{ x0: -9, y0: -9, x1: -7, y1: -7 }] })).toMatchObject({ i: 2, j: -2 })
  })

  it('measures from the plaza it is given', () => {
    const square = new Set<string>()
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) square.add(tileKey(i, j))
    expect(lighthouseSite({ tiles: square, roads: [], footprints: [], plaza: { x: -8, y: -8 } })).toMatchObject({ i: 2, j: 2 })
  })

  it('has no site on an island with no clear crust tile', () => {
    const square = new Set<string>()
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) square.add(tileKey(i, j))
    expect(lighthouseSite({ tiles: square, roads: [], footprints: [{ x0: -6, y0: -6, x1: 6, y1: 6 }] })).toBeUndefined()
  })

  it('goes to the school whose slot comes first in slot order, or to the hub with no school', () => {
    expect(firstSchoolSlot([{ i: 0, j: 1 }, { i: 0, j: -1 }, { i: -1, j: 0 }])).toEqual({ i: -1, j: 0 })
    expect(firstSchoolSlot([{ i: 0, j: 1 }, { i: 0, j: -1 }])).toEqual({ i: 0, j: -1 })
    expect(firstSchoolSlot([{ i: 2, j: 1 }, { i: 1, j: 1 }, { i: 0, j: 2 }])).toEqual({ i: 1, j: 1 })
    expect(firstSchoolSlot([])).toBeUndefined()
  })
})
