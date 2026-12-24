// The delivery scooters (LLS-171 slice 2, spec section 6, "Scooter"; tests S1 and S2).
import { describe, expect, it } from 'vitest'
import { project } from '../../iso'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from '../ground/island'
import { isMoving, type Mover } from './mover'
import { scooter, SCOOTERS, scooters } from './scooter'

const opts = { reducedMotion: false }
const out = () => scooters(opts)[0]!
const back = () => scooters(opts)[1]!

describe('the scooters', () => {
  it('follow the five piece rules, 5 elements each, and run', () => {
    checkPiece({ name: 'scooters', build: (o) => scooters(o), elements: 10, moves: isMoving })
    expect(SCOOTERS.map((s) => s.id)).toEqual(['scooter/out', 'scooter/back'])
  })

  it('S1 keep right: out at y 1.1, back at y -1.1', () => {
    const mid = (m: Mover) => m.box.y + m.box.d / 2
    expect(mid(out())).toBeCloseTo(1.1, 3)
    expect(mid(back())).toBeCloseTo(-1.1, 3)
    // On a road along y the right of the way is -sign: a scooter heading up y rides at x - 1.1.
    const up = scooter({ id: 's', axis: 'y', at: [10, 0], by: 5, load: 'out' }, opts)
    expect(up.box.x + up.box.w / 2).toBeCloseTo(10 - 1.1, 3)
  })

  it('S2 carry the bag out and bring it back folded: shape 5 rises to 1.4 going out and 0.9 coming back', () => {
    const top = (m: Mover) => {
      const s = m.shapes[4]! as { pts: number[] }
      let best = Infinity
      for (let i = 0; i < s.pts.length; i += 2) best = Math.min(best, s.pts[i + 1]!)
      return best
    }
    // The topmost point of the bag on the page: the end of its top edge farthest back along x, with y across 1.1 or -1.1.
    const rise = (m: Mover, z: number) => project(m.run!.by > 0 ? 32 - 0.95 : 54 + 0.45, m.run!.by > 0 ? 1.1 : -1.1, ISLAND_TOP + z).y
    expect(top(out())).toBeCloseTo(rise(out(), 1.4), 1)
    expect(top(back())).toBeCloseTo(rise(back(), 0.9), 1)
  })

  it('draws a cheese helmet, a tomato bag, a paper body and ink wheels', () => {
    const fills = out().shapes.map((s) => (s as { fill?: string }).fill)
    expect(fills).toEqual([C.ink, C.paperLight, expect.any(String), C.cheese, C.tomato])
  })

  it('runs at 2.4 units a second, 22 each way, along the trunk', () => {
    expect(out().run).toMatchObject({ axis: 'x', by: 22 })
    expect(out().run!.seconds).toBeCloseTo(22 / 2.4, 6)
    expect(back().run!.by).toBe(-22)
  })
})
