// The quay: the stone apron, face, course, bollards and ladder of the harbour basin (LLS-171 slice 1, spec section 6, "quay()").
import { describe, expect, it } from 'vitest'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from './island'
import { quay } from './quay'

describe('quay', () => {
  it('follows the five piece rules, 5 elements', () => {
    checkPiece({ name: 'quay', build: () => quay(), elements: 5, ground: { top: ISLAND_TOP } })
  })

  it('is one inert sheet of five shapes in the spec order', () => {
    const items = quay()
    expect(items.map((it) => it.id)).toEqual(['quay'])
    const s = items[0]!.shapes
    expect(s.map((x) => x.kind)).toEqual(['poly', 'poly', 'line', 'poly', 'line'])
    expect(s[0]).toMatchObject({ fill: C.stone })
    expect(s[1]).toMatchObject({ fill: C.stoneSide })
    expect(s[2]).toMatchObject({ stroke: { color: C.stoneDark, width: 0.8 } })
    expect(s[3]).toMatchObject({ fill: C.inkSoft, stroke: null })
  })

  it('covers the apron from (-32, 92) to (32, 134) and stands at most as high as the land', () => {
    const [it] = quay()
    expect(it!.box).toMatchObject({ x: -32, y: 92, z: ISLAND_TOP - 0.01, w: 64, d: 42, h: 0.01 })
  })
})
