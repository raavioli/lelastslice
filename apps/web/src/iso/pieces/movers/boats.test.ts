// The boats: a sailboat, a rowing boat, a fishing boat and a ferry, ten on the
// campus, each on open water and heading along one world axis
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue" and "Motion and reduced motion").
import { describe, expect, it } from 'vitest'
import type { Box3 } from '../../iso'
import { checkPiece, drawnElements, PIECE_CHECKS } from '../harness'
import { BERTHS, boat, BOAT_AMP, BOAT_SHAPES, boats, type Berth, type BoatKind, type Water } from './boats'
import { isMoving, type Mover } from './mover'

const KINDS: BoatKind[] = ['sailboat', 'rowing', 'fishing', 'ferry']
const berth = (kind: BoatKind, axis: 'x' | 'y'): Berth => ({ id: `${kind}-${axis}`, kind, axis, at: [40, -36], by: 12 })

// A test sea for the demo campus. Land is each island's envelope and its
// shore, a road over water is a bridge, and everything else is open water.
const near = (x: number, y: number, cx: number, cy: number, half: number) => Math.abs(x - cx) <= half && Math.abs(y - cy) <= half
const ISLANDS: [number, number, number][] = [
  [0, 0, 32], [64, 0, 32], [-64, 0, 32], [0, -64, 32], [0, 64, 32], [42, 42, 15],
  [-64, -64, 10], [0, -128, 10], [64, -64, 10], [128, 0, 10], [64, 64, 10], [0, 128, 10], [-64, 64, 10], [-128, 0, 10],
]
const onBridge = (x: number, y: number) =>
  Math.abs(x) <= 4 || Math.abs(y) <= 4 || (Math.abs(Math.abs(x) - 64) <= 4 && Math.abs(y) <= 68) || (Math.abs(Math.abs(y) - 64) <= 4 && Math.abs(x) <= 68)
const sea: Water = (x, y) => !onBridge(x, y) && !ISLANDS.some(([cx, cy, half]) => near(x, y, cx, cy, half))

// Every whole unit of a box's footprint, edges included.
function footprint(b: Box3): [number, number][] {
  const out: [number, number][] = []
  for (let x = b.x; x < b.x + b.w + 1; x++) for (let y = b.y; y < b.y + b.d + 1; y++) out.push([Math.min(x, b.x + b.w), Math.min(y, b.y + b.d)])
  return out
}
const apart = (a: Box3, b: Box3) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.d <= b.y || b.y + b.d <= a.y

describe('each boat', () => {
  for (const kind of KINDS) {
    for (const axis of ['x', 'y'] as const) {
      it(`${kind} along ${axis} follows the five piece rules`, () => {
        const b = berth(kind, axis)
        const still = boat(b, { reducedMotion: true }).box
        // An island behind the boat paints before it, one in front paints after.
        const behind = { id: 'island behind', box: { x: still.x - 30, y: still.y - 30, z: 0, w: 30, d: 30, h: 1.5 } }
        const front = { id: 'island in front', box: { x: still.x + still.w, y: still.y + still.d, z: 0, w: 30, d: 30, h: 1.5 } }
        const checks = checkPiece({
          name: kind,
          build: (opts) => [boat(b, opts)],
          elements: BOAT_SHAPES[kind],
          moves: isMoving,
          slack: BOAT_AMP,
          probes: [behind, front],
          before: [
            [behind.id, b.id],
            [b.id, front.id],
          ],
        })
        expect(checks).toEqual(PIECE_CHECKS)
      })
    }
  }

  it('has the count of its catalogue row', () => {
    expect(BOAT_SHAPES).toEqual({ sailboat: 8, rowing: 7, fishing: 7, ferry: 11 })
  })

  it('floats: nothing of it is drawn under the water line', () => {
    for (const kind of KINDS) expect(boat(berth(kind, 'x'), { reducedMotion: false }).box.z).toBe(0)
  })

  it('heads along its own axis: the run grows the box that way only', () => {
    for (const kind of KINDS) {
      const x = boat(berth(kind, 'x'), { reducedMotion: false })
      const y = boat(berth(kind, 'y'), { reducedMotion: false })
      expect(x.run).toMatchObject({ axis: 'x', by: 12 })
      expect(y.run).toMatchObject({ axis: 'y', by: 12 })
      expect(x.box.w).toBeGreaterThan(x.box.d)
      expect(y.box.d).toBeGreaterThan(y.box.w)
      expect(x.run!.seconds).toBeGreaterThan(5)
    }
  })

  it('is one inert item, so no boat is in the tab order', () => {
    for (const kind of KINDS) {
      const b = boat(berth(kind, 'x'), { reducedMotion: false })
      expect(b.inert).toBe(true)
      expect(b.hit).toBeUndefined()
      expect(b.primary).toBeUndefined()
    }
  })
})

