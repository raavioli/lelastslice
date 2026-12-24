// The seats: seven, near band only (LLS-171 slice 2, spec section 6, "Seats, lamps").
import { describe, expect, it } from 'vitest'
import { C, shade } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from './island'
import { SEATS, seats } from './seat'

describe('seats', () => {
  it('follow the five piece rules, 21 elements: seven seats of three shapes', () => {
    checkPiece({ name: 'seats', build: () => seats(), elements: 21 })
  })

  it('stand on the island top, face +y, and are called seat/<n>', () => {
    const items = seats()
    expect(items.map((it) => it.id)).toEqual(Array.from({ length: 7 }, (_, k) => `seat/${k + 1}`))
    expect(SEATS).toEqual([[-21, 92.35], [-9, 92.35], [9, 92.35], [21, 92.35], [8, 15.6], [42, 15.6], [54, 15.6]])
    expect(items[0]!.box).toMatchObject({ x: -21.8, y: 92.05, z: ISLAND_TOP, w: 1.6, d: 0.6 })
    expect(items[0]!.box.h).toBeCloseTo(0.9, 6)
    for (const it of items) expect([it.inert, it.hit, it.primary]).toEqual([true, undefined, undefined])
  })

  it('draws legs, a seat and a back in the wood colours', () => {
    const s = seats()[0]!.shapes
    expect(s.map((x) => x.kind)).toEqual(['line', 'poly', 'poly'])
    expect(s[1]).toMatchObject({ fill: shade(C.dough, 0.42) })
    expect(s[2]).toMatchObject({ fill: shade(C.dough, 0.25) })
  })
})
