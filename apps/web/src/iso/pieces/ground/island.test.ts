// The island land piece and the tile sets every ground piece is built on
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "The archipelago", "Island sizes and the islet" and
// the "Island land" row of the piece catalogue).
import { describe, expect, it } from 'vitest'
import { checkPiece } from '../harness'
import { coastLoop, crustTiles, island, islandTiles, ISLAND_TOP, joinRings, lawnTiles, mix, plotIslandDef, ribbon, TILE, tileBounds, tileKey, tilesOf, type IslandDef, type Tiles } from './island'

const ENVELOPE = 28
const envelope = (cx: number, cy: number) => ({ x0: cx - ENVELOPE, y0: cy - ENVELOPE, x1: cx + ENVELOPE, y1: cy + ENVELOPE })

const HUB: IslandDef = { centre: { x: 0, y: 0 }, radius: 21, seed: 1, cover: [{ x0: -10, y0: -10, x1: 10, y1: 10 }], envelope: envelope(0, 0) }
const SCHOOL: IslandDef = { centre: { x: -64, y: 0 }, radius: 16, seed: 2, cover: [{ x0: -76, y0: -10, x1: -52, y1: 10 }], envelope: envelope(-64, 0) }
const PLOT = plotIslandDef({ i: -1, j: -1 })
const DEFS = { hub: HUB, school: SCHOOL, plot: PLOT }

const N4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const N8: [number, number][] = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]]

// How many 4-connected pieces a tile set is in.
function pieces(tiles: Tiles): number {
  const left = new Set(tiles)
  let n = 0
  while (left.size > 0) {
    n++
    const todo = [left.values().next().value!]
    left.delete(todo[0]!)
    while (todo.length > 0) {
      const [i, j] = todo.pop()!.split(',').map(Number) as [number, number]
      for (const [a, b] of N4) if (left.delete(tileKey(i + a, j + b))) todo.push(tileKey(i + a, j + b))
    }
  }
  return n
}

// The sea tiles inside the bounds of a set, grown by one tile all round.
function seaAround(tiles: Tiles): Set<string> {
  const cells = tilesOf(tiles)
  const is = cells.map((c) => c[0])
  const js = cells.map((c) => c[1])
  const sea = new Set<string>()
  for (let i = Math.min(...is) - 1; i <= Math.max(...is) + 1; i++) for (let j = Math.min(...js) - 1; j <= Math.max(...js) + 1; j++) if (!tiles.has(tileKey(i, j))) sea.add(tileKey(i, j))
  return sea
}

// The longest straight run of a coast, in tiles, and its number of corners.
function straightness(tiles: Tiles): { longest: number; corners: number } {
  const loop = coastLoop(tiles)
  let longest = 0
  loop.forEach(([x, y], k) => {
    const [nx, ny] = loop[(k + 1) % loop.length]!
    longest = Math.max(longest, (Math.abs(nx - x) + Math.abs(ny - y)) / TILE)
  })
  return { longest, corners: loop.length }
}