describe('the ten boats', () => {
  const fleet = (water: Water = sea, berths?: Berth[]): Mover[] => boats({ water, reducedMotion: false, ...(berths ? { berths } : {}) })
  const kindOf = (m: Mover) => BERTHS.find((b) => b.id === m.id)!.kind

  it('are 3 sailboats, 2 rowing boats, 3 fishing boats and 2 ferries', () => {
    const tally: Record<string, number> = {}
    for (const m of fleet()) tally[kindOf(m)] = (tally[kindOf(m)] ?? 0) + 1
    expect(tally).toEqual({ sailboat: 3, rowing: 2, fishing: 3, ferry: 2 })
    expect(new Set(fleet().map((m) => m.id)).size).toBe(10)
  })

  it('draw 81 shapes together, whatever the sea', () => {
    expect(drawnElements(fleet())).toBe(3 * 8 + 2 * 7 + 3 * 7 + 2 * 11)
    expect(drawnElements(fleet(() => true))).toBe(81)
  })

  it('boats sit on water tiles only: the whole run of every boat is open water', () => {
    for (const m of fleet()) for (const [x, y] of footprint(m.box)) expect(sea(x, y), `${m.id} at ${x}, ${y}`).toBe(true)
  })

  it('a berth that is land moves its boat to water nearby', () => {
    const at = BERTHS[0]!.at
    const withIsland: Water = (x, y) => sea(x, y) && !near(x, y, at[0], at[1], 12)
    const moved = fleet(withIsland)
    expect(moved).toHaveLength(10)
    for (const m of moved) for (const [x, y] of footprint(m.box)) expect(withIsland(x, y), `${m.id} at ${x}, ${y}`).toBe(true)
    const first = moved.find((m) => m.id === BERTHS[0]!.id)!
    expect(Math.hypot(first.box.x - at[0], first.box.y - at[1])).toBeLessThan(40)
  })

  it('no two runs cross', () => {
    const all = fleet()
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(apart(all[i]!.box, all[j]!.box), `${all[i]!.id} and ${all[j]!.id}`).toBe(true)
  })

  it('two boats given one berth are kept apart', () => {
    const twin: Berth[] = [
      { id: 'a', kind: 'ferry', axis: 'x', at: [200, 200], by: 12 },
      { id: 'b', kind: 'ferry', axis: 'x', at: [200, 200], by: 12 },
    ]
    const [a, b] = fleet(() => true, twin)
    expect(apart(a!.box, b!.box)).toBe(true)
  })

  it('every berth heads forward along x or y', () => {
    expect(BERTHS).toHaveLength(10)
    for (const b of BERTHS) {
      expect(['x', 'y']).toContain(b.axis)
      expect(b.by).toBeGreaterThan(0)
    }
  })

  it('is the same fleet every time, and stands still under reduced motion', () => {
    expect(JSON.stringify(fleet())).toBe(JSON.stringify(fleet()))
    const stood = boats({ water: sea, reducedMotion: true })
    expect(stood.some(isMoving)).toBe(false)
    expect(stood.map((m) => [m.id, m.box, m.shapes])).toEqual(fleet().map((m) => [m.id, m.box, m.shapes]))
  })
})
