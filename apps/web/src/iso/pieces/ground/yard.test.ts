// The yard and the plot ground: the two ground sheets that carry a click (LLS-171 slice 1, spec section 6, rows 7 and 8).
import { describe, expect, it } from 'vitest'
import { C, shade } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from './island'
import { plotGround, yard } from './yard'

const rect = { x0: -70, y0: -12, x1: -30, y1: 12 }

describe('yard', () => {
  it('follows the five piece rules, 1 element, and carries its school as the named hit', () => {
    checkPiece({ name: 'yard', build: () => yard({ slug: 'maths', rect }), elements: 1, ground: { top: ISLAND_TOP }, hits: { 'yard/maths': 'maths' } })
  })

  it('fills the rect in the dark lawn colour with no stroke', () => {
    const [it] = yard({ slug: 'maths', rect })
    expect(it).toMatchObject({ id: 'yard/maths', hit: 'maths', primary: true })
    expect(it!.shapes[0]).toMatchObject({ kind: 'poly', fill: C.lawnDark, stroke: null })
    expect(it!.inert).toBeUndefined()
  })
})

describe('plotGround', () => {
  it('follows the five piece rules, 2 elements, and carries its plot as the named hit', () => {
    checkPiece({ name: 'plot ground', build: () => plotGround({ n: 1, rect }), elements: 2, ground: { top: ISLAND_TOP }, hits: { 'plot/1': 'plot:1' } })
  })

  it('draws soil with a dashed tomato string line, and four pegs', () => {
    const [it] = plotGround({ n: 3, rect })
    expect(it).toMatchObject({ id: 'plot/3', hit: 'plot:3', primary: true })
    expect(it!.shapes[0]).toMatchObject({ kind: 'poly', fill: C.doughTint, stroke: { color: C.tomato, width: 1, unit: 'px', dash: [5, 4] } })
    expect(it!.shapes[1]).toMatchObject({ kind: 'poly', fill: shade(C.dough, 0.42), stroke: null })
    // Four pegs of side 0.8 at the corners, joined: 4 rings of 4 points, each closed, and two steps back.
    expect(it!.shapes[1]!.kind === 'poly' && it!.shapes[1]!.pts.length).toBe(2 * (4 * 5 + 2))
  })
})
