// Island trees: the three tree drawings and the scatter that places them
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, tree rows of the piece catalogue and "Scatter and
// placement rules").
import { describe, expect, it } from 'vitest'
import { checkPiece } from '../harness'
import { islandTiles, ISLAND_TOP, lawnTiles, mix, TILE, tileKey, tilesOf } from './island'
import { INK } from '../../drawlist'
import { C } from '../../shapes'
import { canopy, FOOTPRINT_CLEAR, islandTrees, MAX_ISLAND_TREES, MIN_ISLAND_TREES, ROAD_CLEAR, standsClear, TILES_PER_TREE, tree, treeSites, type TreeKind } from './islandTrees'

const hub = islandTiles({ centre: { x: 0, y: 0 }, radius: 21, seed: 1, cover: [{ x0: -10, y0: -10, x1: 10, y1: 10 }], envelope: { x0: -28, y0: -28, x1: 28, y1: 28 } })
const school = islandTiles({ centre: { x: -64, y: 0 }, radius: 16, seed: 2, cover: [{ x0: -76, y0: -10, x1: -52, y1: 10 }], envelope: { x0: -92, y0: -28, x1: -36, y1: 28 } })
const sports = islandTiles({ centre: { x: 64, y: 0 }, radius: 16, seed: 3, cover: [{ x0: 52, y0: -10, x1: 76, y1: 10 }], envelope: { x0: 36, y0: -28, x1: 92, y1: 28 } })

// The two trunks, as centre lines, and two buildings.
const roads = [
  { x0: -230, y0: 0, x1: 230, y1: 0 },
  { x0: 0, y0: -230, x1: 0, y1: 230 },
]
const footprints = [
  { x0: 6, y0: 6, x1: 16, y1: 14 },
  { x0: -74, y0: -14, x1: -60, y1: -6 },
]
const bare = { roads: [], footprints: [] }
// Every site a tree could take, with no share to an island: one tree for each tile.
const every = { tilesPerTree: 1, cap: Infinity }
// A coast tile has water on one of its four sides; every other tile is inland.
const coast = (tiles: ReadonlySet<string>, i: number, j: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !tiles.has(tileKey(i + a!, j + b!)))

describe('the three trees', () => {
  const budget: Record<TreeKind, number> = { grove: 4, cluster: 4, palm: 3 }
  for (const kind of ['grove', 'cluster', 'palm'] as const) {
    it(`a ${kind} has ${budget[kind]} elements and follows the piece rules`, () => {
      checkPiece({ name: kind, build: () => [tree(kind, 12.5, -7.25)], elements: budget[kind] })
    })
  }

  it('stand on the island top, with a box no wider than the room a footprint leaves', () => {
    for (const kind of ['grove', 'cluster', 'palm'] as const) {
      const t = tree(kind, 0, 0)
      expect(t.box.z, kind).toBe(ISLAND_TOP)
      expect(t.inert, kind).toBe(true)
      expect(t.box.w / 2, kind).toBeLessThanOrEqual(kind === 'grove' ? 2.6 : FOOTPRINT_CLEAR)
    }
  })
})

describe('a canopy', () => {
  const blobs: [number, number, number][] = [[0, 0, 5], [6, 0, 4], [11, 2, 3], [-3, 6, 4]]

  it('is one ring that draws nothing but the circles: every point lies on one', () => {
    const ring = canopy(blobs)
    for (let k = 0; k < ring.length; k += 2) {
      const on = blobs.some(([x, y, r]) => Math.abs(Math.hypot(ring[k]! - x, ring[k + 1]! - y) - r) < 1e-9)
      expect(on, `point ${k / 2}`).toBe(true)
    }
    // And every circle is walked all the way round: its 14 points are all there.
    for (const [x, y, r] of blobs) {
      let n = 0
      for (let k = 0; k < ring.length; k += 2) if (Math.abs(Math.hypot(ring[k]! - x, ring[k + 1]! - y) - r) < 1e-9) n++
      expect(n).toBeGreaterThanOrEqual(14)
    }
  })

  it('never steps from one circle to another except where they cross', () => {
    const ring = canopy(blobs)
    const longest = Math.max(...blobs.map(([, , r]) => 2 * r * Math.sin(Math.PI / 14)))
    for (let k = 0; k < ring.length; k += 2) {
      const step = Math.hypot(ring[(k + 2) % ring.length]! - ring[k]!, ring[(k + 3) % ring.length]! - ring[k + 1]!)
      expect(step, `step ${k / 2}`).toBeLessThanOrEqual(longest + 1e-9)
    }
  })

  it('refuses a circle that crosses no other', () => {
    expect(() => canopy([[0, 0, 5], [40, 0, 4]])).toThrow(/crosses no other/)
  })
})

