// The supply van and the van parked at the kitchen door (LLS-171 slice 2, spec section 6, "Van"; tests N1 and N2).
import { describe, expect, it } from 'vitest'
import { PITCH } from '../../slots'
import { checkPiece, drawnElements } from '../harness'
import { isMoving } from './mover'
import { SCOOTERS } from './scooter'
import { van, VAN_SHAPES, VANS, vans } from './van'

const CLEAR = 8
const HALF = 2.5 // half the length of a van
const SCOOTER_HALF = 0.95 // the rear of the bag, behind the middle of a scooter

// A road run keeps CLEAR from every lattice crossing: the run, end to end and the length of the van, meets none.
const clear = (from: number, to: number): boolean => {
  for (let k = Math.floor((from - CLEAR) / PITCH); k <= Math.ceil((to + CLEAR) / PITCH); k++) if (from - CLEAR < k * PITCH && to + CLEAR > k * PITCH) return false
  return true
}
const runOf = (v: { axis: 'x' | 'y'; at: [number, number]; by?: number }, half: number): [number, number] => {
  const a = v.axis === 'x' ? v.at[0] : v.at[1]
  const by = v.by ?? 0
  return [Math.min(a, a + by) - half, Math.max(a, a + by) + half]
}

describe('vans', () => {
  it('N1 follow the five piece rules, VAN_SHAPES elements each: the supply van runs and the kitchen van is parked, in both motion modes', () => {
    checkPiece({ name: 'vans', build: (o) => vans(o), elements: 2 * VAN_SHAPES, moves: isMoving })
    expect(VANS.map((v) => v.id)).toEqual(['van/supply', 'van/kitchen'])
    for (const reducedMotion of [false, true]) {
      const items = vans({ reducedMotion })
      for (const it of items) expect(drawnElements([it]), it.id).toBe(VAN_SHAPES)
      expect(isMoving(items.find((i) => i.id === 'van/kitchen')!), `kitchen van, reducedMotion ${reducedMotion}`).toBe(false)
      expect(isMoving(items.find((i) => i.id === 'van/supply')!), `supply van, reducedMotion ${reducedMotion}`).toBe(!reducedMotion)
    }
  })

  it('runs the supply van up trunk/y from the mainland at 1.6 units a second', () => {
    const supply = vans({ reducedMotion: false })[0]! as ReturnType<typeof van>
    expect(supply.run).toEqual({ axis: 'y', by: 37, seconds: 37 / 1.6 })
    expect(supply.box.y).toBeCloseTo(-117 - 2.5, 3)
  })

  it('heads the way it runs: a van that runs down its axis is the mirror of one that runs up', () => {
    const up = van({ id: 'u', axis: 'y', at: [0, 0], by: 10 }, { reducedMotion: true })
    const down = van({ id: 'd', axis: 'y', at: [0, 0], by: -10 }, { reducedMotion: true })
    expect(up.box.d).toBeCloseTo(down.box.d, 6)
    expect(up.shapes[2]).not.toEqual(down.shapes[2])
  })

  it('N2 keeps every road run of a van and a scooter 8 clear of every lattice crossing, and reports a run through (64, 0)', () => {
    for (const v of VANS.filter((x) => x.by !== undefined)) {
      const [from, to] = runOf(v, HALF)
      expect(clear(from, to), v.id).toBe(true)
    }
    for (const s of SCOOTERS) {
      const [from, to] = runOf(s, SCOOTER_HALF)
      expect(clear(from, to), s.id).toBe(true)
    }
    const [from, to] = runOf({ axis: 'x', at: [50, 0], by: 14 }, HALF)
    expect(clear(from, to), 'the control, a van run through (64, 0)').toBe(false)
    const [sFrom, sTo] = runOf({ ...SCOOTERS[0]!, at: [50, 0] }, SCOOTER_HALF)
    expect(clear(sFrom, sTo), 'the control, a scooter run through (64, 0)').toBe(false)
  })
})
