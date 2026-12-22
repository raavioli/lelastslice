import { describe, expect, it } from 'vitest'
import { besideRect, clampRect, defaultRect, MIN_SIZE, moveRect, readingRect, resizeRect } from './geometry'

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

describe('defaultRect with a wanted size', () => {
  const LAPTOP = { w: 1280, h: 660 }
  const WANT = { w: 560, h: 600 }
  it('opens as tall as asked where the bounds allow', () => {
    expect(defaultRect(0, LAPTOP, WANT).h).toBe(600)
    expect(defaultRect(0, LAPTOP).h).toBeLessThan(600) // negative control: no ask, the usual height
  })
  it('stays inside the bounds however small they are, and for every stagger step', () => {
    for (const bounds of [LAPTOP, { w: 1000, h: 500 }, { w: 390, h: 400 }, { w: 300, h: 200 }]) {
      for (let i = 0; i < 20; i++) {
        const r = defaultRect(i, bounds, WANT)
        expect(clampRect(r, bounds)).toEqual(r)
        expect(r.h).toBeLessThanOrEqual(bounds.h)
        expect(r.w).toBeLessThanOrEqual(bounds.w)
      }
    }
  })
})

describe('readingRect: where the Episode window opens the first time', () => {
  const LAPTOP = { w: 1280, h: 660 }
  it('on a laptop: at the left, the full height less a margin, most of the width', () => {
    const r = readingRect(LAPTOP)
    expect(r.x).toBe(16)
    expect(r.y).toBe(16)
    expect(r.h).toBe(LAPTOP.h - 32)
    expect(r.w).toBe(Math.round(LAPTOP.w * 0.62))
    expect(r.w).toBeGreaterThan(LAPTOP.w / 2)
  })
  it('is held to 1200 px on a wide screen, and takes the whole width less a margin on a narrow one', () => {
    expect(readingRect({ w: 2400, h: 1200 }).w).toBe(1200)
    expect(readingRect({ w: 700, h: 600 })).toEqual({ x: 16, y: 16, w: 668, h: 568 })
  })
  it('is never narrower than 720 px where there is room, and grows smoothly with the space: no cliff (negative control: 899 against 900)', () => {
    expect(readingRect({ w: 899, h: 600 }).w).toBe(720)
    expect(readingRect({ w: 900, h: 600 }).w).toBe(720)
    expect(readingRect({ w: 1024, h: 600 }).w).toBe(720)
    expect(readingRect({ w: 1440, h: 600 }).w).toBe(Math.round(1440 * 0.62))
    let last = readingRect({ w: 300, h: 600 }).w
    for (let w = 301; w <= 2400; w++) {
      const now = readingRect({ w, h: 600 }).w
      expect(now, `at ${w}`).toBeGreaterThanOrEqual(last)
      expect(now - last, `at ${w}`).toBeLessThanOrEqual(2)
      last = now
    }
  })
  it('always fits inside the bounds', () => {
    for (const b of [LAPTOP, { w: 300, h: 170 }, { w: 200, h: 100 }, { w: 899, h: 500 }, { w: 900, h: 500 }]) expect(clampRect(readingRect(b), b)).toEqual(readingRect(b))
  })
})

describe('besideRect: a window opened while the Episode window is open', () => {
  const LAPTOP = { w: 1280, h: 660 }
  it('sits to the right of it, inside the bounds, staggered down for each window already beside it', () => {
    const ep = readingRect(LAPTOP)
    const a = besideRect(ep, 0, LAPTOP)!
    expect(a.x).toBeGreaterThanOrEqual(ep.x + ep.w)
    expect(a.x + a.w).toBeLessThanOrEqual(LAPTOP.w)
    expect(a.w).toBeGreaterThanOrEqual(MIN_SIZE.w)
    expect(besideRect(ep, 1, LAPTOP)!.y).toBeGreaterThan(a.y)
    expect(clampRect(a, LAPTOP)).toEqual(a)
  })
  it('is no wider than a window opened anywhere else', () => {
    expect(besideRect({ x: 0, y: 0, w: 100, h: 100 }, 0, { w: 2000, h: 900 })!.w).toBe(defaultRect(0, { w: 2000, h: 900 }).w)
  })
  it('gives nothing when the room left is narrower than the smallest window (negative control: a narrow screen)', () => {
    expect(besideRect(readingRect({ w: 800, h: 600 }), 0, { w: 800, h: 600 })).toBeNull()
    expect(besideRect({ x: 16, y: 16, w: 1000, h: 500 }, 0, LAPTOP)).toBeNull()
  })
})
