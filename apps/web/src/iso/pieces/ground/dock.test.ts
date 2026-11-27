// The dock: a wooden deck from an island's coast out over the water
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Dock" row and the docks rule).
import { describe, expect, it } from 'vitest'
import { depthSort } from '../../depth'
import { checkPiece } from '../harness'
import { crustTiles, island, islandTiles, TILE, tileKey, tilesOf } from './island'
import { dock, dockSite, DOCK_LENGTH } from './dock'

const hub = islandTiles({ centre: { x: 0, y: 0 }, radius: 21, seed: 1, cover: [{ x0: -10, y0: -10, x1: 10, y1: 10 }], envelope: { x0: -28, y0: -28, x1: 28, y1: 28 } })
const islet = islandTiles({ centre: { x: 42, y: 42 }, radius: 9, seed: 4, cover: [{ x0: 35, y0: 35, x1: 49, y1: 49 }] })
const HUB = { x: 0, y: 0 }
const ISLET = { x: 42, y: 42 }

// The island tiles a box stands over.
function tilesUnder(box: { x: number; y: number; w: number; d: number }, tiles: ReadonlySet<string>): string[] {
  const out: string[] = []
  for (const [i, j] of tilesOf(tiles)) {
    const over = box.x < (i + 0.5) * TILE && box.x + box.w > (i - 0.5) * TILE && box.y < (j + 0.5) * TILE && box.y + box.d > (j - 0.5) * TILE
    if (over) out.push(tileKey(i, j))
  }
  return out
}

describe('dock', () => {
  it('has 4 elements and follows the piece rules', () => {
    for (const site of [dockSite(hub, ISLET), dockSite(islet, HUB), { x: 10, y: 4, axis: 'y' as const, dir: -1 as const }]) {
      checkPiece({ name: 'dock', build: () => dock({ id: 'hub', site }), elements: 4 })
    }
  })

  it('starts at the crust tile nearest the other island', () => {
    for (const [tiles, toward] of [[hub, ISLET], [islet, HUB]] as const) {
      const site = dockSite(tiles, toward)
      const d2 = (i: number, j: number) => (i * TILE - toward.x) ** 2 + (j * TILE - toward.y) ** 2
      const best = Math.min(...tilesOf(crustTiles(tiles)).map(([i, j]) => d2(i, j)))
      expect(crustTiles(tiles).has(tileKey(site.i, site.j))).toBe(true)
      expect(d2(site.i, site.j)).toBe(best)
    }
  })

  it('breaks a tie by the lower j, then the lower i', () => {
    // A square island and a point straight off its corner: tiles (2, 1) and (1, 2) are equally near.
    const square = new Set<string>()
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (!(i === 2 && j === 2)) square.add(tileKey(i, j))
    const site = dockSite(square, { x: 40, y: 40 })
    expect([site.i, site.j]).toEqual([2, 1])
    // And along a flat coast facing a far point level with the gap between two tiles.
    const flat = new Set<string>()
    for (let i = -1; i <= 1; i++) for (let j = -2; j <= 1; j++) flat.add(tileKey(i, j))
    expect([dockSite(flat, { x: 100, y: -2 }).i, dockSite(flat, { x: 100, y: -2 }).j]).toEqual([1, -1])
  })

  it('runs along x or along y, whichever points more nearly at the other island', () => {
    const one = new Set<string>()
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) one.add(tileKey(i, j))
    expect(dockSite(one, { x: 60, y: 10 })).toMatchObject({ axis: 'x', dir: 1 })
    expect(dockSite(one, { x: -60, y: 10 })).toMatchObject({ axis: 'x', dir: -1 })
    expect(dockSite(one, { x: 10, y: 60 })).toMatchObject({ axis: 'y', dir: 1 })
    expect(dockSite(one, { x: 10, y: -60 })).toMatchObject({ axis: 'y', dir: -1 })
  })

  it('leaves the coast at the middle of its tile edge and touches water only', () => {
    for (const [name, tiles, toward] of [['hub', hub, ISLET], ['islet', islet, HUB]] as const) {
      const site = dockSite(tiles, toward)
      const edge = site.axis === 'x' ? [site.i * TILE + (site.dir * TILE) / 2, site.j * TILE] : [site.i * TILE, site.j * TILE + (site.dir * TILE) / 2]
      expect([site.x, site.y], name).toEqual(edge)
      const [item] = dock({ id: name, site })
      expect(tilesUnder(item!.box, tiles), name).toEqual([])
      // The deck is as long as it says, measured from the coast.
      expect(site.axis === 'x' ? item!.box.w : item!.box.d, name).toBeGreaterThanOrEqual(DOCK_LENGTH)
    }
  })

  it('floats: its box starts at the water', () => {
    const [item] = dock({ id: 'hub', site: dockSite(hub, ISLET) })
    expect(item!.box.z).toBe(0)
    expect(item!.inert).toBe(true)
  })

  it('paints after its island where it runs toward the viewer, and before it where it runs away', () => {
    // The box of a crooked island can hold the water its dock stands over, so no axis separates the two;
    // depthSort then orders them by centre depth, and this is the order it must give.
    for (const [name, tiles, toward, dir] of [['hub', hub, ISLET, 1], ['islet', islet, HUB, -1]] as const) {
      const site = dockSite(tiles, toward)
      expect(site.dir, name).toBe(dir)
      const [land] = island({ id: name, tiles })
      const [item] = dock({ id: name, site })
      expect(depthSort([land!.box, item!.box]), name).toEqual(dir === 1 ? [0, 1] : [1, 0])
      expect(depthSort([item!.box, land!.box]), name).toEqual(dir === 1 ? [1, 0] : [0, 1])
    }
  })
})
