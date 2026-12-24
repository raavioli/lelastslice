// The footpath: one ground sheet of four rects on the lawn, and where a person may walk (LLS-171 slice 2, spec section 6, "Footpath").
import { describe, expect, it } from 'vitest'
import { C } from '../../shapes'
import { checkPiece } from '../harness'
import { ISLAND_TOP } from './island'
import { onLawn } from './land'
import { APRON, PATH_KEEP_CLEAR, PATHS, paths, walkable } from './paths'

describe('paths', () => {
  it('follows the five piece rules, 1 element', () => {
    checkPiece({ name: 'paths', build: () => paths(), elements: 1, ground: { top: ISLAND_TOP } })
  })

  it('is one inert sheet of one dough tint shape, from the south walk to the kitchen bay', () => {
    const items = paths()
    expect(items.map((it) => it.id)).toEqual(['paths'])
    expect(items[0]!.shapes).toHaveLength(1)
    expect(items[0]!.shapes[0]).toMatchObject({ kind: 'poly', fill: C.doughTint, stroke: null })
    expect(items[0]!.inert).toBe(true)
    expect(items[0]!.box).toMatchObject({ x: -40, y: 2.92, w: 101.3, z: ISLAND_TOP - 0.01, h: 0.01 })
  })

  it('P1 lies on the lawn: every point of every rect, every 0.4', () => {
    expect(PATHS).toHaveLength(4)
    const off: string[] = []
    for (const r of PATHS) {
      for (let x = r.x0; x <= r.x1 + 1e-9; x += 0.4) for (let y = r.y0; y <= r.y1 + 1e-9; y += 0.4) if (!onLawn(x, y)) off.push(`${r.id} ${x.toFixed(1)},${y.toFixed(1)}`)
    }
    expect(off.slice(0, 5)).toEqual([])
  })

  it('P2 tells walk ground from lawn', () => {
    for (const [x, y] of [[0, 17], [30, 110], [5, 8]] as const) expect(walkable(x, y), `${x},${y}`).toBe(true)
    for (const [x, y] of [[0, 30], [40, 110]] as const) expect(walkable(x, y), `${x},${y}`).toBe(false)
    expect(APRON).toHaveLength(2)
  })

  it('keeps trees off the four rects and off the strip of the lamps and seats beside the walk', () => {
    expect(PATH_KEEP_CLEAR).toHaveLength(5)
    expect(PATH_KEEP_CLEAR.slice(0, 4)).toEqual(PATHS.map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1 })))
    expect(PATH_KEEP_CLEAR[4]).toEqual({ x0: -40, y0: 15, x1: 61.3, y1: 19 })
  })
})
