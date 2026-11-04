// Precomputed hand drawn wobble. Every polygon and polyline is subdivided and
// nudged once, when the draw list is built, so painting costs nothing extra
// per frame. The nudge depends only on the iso coordinates of the points, never
// on which shape owns them, so a shared edge (two faces of one block) wobbles
// identically in both and the faces still meet.
import type { Shape } from './drawlist'

const q = (v: number) => Math.round(v * 1000)

// A deterministic hash of up to three integers, in [0, 1).
export function hash3(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const signed = (a: number, b: number, c: number) => hash3(a, b, c) * 2 - 1

function vertex(x: number, y: number, amp: number): [number, number] {
  const ix = q(x)
  const iy = q(y)
  return [x + signed(ix, iy, 1) * amp * 0.45, y + signed(ix, iy, 2) * amp * 0.45]
}

// Points strictly between a and b (exclusive), in the direction a to b.
function edge(ax: number, ay: number, bx: number, by: number, amp: number): number[] {
  // Canonical order so both owners of an edge compute the same points.
  const flip = q(ax) > q(bx) || (q(ax) === q(bx) && q(ay) > q(by))
  const [x0, y0, x1, y1] = flip ? [bx, by, ax, ay] : [ax, ay, bx, by]
  const len = Math.hypot(x1 - x0, y1 - y0)
  const n = Math.max(1, Math.min(32, Math.round(len / (amp * 14))))
  if (n === 1) return []
  const key = hash3(q(x0) ^ q(y1), q(y0) ^ q(x1), 7) * 1e9
  const [s0x, s0y] = vertex(x0, y0, amp)
  const [s1x, s1y] = vertex(x1, y1, amp)
  const nx = -(y1 - y0) / len
  const ny = (x1 - x0) / len
  const out: number[] = []
  for (let k = 1; k < n; k++) {
    const t = k / n
    const o = signed(key, k, 3) * amp * 0.8
    out.push(s0x + (s1x - s0x) * t + nx * o, s0y + (s1y - s0y) * t + ny * o)
  }
  if (!flip) return out
  const rev: number[] = []
  for (let i = out.length - 2; i >= 0; i -= 2) rev.push(out[i]!, out[i + 1]!)
  return rev
}

export function jitterPts(pts: number[], amp: number, closed: boolean): number[] {
  if (amp <= 0) return pts
  const n = pts.length / 2
  const out: number[] = []
  const last = closed ? n : n - 1
  for (let i = 0; i < n; i++) {
    const ax = pts[2 * i]!
    const ay = pts[2 * i + 1]!
    out.push(...vertex(ax, ay, amp))
    if (i < last) {
      const j = (i + 1) % n
      out.push(...edge(ax, ay, pts[2 * j]!, pts[2 * j + 1]!, amp))
    }
  }
  return out
}

export function jitterShapes(shapes: Shape[], amp: number): Shape[] {
  if (amp <= 0) return shapes
  return shapes.map((s) => {
    if (s.kind === 'poly') return { ...s, pts: jitterPts(s.pts, amp, true) }
    if (s.kind === 'line') return { ...s, pts: jitterPts(s.pts, amp, false) }
    return s
  })
}