describe('island tiles', () => {
  it('cover every footprint with a margin of one coast tile', () => {
    for (const def of Object.values(DEFS)) {
      const tiles = islandTiles(def)
      for (const r of def.cover ?? []) {
        for (let x = r.x0 - TILE; x <= r.x1 + TILE; x += TILE) for (let y = r.y0 - TILE; y <= r.y1 + TILE; y += TILE) expect(tiles.has(tileKey(Math.round(x / TILE), Math.round(y / TILE))), `${x}, ${y}`).toBe(true)
      }
    }
  })

  it('keep every tile inside the envelope', () => {
    for (const [name, def] of Object.entries(DEFS)) {
      const b = tileBounds(islandTiles(def))
      const e = def.envelope!
      expect(b.x0, name).toBeGreaterThanOrEqual(e.x0)
      expect(b.y0, name).toBeGreaterThanOrEqual(e.y0)
      expect(b.x1, name).toBeLessThanOrEqual(e.x1)
      expect(b.y1, name).toBeLessThanOrEqual(e.y1)
    }
  })

  it('keep a footprint whole even where it leaves the envelope', () => {
    const tiles = islandTiles({ ...SCHOOL, cover: [{ x0: -100, y0: -4, x1: -64, y1: 4 }] })
    expect(tiles.has(tileKey(-25, 0))).toBe(true)
    expect(tileBounds(tiles).x0).toBeLessThan(SCHOOL.envelope!.x0)
  })

  it('have no lake and are in one piece', () => {
    for (const [name, def] of Object.entries(DEFS)) {
      const tiles = islandTiles(def)
      expect(pieces(tiles), name).toBe(1)
      expect(pieces(seaAround(tiles)), `${name} sea`).toBe(1)
    }
  })

  it('drop land that is not joined to what the island must hold, and refuse two footprints the land cannot join', () => {
    const far = { x0: 60, y0: 0, x1: 60, y1: 0 }
    const tiles = islandTiles({ centre: { x: 0, y: 0 }, radius: 6, seed: 1, cover: [far] })
    expect(pieces(tiles)).toBe(1)
    expect(tiles.has(tileKey(15, 0))).toBe(true)
    expect(tiles.has(tileKey(0, 0))).toBe(false)
    expect(() => islandTiles({ centre: { x: 0, y: 0 }, radius: 6, seed: 1, cover: [far, { x0: -60, y0: 0, x1: -60, y1: 0 }] })).toThrow(/island in pieces/)
  })

  it('have a crooked coast: no long straight shore', () => {
    for (const name of ['hub', 'school'] as const) {
      const { longest, corners } = straightness(islandTiles(DEFS[name]))
      expect(longest, `${name} longest run`).toBeLessThanOrEqual(5)
      expect(corners, `${name} corners`).toBeGreaterThanOrEqual(24)
    }
    // A square of the same size would have four corners.
    expect(straightness(islandTiles(PLOT)).corners).toBeGreaterThan(4)
  })

  it('are a pure function of the island: the same twice, another coast for another seed', () => {
    expect([...islandTiles(HUB)].sort()).toEqual([...islandTiles(HUB)].sort())
    expect([...islandTiles({ ...HUB, seed: 9 })].sort()).not.toEqual([...islandTiles(HUB)].sort())
  })

  it('split into lawn inside and crust at the rim', () => {
    for (const [name, def] of Object.entries(DEFS)) {
      const tiles = islandTiles(def)
      const lawn = lawnTiles(tiles)
      const crust = crustTiles(tiles)
      expect(lawn.size + crust.size, name).toBe(tiles.size)
      expect(lawn.size, name).toBeGreaterThan(0)
      expect(pieces(lawn), name).toBe(1)
      for (const [i, j] of tilesOf(lawn)) for (const [a, b] of N8) expect(tiles.has(tileKey(i + a, j + b)), `${name} lawn ${i}, ${j}`).toBe(true)
      // Every tile on the coast is crust: the golden rim runs all the way round.
      for (const [i, j] of tilesOf(tiles)) if (N4.some(([a, b]) => !tiles.has(tileKey(i + a, j + b)))) expect(crust.has(tileKey(i, j)), `${name} rim ${i}, ${j}`).toBe(true)
    }
  })

  it('list tiles by j and then by i, lowest first', () => {
    expect(tilesOf(new Set(['1,0', '0,1', '-1,0', '0,0', '0,-1']))).toEqual([[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]])
  })
})

describe('the coast loop', () => {
  it('is one closed ring of axis steps around every tile', () => {
    for (const [name, def] of Object.entries(DEFS)) {
      const tiles = islandTiles(def)
      const loop = coastLoop(tiles)
      let area = 0
      loop.forEach(([x, y], k) => {
        const [nx, ny] = loop[(k + 1) % loop.length]!
        expect(nx === x || ny === y, `${name} step ${k}`).toBe(true)
        expect(nx === x && ny === y, `${name} step ${k}`).toBe(false)
        area += x * ny - nx * y
      })
      expect(Math.abs(area) / 2, name).toBe(tiles.size * TILE * TILE)
    }
  })

  it('refuses a set in two pieces', () => {
    expect(() => coastLoop(new Set(['0,0', '5,5']))).toThrow(/one piece/)
  })
})

