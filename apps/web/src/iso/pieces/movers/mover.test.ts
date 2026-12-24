// What makes a piece a mover: it is scenery, its box holds its whole run, it
// heads along one axis, and under reduced motion it stands in its still frame.
import { describe, expect, it } from 'vitest'
import type { Shape } from '../../drawlist'
import { ZS, type Box3 } from '../../iso'
import { C, flatRect } from '../../shapes'
import { runStyle } from '../../svg/SvgScene'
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

describe('a run on the z axis and down an axis', () => {
  it('runs up z: the box grows upward and the offset is straight up the screen', () => {
    const up: Run = { axis: 'z', by: 3, seconds: 5 }
    expect(runBox(still, up)).toEqual({ ...still, h: still.h + 3 })
    const o = runOffset(up)
    expect(o.x).toBeCloseTo(0, 9)
    expect(o.y).toBeCloseTo(-3 * ZS, 9)
  })

  it('runs down an axis: the box reaches the low side and the offset is the mirror', () => {
    const backX: Run = { axis: 'x', by: -12, seconds: 8 }
    const backY: Run = { axis: 'y', by: -12, seconds: 8 }
    expect(runBox(still, backX)).toEqual({ ...still, x: still.x - 12, w: still.w + 12 })
    expect(runBox(still, backY)).toEqual({ ...still, y: still.y - 12, d: still.d + 12 })
    expect(runOffset(backX)).toEqual({ x: -12, y: -6 })
    expect(runOffset(backY)).toEqual({ x: 12, y: -6 })
  })
})

describe('a phase', () => {
  const delay = (run: Run) => (runStyle(mover('m', still, shapes, run, { reducedMotion: false })) as Record<string, string>)['--run-d']

  it('starts a phase into its cycle: a mover of 10 seconds and phase 0.5 carries --run-d -5s, one with no phase 0s', () => {
    expect(delay({ axis: 'x', by: 5, seconds: 10, phase: 0.5 })).toBe('-5s')
    expect(delay({ axis: 'x', by: 5, seconds: 10 })).toBe('0s')
  })
})