describe('the scatter', () => {
  it('puts palms on coast tiles and round groves and clusters inland, on the lawn and on the crust inside the coast', () => {
    const sites = treeSites({ islands: [hub], ...bare, ...every })
    expect(sites.length).toBeGreaterThan(0)
    for (const s of sites) expect(coast(hub, s.i, s.j), `${s.kind} at ${s.i}, ${s.j}`).toBe(s.kind === 'palm') // rule: trees-by-tile-kind
    expect(new Set(sites.map((s) => s.kind))).toEqual(new Set(['grove', 'cluster', 'palm']))
    // Inland is more than the lawn: a round tree may stand on crust that has land on all four sides.
    const lawn = lawnTiles(hub)
    expect(sites.some((s) => s.kind !== 'palm' && !lawn.has(tileKey(s.i, s.j)))).toBe(true)
    expect(sites.some((s) => s.kind !== 'palm' && lawn.has(tileKey(s.i, s.j)))).toBe(true)
  })

  it('gives an island one tree for every 21 of its tiles, three at least, and far more round trees than palms', () => {
    expect([TILES_PER_TREE, MIN_ISLAND_TREES]).toEqual([21, 3])
    for (const tiles of [hub, school, sports]) {
      const sites = treeSites({ islands: [tiles], ...bare, cap: Infinity })
      expect(sites).toHaveLength(Math.max(3, Math.round(tiles.size / 21))) // rule: trees-island-share
      const palms = sites.filter((s) => s.kind === 'palm').length
      expect(sites.length - palms).toBeGreaterThanOrEqual(2 * palms)
    }
    // A coast tile is a palm's about 1 time in 12.
    const all = treeSites({ islands: [hub, school, sports], ...bare, ...every })
    const rim = [hub, school, sports].reduce((n, t) => n + tilesOf(t).filter(([i, j]) => coast(t, i, j)).length, 0)
    const palms = all.filter((s) => s.kind === 'palm').length
    expect(palms / rim).toBeGreaterThan(0.03)
    expect(palms / rim).toBeLessThan(0.15)
  })

  it('stands no tree in the crown of another', () => {
    const items = islandTrees({ islands: [hub, school, sports], ...bare, ...every })
    expect(items.length).toBeGreaterThan(30)
    for (let a = 0; a < items.length; a++) {
      for (let b = a + 1; b < items.length; b++) {
        const [p, q] = [items[a]!.box, items[b]!.box]
        const apart = p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.d <= q.y || q.y + q.d <= p.y
        expect(apart, `${items[a]!.id} x ${items[b]!.id}`).toBe(true) // rule: trees-stand-apart-on-island
      }
    }
  })

  it('lays the shadow of a round tree on what it stands on: lawn, or the sand of the crust', () => {
    const lawn = lawnTiles(hub)
    const sites = treeSites({ islands: [hub], ...bare, ...every }).filter((s) => s.kind !== 'palm')
    const items = islandTrees({ islands: [hub], ...bare, ...every })
    for (const s of sites) {
      const shadow = items.find((t) => t.id === `tree/${s.i},${s.j}`)!.shapes[0]!
      expect(shadow.kind === 'poly' && shadow.fill, `${s.i}, ${s.j}`).toBe(mix(lawn.has(tileKey(s.i, s.j)) ? C.lawn : C.dough, INK, 0.13)) // rule: tree-shadow-on-its-ground
    }
  })

  it('stands each tree on its own tile, moved by no more than a unit', () => {
    for (const s of treeSites({ islands: [hub, school], ...bare, ...every })) {
      expect(Math.abs(s.x - s.i * TILE), `${s.i}, ${s.j}`).toBeLessThanOrEqual(1)
      expect(Math.abs(s.y - s.j * TILE), `${s.i}, ${s.j}`).toBeLessThanOrEqual(1)
    }
  })

  it('trees avoid roads and footprints', () => {
    const open = treeSites({ islands: [hub, school], ...bare, ...every })
    const kept = treeSites({ islands: [hub, school], roads, footprints, ...every })
    expect(kept.length).toBeGreaterThan(0)
    expect(kept.length).toBeLessThan(open.length)
    for (const s of kept) {
      expect(Math.abs(s.y), `${s.i}, ${s.j} trunk along x`).toBeGreaterThanOrEqual(ROAD_CLEAR)
      expect(Math.abs(s.x), `${s.i}, ${s.j} trunk along y`).toBeGreaterThanOrEqual(ROAD_CLEAR)
      for (const f of footprints) {
        const off = s.x <= f.x0 - FOOTPRINT_CLEAR || s.x >= f.x1 + FOOTPRINT_CLEAR || s.y <= f.y0 - FOOTPRINT_CLEAR || s.y >= f.y1 + FOOTPRINT_CLEAR
        expect(off, `${s.kind} at ${s.x}, ${s.y}`).toBe(true)
      }
    }
    // The control: without the rule, trees do stand there.
    expect(open.some((s) => Math.abs(s.y) < ROAD_CLEAR)).toBe(true)
    expect(open.some((s) => footprints.some((f) => s.x > f.x0 && s.x < f.x1 && s.y > f.y0 && s.y < f.y1))).toBe(true)
  })

  it('keeps the box of every tree off every footprint, the wide grove too', () => {
    for (const t of islandTrees({ islands: [hub, school], roads, footprints, ...every })) {
      for (const f of footprints) {
        const apart = t.box.x + t.box.w <= f.x0 || t.box.x >= f.x1 || t.box.y + t.box.d <= f.y0 || t.box.y >= f.y1
        expect(apart, t.id).toBe(true)
      }
      // A bus box stays inside the carriageway, 2 units each side of the centre line.
      expect(t.box.y >= 2 || t.box.y + t.box.d <= -2, `${t.id} off the x trunk`).toBe(true)
      expect(t.box.x >= 2 || t.box.x + t.box.w <= -2, `${t.id} off the y trunk`).toBe(true)
    }
  })

  it('a road ends where its line ends: a tree may stand past it', () => {
    expect(standsClear(10, 1, [{ x0: -5, y0: 0, x1: 5, y1: 0 }], [])).toBe(true)
    expect(standsClear(5 + ROAD_CLEAR - 0.1, 1, [{ x0: -5, y0: 0, x1: 5, y1: 0 }], [])).toBe(false)
    expect(standsClear(0, ROAD_CLEAR, [{ x0: -5, y0: 0, x1: 5, y1: 0 }], [])).toBe(true)
    expect(standsClear(0, ROAD_CLEAR - 0.1, [{ x0: -5, y0: 0, x1: 5, y1: 0 }], [])).toBe(false)
  })

  it('island trees stay under the cap however many schools', () => {
    expect(MAX_ISLAND_TREES).toBe(60)
    const many = [hub, sports, school, ...[1, 2, 3, 4, 5, 6].map((n) => islandTiles({ centre: { x: 64 * n, y: 128 }, radius: 16, seed: 10 + n }))]
    expect(treeSites({ islands: many, ...bare, tilesPerTree: 4, cap: Infinity }).length).toBeGreaterThan(MAX_ISLAND_TREES)
    expect(treeSites({ islands: many, ...bare, tilesPerTree: 4 })).toHaveLength(MAX_ISLAND_TREES)
    expect(islandTrees({ islands: many, ...bare, tilesPerTree: 4 })).toHaveLength(MAX_ISLAND_TREES)
  })

  it('under the cap keeps trees island by island in the order given, and on an island those whose tile drew lowest', () => {
    const all = treeSites({ islands: [hub, sports, school], ...bare, cap: Infinity })
    const capped = treeSites({ islands: [hub, sports, school], ...bare, cap: 12 })
    expect(capped).toEqual(all.slice(0, 12))
    const onHub = treeSites({ islands: [hub], ...bare, cap: Infinity })
    expect(all.slice(0, onHub.length)).toEqual(onHub)
    // A smaller share keeps the first of a larger one: the order on an island does not depend on the share.
    const fewer = treeSites({ islands: [hub], ...bare, tilesPerTree: 42, cap: Infinity })
    expect(fewer.length).toBeLessThan(onHub.length)
    expect(onHub.slice(0, fewer.length)).toEqual(fewer) // rule: trees-kept-by-draw
    // The share spreads an island's trees over it: they are not its first tiles by row.
    const rows = onHub.map((s) => s.j)
    expect(Math.max(...rows) - Math.min(...rows)).toBeGreaterThan(4)
    // Another order of islands keeps other trees.
    expect(treeSites({ islands: [school, sports, hub], ...bare, cap: 12 })).not.toEqual(capped)
  })

  it('is a pure function of the tiles, and draws one inert item for each site', () => {
    const o = { islands: [hub, school], roads, footprints }
    expect(islandTrees(o)).toEqual(islandTrees(o))
    const items = islandTrees(o)
    expect(items.map((t) => t.id)).toEqual(treeSites(o).map((s) => `tree/${s.i},${s.j}`))
    expect(new Set(items.map((t) => t.id)).size).toBe(items.length)
    expect(items.every((t) => t.inert === true && t.hit === undefined)).toBe(true)
  })
})
