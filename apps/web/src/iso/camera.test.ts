import { describe, expect, it } from 'vitest'
import { clampCam } from './camera'
import { screenBounds } from './iso'

const ground = { x: -100, y: -80, z: 0, w: 200, d: 160, h: 0 }
const rb = screenBounds(ground)

describe('clampCam', () => {
  it('leaves a camera whose centre is over the ground alone', () => {
    const c = { cx: rb.x + rb.w / 2, cy: rb.y + rb.h / 2, s: 3 }
    expect(clampCam(c, ground)).toEqual(c)
  })

  it('pulls a centre past any edge back to that edge, keeping the zoom', () => {
    expect(clampCam({ cx: rb.x - 500, cy: 0, s: 2 }, ground)).toEqual({ cx: rb.x, cy: 0, s: 2 })
    expect(clampCam({ cx: rb.x + rb.w + 500, cy: 0, s: 2 }, ground)).toEqual({ cx: rb.x + rb.w, cy: 0, s: 2 })
    expect(clampCam({ cx: 0, cy: rb.y - 500, s: 2 }, ground)).toEqual({ cx: 0, cy: rb.y, s: 2 })
    expect(clampCam({ cx: 0, cy: rb.y + rb.h + 500, s: 2 }, ground)).toEqual({ cx: 0, cy: rb.y + rb.h, s: 2 })
  })
})
