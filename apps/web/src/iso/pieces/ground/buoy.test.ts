// The buoy: the two at the harbour mouth (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Buoy" row).
import { describe, expect, it } from 'vitest'
import { checkPiece } from '../harness'
import { C } from '../../shapes'
import { buoy } from './buoy'

describe('buoy', () => {
  it('has 4 elements and follows the piece rules', () => {
    checkPiece({ name: 'buoy', build: () => [buoy({ id: 'buoy/a', x: 75, y: -57 })], elements: 4 })
  })

  it('floats: its box starts at the water', () => {
    const b = buoy({ id: 'buoy/a', x: 75, y: -57 })
    expect(b.box.z).toBe(0)
    expect(b.inert).toBe(true)
  })

  it('paints the float in the colour given, tomato by default', () => {
    const float = (colour?: string) => buoy({ id: 'buoy/a', x: 12, y: 143, ...(colour ? { colour } : {}) }).shapes[1]
    expect(float()).toMatchObject({ fill: C.tomato })
    expect(float(C.basil)).toMatchObject({ fill: C.basil })
    checkPiece({ name: 'basil buoy', build: () => [buoy({ id: 'buoy/mouth-basil', x: 24, y: 143, colour: C.basil })], elements: 4 })
  })
})
