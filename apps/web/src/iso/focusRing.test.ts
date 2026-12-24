import { describe, expect, it } from 'vitest'
import iso from './iso.css?raw'
import { EDGE, ringBox, type Rect } from './focusRing'

const stage: Rect = { left: 0, top: 0, width: 1280, height: 800 }
const inside = (r: Rect) => {
  expect(r.left).toBeGreaterThanOrEqual(EDGE)
  expect(r.top).toBeGreaterThanOrEqual(EDGE)
  expect(r.left + r.width).toBeLessThanOrEqual(stage.width - EDGE)
  expect(r.top + r.height).toBeLessThanOrEqual(stage.height - EDGE)
}

describe('the focus ring box', () => {
  it('grows a tiny button to 28 by 28 about its centre', () => {
    const r = ringBox({ left: 600, top: 400, width: 2.1, height: 1.1 }, stage) // rule: focus-ring-min-size
    expect(r.width).toBe(28)
    expect(r.height).toBe(28)
    expect(r.left + r.width / 2).toBeCloseTo(601.05)
    expect(r.top + r.height / 2).toBeCloseTo(400.55)
  })

  it('puts 2 pixels of gap round a button that is already large', () => {
    const r = ringBox({ left: 100, top: 100, width: 200, height: 100 }, stage)
    expect(r).toEqual({ left: 98, top: 98, width: 204, height: 104 })
  })

  it('cuts a button over the right edge to the stage and keeps the ring EDGE pixels inside', () => {
    const r = ringBox({ left: 1200, top: 300, width: 200, height: 100 }, stage)
    inside(r)
    expect(r.left + r.width).toBe(stage.width - EDGE)
  })

  it('pins a button wholly outside to the nearest edge, 28 by 28', () => {
    const sides: [string, Rect][] = [
      ['left', { left: -300, top: 400, width: 50, height: 50 }],
      ['right', { left: 1500, top: 400, width: 50, height: 50 }],
      ['top', { left: 600, top: -300, width: 50, height: 50 }],
      ['bottom', { left: 600, top: 1200, width: 50, height: 50 }],
    ]
    for (const [side, b] of sides) {
      const r = ringBox(b, stage)
      expect(r.width, side).toBe(28)
      expect(r.height, side).toBe(28)
      inside(r)
    }
    expect(ringBox(sides[0]![1], stage).left).toBe(EDGE)
    expect(ringBox(sides[1]![1], stage).left + 28).toBe(stage.width - EDGE)
    expect(ringBox(sides[2]![1], stage).top).toBe(EDGE)
    expect(ringBox(sides[3]![1], stage).top + 28).toBe(stage.height - EDGE)
  })

  it('stays inside the stage whatever the button', () => {
    for (const b of [{ left: -50, top: -50, width: 80, height: 80 }, { left: 1270, top: 790, width: 40, height: 40 }, { left: 0, top: 0, width: 1280, height: 800 }]) inside(ringBox(b, stage))
  })
})

describe('the focus ring paint', () => {
  // The outermost band is an ink line, since paper and basil both fall under 3 to 1 on the light lawn; the halo it ends is EDGE wide,
  // so a ring held EDGE inside the stage is never cut by the stage edge.
  it('ends in an ink line exactly EDGE pixels out', () => {
    const rule = /\.iso \.focus-mark \{([^}]*)\}/.exec(iso)?.[1] ?? ''
    const shadow = /box-shadow:([^;]*);/.exec(rule)?.[1] ?? ''
    const outer = shadow.split(',').map((s) => s.trim()).filter((s) => !s.startsWith('inset'))
    const spread = (s: string) => Number(/^0 0 0 (\d+)px /.exec(s)?.[1])
    const last = outer.reduce((a, b) => (spread(b) > spread(a) ? b : a), outer[0] ?? '')
    expect(last).toBe(`0 0 0 ${EDGE}px var(--ink)`)
  })
})
