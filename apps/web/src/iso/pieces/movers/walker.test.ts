// People standing on the campus (LLS-171 slice 2, spec section 6, "Walkers and people standing").
import { describe, expect, it } from 'vitest'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { isMoving } from './mover'
import { STANDERS, standers, WALKS, walkers } from './walker'

describe('people standing', () => {
  it('follow the five piece rules, 2 elements each', () => {
    checkPiece({ name: 'standers', build: () => standers(), elements: 10 })
  })

  it('are stander/1 to stander/5, scenery, a body in a jumper and a head the colour of dough', () => {
    const items = standers()
    expect(items.map((it) => it.id)).toEqual(['stander/1', 'stander/2', 'stander/3', 'stander/4', 'stander/5'])
    expect(STANDERS).toEqual([[16.5, 14.6], [17.5, 14.9], [24.2, 6.4], [-16.5, 95.3], [-15.5, 95.2]])
    for (const it of items) {
      expect(it.shapes).toHaveLength(2)
      expect(it.shapes[1]).toMatchObject({ fill: C.doughTint })
      expect([it.inert, it.hit, it.primary]).toEqual([true, undefined, undefined])
    }
    // The jumper follows the number modulo 5: tomato, basil, ... the first five are all different.
    expect(new Set(items.map((it) => (it.shapes[0] as { fill: string }).fill)).size).toBe(5)
  })
})

describe('walkers', () => {
  const opts = { reducedMotion: false }

  it('follow the five piece rules, 2 elements each, and run', () => {
    checkPiece({ name: 'walkers', build: (o) => walkers(o), elements: 22, moves: isMoving })
  })

  it('V1 walk only on a path, the quay or the plaza: the 11 routes all yield a walker, and a route from (0, 30) yields none', () => {
    expect(WALKS).toHaveLength(11)
    expect(walkers(opts).map((w) => w.id)).toEqual(WALKS.map((w) => `walker/${WALKS.indexOf(w) + 1}`))
    expect(walkers(opts, [{ id: 'walker/12', axis: 'x', at: [0, 30], by: 10 }])).toEqual([])
    expect(walkers(opts, [{ id: 'walker/13', axis: 'y', at: [20, 17], by: 30 }])).toEqual([]) // starts on the walk, ends on the lawn
  })

  it('runs at 0.7 units a second, down its axis when by is below 0', () => {
    const w2 = walkers(opts)[1]! as ReturnType<typeof walkers>[number]
    expect(w2.run).toMatchObject({ axis: 'x', by: -24 })
    expect(w2.run!.seconds).toBeCloseTo(24 / 0.7, 6)
    expect(w2.box.x).toBeLessThan(58 - 24 + 1)
  })

  it('V2 never starts two walkers in step: 11 distinct phases, each under 1', () => {
    const phases = walkers(opts).map((w) => w.run!.phase!)
    expect(new Set(phases).size).toBe(11)
    for (const p of phases) expect(p >= 0 && p < 1).toBe(true)
  })
})
