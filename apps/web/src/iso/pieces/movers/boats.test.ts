// The boats: a sailboat, a rowing boat, a fishing boat and a ferry, ten on the
// campus, each on open water and heading along one world axis
// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Piece catalogue" and "Motion and reduced motion").
import { describe, expect, it } from 'vitest'
import type { Box3 } from '../../iso'
import { breakwater } from '../ground/breakwater'
import { coastDistance, onLand, BASIN } from '../ground/land'
import { FERRY_PIER, MARINA_PIER, pier } from '../ground/pier'
import { checkPiece, drawnElements, PIECE_CHECKS } from '../harness'
import { BERTHS, boat, BOAT_AMP, BOAT_SHAPES, boats, type Berth, type BoatKind, type Water } from './boats'
import { isMoving, type Mover } from './mover'

const KINDS: BoatKind[] = ['sailboat', 'rowing', 'fishing', 'ferry']
const berth = (kind: BoatKind, axis: 'x' | 'y'): Berth => ({ id: `${kind}-${axis}`, kind, axis, at: [40, -36], by: 12 })

// A test sea for the peninsula (LLS-171 slice 1, spec section 6, "Boats and water"): off the land and 2 units off every coast, and not
// within 1 unit of either pier, either breakwater arm or either mouth buoy.
const near = (x: number, y: number, cx: number, cy: number, half: number) => Math.abs(x - cx) <= half && Math.abs(y - cy) <= half
const rectOf = (b: Box3) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d })
const TAKEN = [
  ...[...pier(FERRY_PIER), ...pier(MARINA_PIER)].map((i) => rectOf(i.box)),
  ...breakwater().filter((i) => i.id.startsWith('breakwater/arm-')).map((i) => rectOf(i.box)),
  ...[[6, 146], [29, 146]].map(([x, y]) => ({ x0: x! - 1.5, y0: y! - 1.5, x1: x! + 1.5, y1: y! + 1.5 })),
]
const sea: Water = (x, y) => !onLand(x, y) && coastDistance(x, y) >= 2 && !TAKEN.some((r) => x >= r.x0 - 1 && x <= r.x1 + 1 && y >= r.y0 - 1 && y <= r.y1 + 1)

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

  it('takes every berth where it is given', () => {
    const fleet = boats({ water: sea, reducedMotion: false })
    expect(fleet).toHaveLength(10)
    for (const b of BERTHS) {
      const m = fleet.find((x) => x.id === b.id)!
      expect(m.box, b.id).toEqual(boat(b, { reducedMotion: false }).box)
    }
    // The berths, as the slice 2 spec gives them (section 6, "Boats and the mouth") but for ferry-1, which the engine's box moves (boats.ts).
    expect(BERTHS.map((b) => [b.id, b.kind, b.axis, ...b.at, b.by])).toEqual([
      ['fishing-boat-1', 'fishing', 'y', -18, 104, 6],
      ['fishing-boat-2', 'fishing', 'y', 21, 166, -40],
      ['fishing-boat-3', 'fishing', 'x', -20, 124, 6],
      ['row-boat-1', 'rowing', 'x', -3, 122, 8],
      ['row-boat-2', 'rowing', 'y', 134, 22, 8],
      ['ferry-1', 'ferry', 'x', 136, 10, 18],
      ['ferry-2', 'ferry', 'y', 150, -70, 18],
      ['sail-boat-1', 'sailboat', 'y', 13, 122, 44],
      ['sail-boat-2', 'sailboat', 'x', -120, 120, 16],
      ['sail-boat-3', 'sailboat', 'y', 176, 120, 16],
    ])
  })

  it('keeps three boats moored in the basin, their whole run inside it', () => {
    const moored = BERTHS.filter((b) => ['fishing-boat-1', 'fishing-boat-3', 'row-boat-1'].includes(b.id))
    expect(moored).toHaveLength(3)
    for (const b of moored) {
      const m = boat(b, { reducedMotion: false }).box
      expect([m.x >= BASIN.x0, m.y >= BASIN.y0, m.x + m.w <= BASIN.x1, m.y + m.d <= BASIN.y1], b.id).toEqual([true, true, true, true])
    }
  })

  it('one boat leaves by the mouth and one comes home through it, each on its right', () => {
    const run = (id: string) => boat(BERTHS.find((b) => b.id === id)!, { reducedMotion: false })
    const sail = run('sail-boat-1')
    const fish = run('fishing-boat-2')
    for (const m of [sail, fish]) {
      expect([m.box.y <= 139, m.box.y + m.box.d >= 146], m.id).toEqual([true, true])
      expect([m.box.x > 6, m.box.x + m.box.w < 29], m.id).toEqual([true, true]) // between the buoys at x 6 and 29
    }
    expect(sail.box.x + sail.box.w).toBeLessThanOrEqual(fish.box.x)
    expect(BERTHS.find((b) => b.id === 'sail-boat-1')!.by).toBeGreaterThan(0)
    expect(BERTHS.find((b) => b.id === 'fishing-boat-2')!.by).toBeLessThan(0)
  })

  it('a boat heading down its axis is the mirror of one heading up', () => {
    const at: [number, number] = [21, 160]
    for (const axis of ['x', 'y'] as const) {
      const up = boat({ id: 'f', kind: 'fishing', axis, at, by: 6 }, { reducedMotion: false })
      const down = boat({ id: 'f', kind: 'fishing', axis, at, by: -6 }, { reducedMotion: false })
      const lo = axis === 'x' ? up.box.x : up.box.y
      const len = axis === 'x' ? up.box.w : up.box.d
      const c = axis === 'x' ? at[0] : at[1]
      const want = axis === 'x' ? { ...up.box, x: 2 * c - lo - len } : { ...up.box, y: 2 * c - lo - len }
      expect(down.box, axis).toEqual(want)
      expect(down.run).toMatchObject({ axis, by: -6 })
      expect(down.run!.seconds).toBeGreaterThan(0)
    }
  })

  it('keeps every boat afloat, 2 units off the coast', () => {
    const afloat = (b: Box3) => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]].every(([x, y]) => !onLand(x!, y!) && coastDistance(x!, y!) >= 2)
    for (const m of boats({ water: sea, reducedMotion: false })) expect(afloat(m.box), m.id).toBe(true)
    // The control: a berth on the quay is not afloat, and the check says so.
    const onQuay = boat({ ...BERTHS[0]!, at: [-18, 92] }, { reducedMotion: false }).box
    expect(afloat(onQuay)).toBe(false)
  })

  it('two boats given one berth are kept apart', () => {
    const twin: Berth[] = [
      { id: 'a', kind: 'ferry', axis: 'x', at: [200, 200], by: 12 },
      { id: 'b', kind: 'ferry', axis: 'x', at: [200, 200], by: 12 },
    ]
    const [a, b] = fleet(() => true, twin)
    expect(apart(a!.box, b!.box)).toBe(true)
  })

  it('every berth heads along x or y, and only the one coming home through the mouth heads down', () => {
    expect(BERTHS).toHaveLength(10)
    for (const b of BERTHS) {
      expect(['x', 'y']).toContain(b.axis)
      expect(b.by < 0, b.id).toBe(b.id === 'fishing-boat-2')
    }
  })

  it('is the same fleet every time, and stands still under reduced motion', () => {
    expect(JSON.stringify(fleet())).toBe(JSON.stringify(fleet()))
    const stood = boats({ water: sea, reducedMotion: true })
    expect(stood.some(isMoving)).toBe(false)
    expect(stood.map((m) => [m.id, m.box, m.shapes])).toEqual(fleet().map((m) => [m.id, m.box, m.shapes]))
  })
})
