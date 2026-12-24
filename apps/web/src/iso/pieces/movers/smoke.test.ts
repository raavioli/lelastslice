// The chimney of the Pizza Center and its smoke (LLS-171 slice 2, spec section 6, "Chimney and smoke").
import { describe, expect, it } from 'vitest'
import { C, faces } from '../../shapes'
import { checkPiece } from '../harness'
import { depthSort } from '../../depth'
import { isMoving, runOffset } from './mover'
import { chimney, smoke } from './smoke'

describe('the chimney', () => {
  it('follows the five piece rules, 3 elements', () => {
    checkPiece({ name: 'chimney', build: () => chimney(), elements: 3, slack: 0.05 })
  })

  it('is a brick block at the back of the Pizza Center roof, over the oven', () => {
    const [it] = chimney()
    expect(it!.id).toBe('smoke/chimney')
    expect(it!.box).toMatchObject({ x: 12.4, y: 5, z: 5.5, w: 1.2, d: 1.2, h: 1.6 })
    expect(it!.shapes[0]).toMatchObject({ fill: faces(C.brick).left })
    expect(it!.inert).toBe(true)
  })
})

describe('the smoke', () => {
  const puffs = smoke({ reducedMotion: false })

  it('follows the five piece rules, 1 element each', () => {
    checkPiece({ name: 'smoke', build: (o) => smoke(o), elements: 3, moves: isMoving })
  })

  it('U1 rises in three puffs a third of a cycle apart, stacked in the still frame, sharing no volume', () => {
    expect(puffs.map((p) => p.id)).toEqual(['smoke/puff-1', 'smoke/puff-2', 'smoke/puff-3'])
    expect(puffs.map((p) => p.run)).toEqual([0, 1, 2].map((k) => ({ axis: 'z', by: 1.3, seconds: 5, phase: k / 3 })))
    expect(runOffset(puffs[0]!.run!).x).toBe(0)
    // Stacked: in the still frame each puff is higher up the page than the one before.
    const stills = smoke({ reducedMotion: true })
    const tops = stills.map((p) => Math.min(...p.shapes.flatMap((s) => (s.kind === 'poly' ? s.pts.filter((_, i) => i % 2 === 1) : []))))
    expect(tops[1]!).toBeLessThan(tops[0]!)
    expect(tops[2]!).toBeLessThan(tops[1]!)
    const meet = (a: (typeof puffs)[number]['box'], b: typeof a) => a.z < b.z + b.h && b.z < a.z + a.h
    for (const [i, j] of [[0, 1], [1, 2], [0, 2]] as const) expect(meet(puffs[i]!.box, puffs[j]!.box), `${i} and ${j}`).toBe(false)
    expect(depthSort(puffs.map((p) => p.box))).toHaveLength(3)
  })
})
