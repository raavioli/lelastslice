// Three clumps of reeds on the pond bank (LLS-171 ground slice, spec section 6, "Reeds").
import { describe, expect, it } from 'vitest'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { REEDS, reeds } from './reeds'

describe('reeds', () => {
  it('follow the five piece rules, 1 element each', () => {
    checkPiece({ name: 'reeds', build: () => reeds(), elements: 3 })
  })

  it('are reeds/1 to reeds/3, scenery, one olive shape each', () => {
    const items = reeds()
    expect(items.map((it) => it.id)).toEqual(['reeds/1', 'reeds/2', 'reeds/3'])
    for (const it of items) {
      expect(it.shapes).toHaveLength(1)
      expect(it.shapes[0]).toMatchObject({ fill: C.olive })
      expect([it.inert, it.hit, it.primary]).toEqual([true, undefined, undefined])
    }
  })

  it('R1 grows on the bank only: the three sites yield three clumps; the water and the lawn yield none', () => {
    expect(REEDS).toHaveLength(3)
    expect(reeds(REEDS)).toHaveLength(3)
    expect(reeds([[123, 96]])).toEqual([]) // on the water
    expect(reeds([[110, 95]])).toEqual([]) // on the lawn
  })
})
