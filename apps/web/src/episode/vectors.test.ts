// The vector plot's numbers (docs/specs/figures.md, "Web"): computed as the
// episodes teach, shown without trailing zeros, and never NaN.
import type { VectorPlot } from '@lelastslice/course-format/types'
import { describe, expect, it } from 'vitest'
import { angleDegrees, angleOf, arcPath, cosine, dot, formatNumber, layout, length, place, readoutLines, steps } from './vectors'

const plot: VectorPlot = {
  kind: 'vectorPlot',
  alt: 'A plot.',
  axes: { x: { label: 'x', min: -1, max: 5 }, y: { label: 'y', min: -1, max: 4 }, grid: 1 },
  vectors: [
    { id: 'a', label: 'a', x: 4, y: 1, colour: 'tomato', draggable: false },
    { id: 'b', label: 'b', x: 2, y: 3, colour: 'basil', draggable: true },
  ],
  readouts: [
    { kind: 'length', of: 'b' },
    { kind: 'angle', between: ['a', 'b'] },
    { kind: 'cosine', between: ['a', 'b'] },
    { kind: 'dot', between: ['a', 'b'] },
  ],
  snap: true,
}

describe('the readouts compute as the episodes teach', () => {
  it('dot product is the sum of the products of matching entries', () => {
    expect(dot({ x: 4, y: 1 }, { x: 2, y: 3 })).toBe(11)
  })

  it('length is the square root of a vector dotted with itself', () => {
    expect(length({ x: 3, y: 4 })).toBe(5)
    expect(length({ x: 0, y: 0 })).toBe(0)
  })

  it('cosine is the dot product over the product of the lengths', () => {
    expect(cosine({ x: 4, y: 1 }, { x: 2, y: 3 })).toBeCloseTo(11 / (Math.sqrt(17) * Math.sqrt(13)), 15)
    expect(cosine({ x: 1, y: 0 }, { x: 0, y: 3 })).toBe(0)
    expect(cosine({ x: 1, y: 0 }, { x: -2, y: 0 })).toBe(-1)
  })

  it('the angle is the arc cosine, in degrees from 0 to 180', () => {
    expect(angleDegrees({ x: 1, y: 0 }, { x: 0, y: 3 })).toBe(90)
    expect(angleDegrees({ x: 1, y: 0 }, { x: -2, y: 0 })).toBe(180)
    expect(angleDegrees({ x: 4, y: 1 }, { x: 2, y: 3 })).toBeCloseTo(42.27, 2)
  })

  it('a cosine a rounding past 1 or -1 still gives an angle, not NaN', () => {
    expect(angleOf(1 + 2e-16)).toBe(0)
    expect(angleOf(-1 - 2e-16)).toBe(180)
  })

  it('a zero vector has no cosine and no angle', () => {
    expect(cosine({ x: 0, y: 0 }, { x: 2, y: 3 })).toBeNull()
    expect(angleDegrees({ x: 2, y: 3 }, { x: 0, y: 0 })).toBeNull()
  })
})

describe('numbers are shown plainly', () => {
  it.each([
    [3.1, 2, '3.1'],
    [11, 2, '11'],
    [0.73994, 3, '0.74'],
    [3.6055512, 2, '3.61'],
    [-0.0001, 2, '0'],
    [42.2737, 1, '42.3'],
    [0.30000000000000004, 1, '0.3'],
  ])('%s to %s decimals is %s', (n, d, s) => {
    expect(formatNumber(n, d)).toBe(s)
  })
})

describe('moving a tip', () => {
  it('steps by a tenth of the grid, five at a time with Shift, or by 1 with snap', () => {
    expect(steps(plot)).toEqual({ small: 1, big: 5 })
    expect(steps({ ...plot, snap: false })).toEqual({ small: 0.1, big: 0.5 })
    expect(steps({ ...plot, snap: undefined, axes: { ...plot.axes, grid: 0.5 } })).toEqual({ small: 0.05, big: 0.25 })
  })

  it('keeps a tip on the small step and inside the ranges', () => {
    expect(place(plot, { x: 2.4, y: 2.6 })).toEqual({ x: 2, y: 3 })
    expect(place(plot, { x: 7.4, y: -3 })).toEqual({ x: 5, y: -1 })
    const free = { ...plot, snap: false }
    expect(place(free, { x: 2.46, y: 1.04 })).toEqual({ x: 2.5, y: 1 })
    expect(place(free, { x: 0.1 + 0.2, y: 0 })).toEqual({ x: 0.3, y: 0 })
  })

  it('stays on the step when a range end is not on it', () => {
    const odd = { ...plot, snap: false, axes: { ...plot.axes, x: { label: 'x', min: -0.95, max: 4.55 } } }
    expect(place(odd, { x: 9, y: 0 })).toEqual({ x: 4.5, y: 0 })
    expect(place(odd, { x: -9, y: 0 })).toEqual({ x: -0.9, y: 0 })
  })
})

describe('the readout lines', () => {
  const at = { a: { x: 4, y: 1 }, b: { x: 2, y: 3 } }

  it('name each readout and give its value', () => {
    expect(readoutLines(plot, at)).toEqual([
      { label: 'Length of b', value: '3.61' },
      { label: 'Angle between a and b', value: '42.3 degrees' },
      { label: 'Cosine of the angle between a and b', value: '0.74' },
      { label: 'Dot product of a and b', value: '11' },
    ])
  })

  it('say no angle for a zero vector', () => {
    expect(readoutLines(plot, { ...at, b: { x: 0, y: 0 } })).toEqual([
      { label: 'Length of b', value: '0' },
      { label: 'Angle between a and b', value: 'no angle' },
      { label: 'Cosine of the angle between a and b', value: 'no angle' },
      { label: 'Dot product of a and b', value: '0' },
    ])
  })
})

describe('the drawing', () => {
  it('draws both axes at the same scale', () => {
    const l = layout(plot.axes)
    expect(l.px(1) - l.px(0)).toBeCloseTo(l.py(0) - l.py(1), 10)
    expect(l.width / l.height).toBeCloseTo((6 * l.k + l.pad.left + l.pad.right) / (5 * l.k + l.pad.top + l.pad.bottom), 10)
  })

  it('maps a point of the view back to the plot', () => {
    const l = layout(plot.axes)
    expect(l.fromView(l.px(2.5), l.py(-0.5))).toEqual({ x: 2.5, y: -0.5 })
  })

  it('turns an arc the short way, anticlockwise on screen from a to b when b is anticlockwise of a', () => {
    // a along x, b along y: on screen b is above, so the arc turns up (sweep 0).
    expect(arcPath({ x: 100, y: 100 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 10)).toBe('M 110 100 A 10 10 0 0 0 100 90')
    expect(arcPath({ x: 100, y: 100 }, { x: 0, y: 1 }, { x: 1, y: 0 }, 10)).toBe('M 100 90 A 10 10 0 0 1 110 100')
  })
})
