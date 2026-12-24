// The crates by the kitchen door (LLS-171 slice 2, spec section 6, "Van").
import { describe, expect, it } from 'vitest'
import { C, shade } from '../../shapes'
import { checkPiece } from '../harness'
import { crates } from './crates'
import { ISLAND_TOP } from './island'

describe('crates', () => {
  it('follow the five piece rules, 3 elements', () => {
    checkPiece({ name: 'crates', build: () => crates(), elements: 3 })
  })

  it('are one inert item, crates/kitchen, of tomatoes in wooden crates, standing on the island top', () => {
    const [it, ...rest] = crates()
    expect(rest).toEqual([])
    expect(it!.id).toBe('crates/kitchen')
    expect(it!.box).toMatchObject({ x: 23.5, y: 8.7, z: ISLAND_TOP, w: 1, d: 1.6, h: 1 })
    expect(it!.inert).toBe(true)
    expect(it!.shapes.map((s) => (s.kind === 'poly' ? s.fill : null))).toEqual([shade(C.dough, 0.42), shade(C.dough, 0.25), C.tomato])
  })
})
