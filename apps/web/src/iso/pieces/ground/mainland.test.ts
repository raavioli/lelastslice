// The mainland: three small houses across the neck (LLS-171 slice 1, spec section 6, "Mainland houses").
import { describe, expect, it } from 'vitest'
import { C, faces } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from './island'
import { onLawn } from './land'
import { mainland } from './mainland'

describe('mainland', () => {
  it('follows the five piece rules, 9 elements', () => {
    checkPiece({ name: 'mainland', build: () => mainland(), elements: 9 })
  })

  it('is three inert houses on the island top, 2.6 high, with no hit', () => {
    const items = mainland()
    expect(items.map((it) => it.id)).toEqual(['mainland/house-1', 'mainland/house-2', 'mainland/house-3'])
    expect(items.map((it) => it.box)).toEqual([
      { x: -34, y: -204, z: ISLAND_TOP, w: 8, d: 6, h: 2.6 },
      { x: 12, y: -196, z: ISLAND_TOP, w: 8, d: 6, h: 2.6 },
      { x: 14, y: -218, z: ISLAND_TOP, w: 8, d: 6, h: 2.6 },
    ])
    for (const it of items) {
      expect(it.inert).toBe(true)
      expect(it.hit).toBeUndefined()
      expect(it.shapes.map((s) => s.kind === 'poly' && s.fill)).toEqual([faces(C.doughTint, C.roof).left, faces(C.doughTint, C.roof).right, C.roof])
    }
  })

  it('stands the houses on the lawn', () => {
    for (const it of mainland()) for (const x of [it.box.x, it.box.x + it.box.w]) for (const y of [it.box.y, it.box.y + it.box.d]) expect(onLawn(x, y), it.id).toBe(true)
  })
})
