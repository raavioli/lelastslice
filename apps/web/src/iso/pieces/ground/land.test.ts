// The land as data: the peninsula outline, its smoothed ring, the lawn and bands, and the tiles derived from them
// (LLS-171 slice 1, spec section 4; tests L1 to L6 of section 7, sub slice A).
import { describe, expect, it } from 'vitest'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from './island'
import { BEACH_BAND, coastBand, coastDistance, CRUST_BAND, inBeach, inCrust, insetRing, LAND_OUTLINE, LAND_RING, LAND_SLOTS, LAND_TILES, LAWN_RING, land, onLand, onLawn, smoothRing } from './land'

type P = { x: number; y: number }
const flatPts = (ring: readonly P[]) => ring.map((p) => [p.x, p.y] as const)

// Whether two segments cross at a point that is not a shared end.
function cross(a: P, b: P, c: P, d: P): boolean {
  const o = (p: P, q: P, r: P) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x))
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)
}
function selfCrossings(ring: readonly P[]): number {
  let n = 0
  const m = ring.length
  for (let i = 0; i < m; i++) {
    for (let j = i + 2; j < m; j++) {
      if (i === 0 && j === m - 1) continue
      if (cross(ring[i]!, ring[(i + 1) % m]!, ring[j]!, ring[(j + 1) % m]!)) n++
    }
  }
  return n
}

describe('land', () => {
  it('smooths the outline to 101 points, sharp corners kept', () => {
    expect(LAND_RING).toHaveLength(101) // rule: land-ring-101
    const pts = flatPts(LAND_RING)
    for (const [x, y] of [[-134, 22], [160, 160], [28, 134], [28, 96], [-28, 96]] as const) {
      expect(pts, `${x},${y}`).toContainEqual([x, y])
    }
    expect(pts.slice(0, 3)).toEqual([[-134, 22], [-144.12, -12.88], [-148.12, -31.12]])
    expect(LAND_RING.slice(0, 3).map((p) => p.tag)).toEqual([0, 1, 1])
  })

  it('is one piece: a flood fill from the plaza tile reaches every land tile', () => {
    expect(LAND_TILES.size).toBe(3970) // rule: land-tiles-3970
    const fill = (tiles: ReadonlySet<string>): Set<string> => {
      const seen = new Set(['0,0'])
      const todo: [number, number][] = [[0, 0]]
      while (todo.length > 0) {
        const [i, j] = todo.pop()!
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const k = `${i + a},${j + b}`
          if (tiles.has(k) && !seen.has(k)) {
            seen.add(k)
            todo.push([i + a, j + b])
          }
        }
      }
      return seen
    }
    expect(fill(LAND_TILES).size).toBe(LAND_TILES.size) // rule: land-is-one-piece
    // The control: without the row j = -38 the neck is cut, and the mainland tile 0,-50 is not reached.
    expect(LAND_TILES.has('0,-50')).toBe(true)
    const cut = new Set([...LAND_TILES].filter((k) => k.split(',')[1] !== '-38'))
    expect(fill(cut).has('0,-50')).toBe(false)
  })

  it('tells land from water', () => {
    for (const [x, y] of [[0, 0], [113, 0], [0, -150], [-64, -64], [64, 64]] as const) expect(onLand(x, y), `${x},${y}`).toBe(true) // rule: on-land
    for (const [x, y] of [[200, 0], [0, 100], [12, 143], [-30.5, 95]] as const) expect(onLand(x, y), `${x},${y}`).toBe(false)
  })

  it('keeps the lawn inside the land, 3 units in', () => {
    for (const p of LAWN_RING) {
      expect(onLand(p.x, p.y), `${p.x},${p.y}`).toBe(true)
      expect(coastDistance(p.x, p.y), `${p.x},${p.y}`).toBeGreaterThanOrEqual(2.9) // rule: lawn-three-in
    }
    expect(selfCrossings(LAWN_RING)).toBe(0)
    expect(flatPts(LAWN_RING).slice(0, 2)).toEqual([[-131.37, 20.3], [-141.21, -13.62]])
    expect(onLawn(0, 0)).toBe(true)
    expect(onLawn(-150, -40)).toBe(false)
  })

  it('the crust band and the beach band lie on the land', () => {
    expect(CRUST_BAND).toHaveLength(34)
    expect(BEACH_BAND).toHaveLength(24)
    for (const band of [CRUST_BAND, BEACH_BAND]) expect(selfCrossings(band)).toBe(0)
    const inner = (from: number, to: number) => insetRing(LAND_RING, 8).filter((_, k) => LAND_RING[k]!.tag >= from && LAND_RING[k]!.tag <= to)
    for (const p of inner(0, 4)) expect(onLand(p.x, p.y)).toBe(true)
    for (const p of insetRing(LAND_RING, 12).filter((_, k) => LAND_RING[k]!.tag >= 18 && LAND_RING[k]!.tag <= 20)) expect(onLand(p.x, p.y)).toBe(true)
    expect(inCrust(-145, -50)).toBe(true)
    expect(inCrust(0, 0)).toBe(false)
    expect(inBeach(113, 0)).toBe(true)
    expect(inBeach(0, 0)).toBe(false)
    expect(coastBand(0, 4, 8)).toEqual(CRUST_BAND)
  })

  it('is deterministic', () => {
    expect(smoothRing(LAND_OUTLINE)).toEqual(smoothRing(LAND_OUTLINE))
    expect(smoothRing(LAND_OUTLINE)).toEqual(LAND_RING)
  })

  it('names the five land slots in slot order', () => {
    expect(LAND_SLOTS).toEqual([{ i: -1, j: 0 }, { i: 0, j: -1 }, { i: 0, j: 1 }, { i: -1, j: -1 }, { i: 1, j: 1 }])
  })

  it('draws the lawn sheet: 1 element, the lawn ring at the island top, and follows the piece rules', () => {
    checkPiece({ name: 'land', build: () => land(), elements: 1, ground: { top: ISLAND_TOP } })
    const [it] = land()
    expect(it).toMatchObject({ id: 'land', inert: true })
    expect(it!.shapes[0]).toMatchObject({ kind: 'poly', fill: C.lawn })
    expect(it!.shapes[0]!.kind === 'poly' && it!.shapes[0]!.pts).toHaveLength(2 * LAWN_RING.length)
  })
})
