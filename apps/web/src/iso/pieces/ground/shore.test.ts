// The shore piece: the pale shallows around an island and the foam line at
// its water line (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Shore" row of the piece catalogue).
import { describe, expect, it } from 'vitest'
import type { Shape } from '../../drawlist'
import { project } from '../../iso'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { island, islandTiles, tileKey, tilesOf, TILE } from './island'
import { openWater, shore, shoreTiles, SHORE_TOP } from './shore'

const tiles = islandTiles({ centre: { x: -64, y: 0 }, radius: 16, seed: 2, cover: [{ x0: -76, y0: -10, x1: -52, y1: 10 }], envelope: { x0: -92, y0: -28, x1: -36, y1: 28 } })

function inside(pts: number[], x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    if (pts[i + 1]! > y !== pts[j + 1]! > y && x < ((pts[j]! - pts[i]!) * (y - pts[i + 1]!)) / (pts[j + 1]! - pts[i + 1]!) + pts[i]!) hit = !hit
  }
  return hit
}

describe('shore', () => {
  it('shore has 2 elements (water ring plus dashed foam line) and lies outside the island tiles', () => {
    const [land] = island({ id: 'sample', tiles })
    checkPiece({
      name: 'shore',
      build: () => shore({ id: 'sample', tiles }),
      elements: 2,
      ground: { top: SHORE_TOP },
      // The land of its own island paints over it, by height and not by centre depth.
      probes: [{ id: 'land', box: land!.box }],
      before: [['shore/sample', 'land']],
    })
    const ring = shoreTiles(tiles)
    expect(ring.size).toBeGreaterThan(0)
    for (const [i, j] of tilesOf(ring)) {
      expect(tiles.has(tileKey(i, j)), `${i}, ${j} is island`).toBe(false)
      let touches = false
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (tiles.has(tileKey(i + a, j + b))) touches = true
      expect(touches, `${i}, ${j} touches the island`).toBe(true)
    }
  })

  it('rings the whole island: every sea tile beside it is shore', () => {
    const ring = shoreTiles(tiles)
    for (const [i, j] of tilesOf(tiles)) {
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) expect(tiles.has(tileKey(i + a, j + b)) || ring.has(tileKey(i + a, j + b)), `${i + a}, ${j + b}`).toBe(true)
    }
  })

  it('paints the shallows under every shore tile, in the water colour, and the foam as a dashed line with no fill', () => {
    const [item] = shore({ id: 'sample', tiles })
    const [water, foam] = item!.shapes as [Extract<Shape, { kind: 'poly' }>, Extract<Shape, { kind: 'poly' }>]
    expect(water.fill).toBe(C.water)
    for (const [i, j] of [...tilesOf(shoreTiles(tiles)), ...tilesOf(tiles)]) {
      const p = project(i * TILE, j * TILE, SHORE_TOP)
      expect(inside(water.pts, p.x, p.y), `${i}, ${j}`).toBe(true)
    }
    expect(foam.fill).toBeNull()
    expect(foam.stroke?.color).toBe(C.paperLight)
    expect(foam.stroke?.dash?.length).toBeGreaterThan(0)
  })

  it('lies at the water, below the island land and below anything afloat', () => {
    const [item] = shore({ id: 'sample', tiles })
    expect(item!.box.z + item!.box.h).toBe(SHORE_TOP)
    expect(SHORE_TOP).toBeLessThan(0)
  })

  it('open water is neither an island tile nor a shore', () => {
    const water = openWater([tiles])
    const [li, lj] = tilesOf(tiles)[0]!
    expect(water(li * TILE, lj * TILE)).toBe(false)
    for (const [i, j] of tilesOf(shoreTiles(tiles))) expect(water(i * TILE + 1.9, j * TILE - 1.9), `${i}, ${j}`).toBe(false)
    expect(water(0, 0)).toBe(true)
    expect(water(-64, 40)).toBe(true)
  })
})
