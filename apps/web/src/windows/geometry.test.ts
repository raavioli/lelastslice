import { describe, expect, it } from 'vitest'
import { clampRect, defaultRect, MIN_SIZE, moveRect, resizeRect } from './geometry'

const B = { w: 1000, h: 600 }
const R = { x: 100, y: 100, w: 400, h: 300 }

describe('moveRect', () => {
  it('moves by the drag distance', () => {
    expect(moveRect(R, 30, -20, B)).toEqual({ x: 130, y: 80, w: 400, h: 300 })
  })
  it('keeps the window inside the viewport on every side (negative control: unclamped would leave)', () => {
    expect(moveRect(R, -5000, -5000, B)).toMatchObject({ x: 0, y: 0 })
    expect(moveRect(R, 5000, 5000, B)).toMatchObject({ x: 600, y: 300 })
  })
})

describe('resizeRect', () => {
  it('grows from the south east corner', () => {
    expect(resizeRect(R, 'se', 50, 40, B)).toEqual({ x: 100, y: 100, w: 450, h: 340 })
  })
  it('grows from the north west corner, moving the origin', () => {
    expect(resizeRect(R, 'nw', -50, -40, B)).toEqual({ x: 50, y: 60, w: 450, h: 340 })
  })
  it('an edge changes one dimension only', () => {
    expect(resizeRect(R, 'e', 50, 999, B)).toEqual({ x: 100, y: 100, w: 450, h: 300 })
    expect(resizeRect(R, 's', 999, 50, B)).toEqual({ x: 100, y: 100, w: 400, h: 350 })
  })
  it('never shrinks below the minimum size, and the far edge stays put', () => {
    const r = resizeRect(R, 'w', 5000, 0, B)
    expect(r.w).toBe(MIN_SIZE.w)
    expect(r.x + r.w).toBe(500)
    const s = resizeRect(R, 'n', 0, 5000, B)
    expect(s.h).toBe(MIN_SIZE.h)
    expect(s.y + s.h).toBe(400)
  })
  it('never grows past the viewport', () => {
    expect(resizeRect(R, 'se', 5000, 5000, B)).toMatchObject({ w: 900, h: 500 })
    expect(resizeRect(R, 'nw', -5000, -5000, B)).toEqual({ x: 0, y: 0, w: 500, h: 400 })
  })
})

describe('clampRect', () => {
  it('pulls a window back inside a smaller viewport and shrinks one that is too big', () => {
    expect(clampRect({ x: 900, y: 500, w: 400, h: 300 }, { w: 800, h: 450 })).toEqual({ x: 400, y: 150, w: 400, h: 300 })
    expect(clampRect({ x: 0, y: 0, w: 2000, h: 2000 }, { w: 800, h: 450 })).toEqual({ x: 0, y: 0, w: 800, h: 450 })
  })
  it('leaves a window already inside alone', () => {
    expect(clampRect(R, B)).toEqual(R)
  })
  it('on a viewport smaller than the minimum, fits the viewport', () => {
    expect(clampRect(R, { w: 200, h: 100 })).toEqual({ x: 0, y: 0, w: 200, h: 100 })
  })
})

describe('defaultRect', () => {
  it('opens at the right of the viewport, each new window staggered down and left, always inside it', () => {
    const a = defaultRect(0, B)
    const b = defaultRect(1, B)
    expect(b.x).toBeLessThan(a.x)
    expect(a.x + a.w).toBeGreaterThan(B.w / 2) // the right side: the campus stays in view
    expect(b.y).toBeGreaterThan(a.y)
    for (let i = 0; i < 30; i++) expect(clampRect(defaultRect(i, B), B)).toEqual(defaultRect(i, B))
  })
})
