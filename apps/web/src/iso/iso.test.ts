import { describe, expect, it } from 'vitest'
import { project, screenBounds, unproject, ZS } from './iso'

describe('iso projection', () => {
  it('maps the unit axes to a 2 by 1 diamond', () => {
    expect(project(1, 0)).toEqual({ x: 1, y: 0.5 })
    expect(project(0, 1)).toEqual({ x: -1, y: 0.5 })
    expect(project(0, 0, 1)).toEqual({ x: 0, y: -ZS })
  })

  it('is a true orthographic projection: rows orthogonal and equal length', () => {
    const row1 = [1, -1, 0]
    const row2 = [0.5, 0.5, -ZS]
    const dot = row1.reduce((s, v, i) => s + v * row2[i]!, 0)
    const len = (v: number[]) => Math.hypot(...v)
    expect(dot).toBeCloseTo(0, 12)
    expect(len(row1)).toBeCloseTo(len(row2), 12)
  })

  it('round trips world to screen and back on any horizontal plane', () => {
    const samples: [number, number, number][] = [
      [0, 0, 0],
      [3, -7, 0],
      [-12.5, 4.25, 0.9],
      [80, 80, 3.2],
      [-64, 31, -1.5],
    ]
    for (const [x, y, z] of samples) {
      const s = project(x, y, z)
      const w = unproject(s.x, s.y, z)
      expect(w.x).toBeCloseTo(x, 9)
      expect(w.y).toBeCloseTo(y, 9)
      expect(w.z).toBe(z)
    }
  })

  it('round trips screen to world and back', () => {
    for (const [sx, sy] of [
      [0, 0],
      [100, -40],
      [-3.3, 17.7],
    ] as const) {
      const w = unproject(sx, sy, 2)
      const s = project(w.x, w.y, w.z)
      expect(s.x).toBeCloseTo(sx, 9)
      expect(s.y).toBeCloseTo(sy, 9)
    }
  })

  it('bounds a box by the projection of its eight corners', () => {
    const b = { x: 2, y: -1, z: 0.5, w: 3, d: 2, h: 1 }
    const corners = [0, 1].flatMap((i) =>
      [0, 1].flatMap((j) => [0, 1].map((k) => project(b.x + i * b.w, b.y + j * b.d, b.z + k * b.h))),
    )
    const xs = corners.map((c) => c.x)
    const ys = corners.map((c) => c.y)
    const r = screenBounds(b)
    expect(r.x).toBeCloseTo(Math.min(...xs), 9)
    expect(r.y).toBeCloseTo(Math.min(...ys), 9)
    expect(r.x + r.w).toBeCloseTo(Math.max(...xs), 9)
    expect(r.y + r.h).toBeCloseTo(Math.max(...ys), 9)
  })
})