// The area a ring encloses, by the shoelace rule.
function area(pts: number[]): number {
  let a = 0
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) a += pts[j]! * pts[i + 1]! - pts[i]! * pts[j + 1]!
  return a / 2
}

describe('one ring for many', () => {
  const square = (x: number, y: number, s: number) => [x, y, x + s, y, x + s, y + s, x, y + s]

  it('joins rings so the steps between them enclose nothing', () => {
    const rings = [square(0, 0, 2), square(10, 3, 1), square(-7, 9, 3), square(4, -8, 2)]
    const one = joinRings(rings)
    expect(area(one)).toBeCloseTo(4 + 1 + 9 + 4)
    // Every step off a ring is walked once each way.
    const steps = new Map<string, number>()
    for (let i = 0; i < one.length; i += 2) {
      const [a, b] = [`${one[i]},${one[i + 1]}`, `${one[(i + 2) % one.length]},${one[(i + 3) % one.length]}`]
      steps.set(`${a}>${b}`, (steps.get(`${a}>${b}`) ?? 0) + 1)
    }
    for (const [step, n] of steps) {
      const [a, b] = step.split('>')
      const onRing = rings.some((r) => { const at = (k: number) => `${r[(2 * k) % r.length]},${r[(2 * k + 1) % r.length]}`; return [0, 1, 2, 3].some((k) => at(k) === a && at(k + 1) === b) })
      if (!onRing) expect(steps.get(`${b}>${a}`), step).toBe(n)
    }
    expect(joinRings([square(0, 0, 2)])).toEqual([...square(0, 0, 2), 0, 0])
  })

  it('turns a stroke into the ring around it', () => {
    expect(Math.abs(area(ribbon([0, 0, 10, 0], 0.5)))).toBeCloseTo(5)
    expect(ribbon([0, 0, 10, 0], 0.5)).toEqual([0, 0.25, 10, 0.25, 10, -0.25, 0, -0.25])
    expect(ribbon([0, 0, 4, 0, 4, 4], 1)).toHaveLength(12)
  })

  it('mixes two palette colours', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(mix('#c5deb1', '#aed29f', 0)).toBe('#c5deb1')
    expect(mix('#c5deb1', '#aed29f', 1)).toBe('#aed29f')
  })
})

describe('island land', () => {
  const school = islandTiles(SCHOOL)

  it('island land has 6 elements and a crooked coast', () => {
    checkPiece({
      name: 'school island',
      build: () => island({ id: 'sample', tiles: school, hit: 'school:sample' }),
      elements: 6,
      ground: { top: ISLAND_TOP },
      hits: { 'island/sample': 'school:sample' },
    })
    expect(straightness(school).longest).toBeLessThanOrEqual(5)
  })

  it('the land of the hub is scenery, with the same 6 elements', () => {
    checkPiece({ name: 'hub island', build: () => island({ id: 'hub', tiles: islandTiles(HUB) }), elements: 6, ground: { top: ISLAND_TOP } })
  })

  it('an empty plot is a small island whose land carries the plot', () => {
    const tiles = islandTiles(PLOT)
    expect(tiles.size).toBeLessThan(school.size / 4)
    checkPiece({ name: 'plot island', build: () => island({ id: 'plot-1', tiles, hit: 'plot:1' }), elements: 6, ground: { top: ISLAND_TOP }, hits: { 'island/plot-1': 'plot:1' } })
  })

  it('stands from the water to the island top, over its own tiles and no wider', () => {
    const [land] = island({ id: 'sample', tiles: school })
    const b = tileBounds(school)
    expect(land!.box).toEqual({ x: b.x0, y: b.y0, z: 0, w: b.x1 - b.x0, d: b.y1 - b.y0, h: ISLAND_TOP })
  })

  it('refuses an island too small to hold a lawn', () => {
    expect(() => island({ id: 'speck', tiles: new Set(['0,0', '1,0']) })).toThrow(/no lawn/)
  })
})
