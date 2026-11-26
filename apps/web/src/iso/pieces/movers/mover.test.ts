// What makes a piece a mover: it is scenery, its box holds its whole run, it
// heads along one axis, and under reduced motion it stands in its still frame.
import { describe, expect, it } from 'vitest'
import type { Shape } from '../../drawlist'
import type { Box3 } from '../../iso'
import { C, flatRect } from '../../shapes'
import { isMoving, mover, runBox, runOffset, type Run } from './mover'

const still: Box3 = { x: 10, y: 20, z: 0, w: 6, d: 2, h: 3 }
const shapes: Shape[] = [flatRect(10, 20, 16, 22, 0, C.leaf)]
const alongX: Run = { axis: 'x', by: 12, seconds: 8 }
const alongY: Run = { axis: 'y', by: 12, seconds: 8 }

describe('a mover', () => {
  it('is scenery: inert, with no hit and no name', () => {
    const m = mover('bus', still, shapes, alongX, { reducedMotion: false })
    expect(m.inert).toBe(true)
    expect(m.hit).toBeUndefined()
    expect(m.primary).toBeUndefined()
  })

  it('has a box that bounds its whole run', () => {
    expect(mover('bus', still, shapes, alongX, { reducedMotion: false }).box).toEqual({ ...still, w: 18 })
    expect(mover('bus', still, shapes, alongY, { reducedMotion: false }).box).toEqual({ ...still, d: 14 })
  })

  it('says how it moves', () => {
    const m = mover('bus', still, shapes, alongX, { reducedMotion: false })
    expect(m.run).toEqual(alongX)
    expect(isMoving(m)).toBe(true)
  })

  it('reduced motion renders a still frame: no run, and the same drawing in the same box', () => {
    const running = mover('bus', still, shapes, alongX, { reducedMotion: false })
    const stood = mover('bus', still, shapes, alongX, { reducedMotion: true })
    expect(stood.run).toBeUndefined()
    expect(isMoving(stood)).toBe(false)
    expect(stood.box).toEqual(running.box)
    expect(stood.shapes).toEqual(running.shapes)
  })
})

describe('a run', () => {
  it('grows the box along its own axis only', () => {
    expect(runBox(still, alongX)).toEqual({ ...still, w: still.w + 12 })
    expect(runBox(still, alongY)).toEqual({ ...still, d: still.d + 12 })
  })

  it('is a straight line on screen, down a world axis', () => {
    expect(runOffset(alongX)).toEqual({ x: 12, y: 6 })
    expect(runOffset(alongY)).toEqual({ x: -12, y: 6 })
  })
})
