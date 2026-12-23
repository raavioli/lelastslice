import { describe, expect, it } from 'vitest'
import { campusCatalogue } from './campusFixture'
import { bandOf, clampCam, frameBox, frameCam, LOD_FAR } from './camera'
import { project, screenBounds, type Box3 } from './iso'
import { buildCampusLayout } from './layout'
import { ISLAND_TOP, tileBounds } from './pieces/ground/island'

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

// The campus frame (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Zoom bands and labels"): the screen rectangle around the
// projected bounds of every island shown, empty plots included.
describe('the campus frame', () => {
  const lay = buildCampusLayout(campusCatalogue)
  const boxes = lay.islands.map((i): Box3 => {
    const b = tileBounds(i.tiles)
    return { x: b.x0, y: b.y0, z: 0, w: b.x1 - b.x0, d: b.y1 - b.y0, h: ISLAND_TOP }
  })
  const frame = screenBounds(lay.frame)

  it('holds the projected bounds of every island shown, each empty plot of the future slots included', () => {
    expect(lay.plots).toHaveLength(8)
    for (const [k, b] of boxes.entries()) {
      const r = screenBounds(b)
      const id = lay.islands[k]!.id
      expect(r.x, id).toBeGreaterThanOrEqual(frame.x - 1e-6)
      expect(r.y, id).toBeGreaterThanOrEqual(frame.y - 1e-6)
      expect(r.x + r.w, id).toBeLessThanOrEqual(frame.x + frame.w + 1e-6)
      expect(r.y + r.h, id).toBeLessThanOrEqual(frame.y + frame.h + 1e-6)
    }
  })

  it('is the screen rectangle around them, not one world box: a diamond of slots is a rectangle on screen', () => {
    const rects = boxes.map(screenBounds)
    const x0 = Math.min(...rects.map((r) => r.x))
    const x1 = Math.max(...rects.map((r) => r.x + r.w))
    expect(frame.x).toBeCloseTo(x0, 6)
    expect(frame.x + frame.w).toBeCloseTo(x1, 6)
    // One world box around the same islands wastes about half the view.
    const wx0 = Math.min(...boxes.map((b) => b.x))
    const wy0 = Math.min(...boxes.map((b) => b.y))
    const world = screenBounds({ x: wx0, y: wy0, z: 0, w: Math.max(...boxes.map((b) => b.x + b.w)) - wx0, d: Math.max(...boxes.map((b) => b.y + b.d)) - wy0, h: ISLAND_TOP })
    expect(frame.w).toBeLessThan(world.w * 0.6)
    expect(frameBox(boxes)).toEqual(frameBox([...boxes].reverse()))
  })

  it('leaves the run of the trunks past the last slot outside the frame', () => {
    const end = project(lay.network.half, 0, 0)
    expect(end.x).toBeGreaterThan(frame.x + frame.w)
  })

  it('clampCam keeps the view centre inside it however far the camera is pushed', () => {
    for (const [cx, cy] of [[-9999, 0], [9999, 0], [0, -9999], [0, 9999], [9999, 9999]] as const) {
      const c = clampCam({ cx, cy, s: 6 }, lay.frame)
      expect(c.cx).toBeGreaterThanOrEqual(frame.x)
      expect(c.cx).toBeLessThanOrEqual(frame.x + frame.w)
      expect(c.cy).toBeGreaterThanOrEqual(frame.y)
      expect(c.cy).toBeLessThanOrEqual(frame.y + frame.h)
    }
  })

  // The built campus (layout.built): the hub, the sports island, the islet and the school islands, with no empty plot. The
  // first frame and "Whole campus" fit it; the pan clamp and the zoom floor keep the full frame, so a plot stays reachable.
  it('fits a phone, 390 by 700, to the built campus at a larger scale than to the full frame, and holds every island of it', () => {
    // The live campus today: one school drawn, so the empty plots stretch the full frame past what is built (measured 1.5 against 1.35 pixels for each iso unit).
    const one = buildCampusLayout({ schools: [campusCatalogue.schools[1]!] })
    expect(frameCam(one.built, 390, 700, 1).s).toBeGreaterThan(frameCam(one.frame, 390, 700, 1).s * 1.05)
    const built = screenBounds(lay.built)
    for (const [k, b] of boxes.entries()) {
      if (lay.islands[k]!.kind === 'plot') continue
      const r = screenBounds(b)
      expect(r.x, lay.islands[k]!.id).toBeGreaterThanOrEqual(built.x - 1e-6)
      expect(r.x + r.w, lay.islands[k]!.id).toBeLessThanOrEqual(built.x + built.w + 1e-6)
      expect(r.y, lay.islands[k]!.id).toBeGreaterThanOrEqual(built.y - 1e-6)
      expect(r.y + r.h, lay.islands[k]!.id).toBeLessThanOrEqual(built.y + built.h + 1e-6)
    }
  })

  it('fits the first frame at 1280 by 800 in the far band', () => {
    const first = frameCam(lay.built, 1280, 753, 1) // the first frame is the built campus (world.ts)
    expect(first.s).toBeLessThan(LOD_FAR)
    expect(bandOf(first.s)).toBe('far')
  })
})

describe('the zoom band', () => {
  it('is far below 5 pixels for each iso unit and near from 5 up', () => {
    expect(LOD_FAR).toBe(5)
    expect(bandOf(4.999)).toBe('far')
    expect(bandOf(5)).toBe('near')
    expect(bandOf(8.2)).toBe('near')
  })
})
