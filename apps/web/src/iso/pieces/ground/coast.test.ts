// The coast: the five ground sheets round the peninsula (LLS-171 slice 1, spec section 6, rows 1, 3, 4, 6 and 9).
import { describe, expect, it } from 'vitest'
import { project } from '../../iso'
import { ISLAND_TOP } from './island'
import { C, shade } from '../../shapes'
import { checkPiece } from '../harness'
import { BEACH_BAND, CRUST_BAND, LAND_RING } from './land'
import { coast } from './coast'

const sheets = () => Object.fromEntries(coast().map((it) => [it.id, it]))

describe('coast', () => {
  it('follows the five piece rules, 9 elements over five sheets', () => {
    checkPiece({ name: 'coast', build: () => coast(), elements: 9, ground: { top: ISLAND_TOP } })
  })

  it('has the five sheets in paint order, with the shapes of the spec', () => {
    expect(coast().map((it) => [it.id, it.shapes.length])).toEqual([['coast/shallows', 3], ['coast/cliff', 2], ['coast/sand', 1], ['coast/beach', 1], ['crust', 2]])
    for (const it of coast()) expect(it.inert, it.id).toBe(true)
  })

  it('paints the shallows in a wide stroke round the land ring, the basin, and the foam', () => {
    const [ring, basin, foam] = sheets()['coast/shallows']!.shapes
    expect(ring).toMatchObject({ kind: 'poly', fill: C.shallows, stroke: { color: C.shallows, width: 12, unit: 'iso', join: 'round' } })
    expect(ring!.kind === 'poly' && ring!.pts).toHaveLength(2 * LAND_RING.length)
    expect(basin).toMatchObject({ kind: 'poly', fill: C.shallows, stroke: null })
    expect(foam).toMatchObject({ kind: 'poly', fill: null })
    expect(foam!.kind === 'poly' && foam!.stroke!.dash).toBeDefined()
  })

  it('paints the cliff in the dough side colour with an ink water line', () => {
    const cliff = sheets()['coast/cliff']!
    expect(cliff.shapes[0]).toMatchObject({ kind: 'poly', fill: shade(C.dough, 0.2) })
    expect(cliff.shapes[1]!.kind).toBe('line')
    expect(cliff.box).toMatchObject({ z: 0, h: ISLAND_TOP })
  })

  it('paints sand, the beach and the crust band from the land data', () => {
    const s = sheets()
    expect(s['coast/sand']!.shapes[0]).toMatchObject({ fill: C.sand })
    expect(s['coast/beach']!.shapes[0]).toMatchObject({ fill: C.sand, stroke: null })
    expect(s['coast/beach']!.shapes[0]!.kind === 'poly' && s['coast/beach']!.shapes[0]!.pts).toHaveLength(2 * BEACH_BAND.length)
    expect(s['crust']!.shapes[0]).toMatchObject({ fill: C.dough })
    expect(s['crust']!.shapes[0]!.kind === 'poly' && s['crust']!.shapes[0]!.pts).toHaveLength(2 * CRUST_BAND.length)
    expect(s['crust']!.shapes[1]).toMatchObject({ kind: 'poly', fill: shade(C.dough, 0.16), stroke: null })
  })

  it('draws the cliff on the near coasts only', () => {
    // The far coast (the crust, west and north west) faces away from the viewer, so its foot is not drawn; the tip, facing the viewer, is.
    const cliff = sheets()['coast/cliff']!.shapes[0]!
    if (cliff.kind !== 'poly') throw new Error('the cliff is a polygon')
    const feet = (x: number, y: number) => {
      const p = project(x, y, 0)
      return cliff.pts.some((v, k) => k % 2 === 0 && v === Math.round(p.x * 1000) / 1000 && cliff.pts[k + 1] === Math.round(p.y * 1000) / 1000)
    }
    expect(feet(160, 160)).toBe(true)
    expect(feet(-148.12, -31.12)).toBe(false)
  })
})
