// The gulls (LLS-171 slice 2, spec section 6, "Gulls"; test G1).
import { describe, expect, it } from 'vitest'
import { checkPiece } from '../harness'
import { GULL_FLOOR, GULLS, gulls } from './gull'
import { isMoving } from './mover'

describe('the gulls', () => {
  it('follow the five piece rules, 1 element each, and run', () => {
    checkPiece({ name: 'gulls', build: (o) => gulls(o), elements: 3, moves: isMoving })
  })

  it('G1 fly above every mast and roof: none below the floor, and a gull at 13 is left out', () => {
    expect(GULL_FLOOR).toBe(14)
    expect(gulls({ reducedMotion: false }).map((g) => g.id)).toEqual(['gull/1', 'gull/2', 'gull/3'])
    for (const g of GULLS) expect(g.z).toBeGreaterThanOrEqual(GULL_FLOOR)
    expect(gulls({ reducedMotion: false }, [{ id: 'gull/9', axis: 'x', at: [0, 0], z: 13, by: 10 }])).toEqual([])
  })

  it('run at 2.5 units a second, each with its own phase', () => {
    const list = gulls({ reducedMotion: false })
    expect(list[0]!.run!.seconds).toBeCloseTo(40 / 2.5, 6)
    expect(list[1]!.run!.by).toBe(-40)
    expect(new Set(list.map((g) => g.run!.phase)).size).toBe(3)
  })
})
