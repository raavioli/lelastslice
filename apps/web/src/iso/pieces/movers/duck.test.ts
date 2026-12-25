// The duck on the pond (LLS-171 ground slice, spec section 6, "Duck").
import { describe, expect, it } from 'vitest'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { DUCKS, ducks } from './duck'
import { isMoving } from './mover'

describe('duck', () => {
  it('follows the five piece rules, 2 elements, and runs', () => {
    checkPiece({ name: 'duck', build: (o) => ducks(o), elements: 2, moves: isMoving })
  })

  it('is duck/1: a pale body and a green head, paddling 8 units at 0.4 a second', () => {
    const [d] = ducks({ reducedMotion: false })
    expect(d!.id).toBe('duck/1')
    expect(d!.shapes).toHaveLength(2)
    expect(d!.shapes[0]).toMatchObject({ fill: C.paperLight })
    expect(d!.shapes[1]).toMatchObject({ fill: C.basil })
    expect(d!.run).toMatchObject({ axis: 'x', by: 8, phase: 0.4 })
    expect(d!.run!.seconds).toBeCloseTo(20, 6)
  })

  it('D1 paddles on the deep water only', () => {
    expect(DUCKS).toHaveLength(1)
    expect(ducks({ reducedMotion: false })).toHaveLength(1)
    expect(ducks({ reducedMotion: false }, [{ id: 'duck/2', axis: 'x', at: [119.5, 96.5], by: 30 }])).toEqual([])
  })
})
