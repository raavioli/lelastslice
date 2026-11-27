import { screenBounds, ZS, type Box3 } from './iso'

// Camera: the iso screen point at the viewport centre, and pixels per iso unit.
export type Cam = { cx: number; cy: number; s: number }

export const MIN_S = 1
export const MAX_S = 400

// The camera that frames a world box in a viewport of vw by vh pixels.
export function frameCam(b: Box3, vw: number, vh: number, fill = 0.86): Cam {
  return frameIn(b, vw, vh, { x0: 0, y0: 0, x1: vw, y1: vh }, fill)
}

// The camera that frames a world box in part of the viewport (pixels, origin
// top left), such as the part an overlay leaves free.
export function frameIn(b: Box3, vw: number, vh: number, view: { x0: number; y0: number; x1: number; y1: number }, fill = 0.86): Cam {
  const rb = screenBounds(b)
  const s = Math.max(MIN_S, Math.min(MAX_S, Math.min(((view.x1 - view.x0) * fill) / rb.w, ((view.y1 - view.y0) * fill) / rb.h)))
  // The box's centre lands on the view's centre.
  return { cx: rb.x + rb.w / 2 - ((view.x0 + view.x1) / 2 - vw / 2) / s, cy: rb.y + rb.h / 2 - ((view.y0 + view.y1) / 2 - vh / 2) / s, s }
}

// The zoom band (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Zoom bands and labels"): far below
// LOD_FAR pixels for each iso unit, near from there up. The far band leaves
// near detail out of the draw list and out of the labels.
export const LOD_FAR = 5
export type Band = 'far' | 'near'
export function bandOf(s: number): Band {
  let band: Band = 'near'
  if (s < LOD_FAR) band = 'far' // rule: band-far-below-lod
  return band
}

// The campus frame: a box whose screen bounds are the screen rectangle around
// the screen bounds of every box given, and no more. It is a line along x at
// the foot of that rectangle, as tall as the rectangle needs: one world box
// around a diamond of islands would project to about twice the screen. Where
// the rectangle is flatter than two to one the frame is that much taller,
// about the same middle.
export function frameBox(boxes: Box3[]): Box3 {
  const rects = boxes.map(screenBounds)
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const r of rects) {
    x0 = Math.min(x0, r.x)
    y0 = Math.min(y0, r.y)
    x1 = Math.max(x1, r.x + r.w) // rule: frame-holds-every-box
    y1 = Math.max(y1, r.y + r.h)
  }
  const w = x1 - x0
  const tall = Math.max(0, y1 - y0 - w / 2)
  // The line runs from (x, y) to (x + w, y): its screen bounds are w wide and w / 2 high, and h lifts the top.
  const foot = y1 - y0 - w / 2 < 0 ? (y0 + y1) / 2 + w / 4 : y1
  const sum = 2 * foot - w // x + y at the start of the line
  return { x: (sum + x0) / 2, y: (sum - x0) / 2, z: 0, w, d: 0, h: tall / ZS }
}

// The camera with its centre kept over the campus frame's screen bounds, so a
// pan can never wander off over empty sea. The sea backdrop covers the rest.
export function clampCam(c: Cam, ground: Box3): Cam {
  const rb = screenBounds(ground)
  const cx = Math.max(rb.x, Math.min(rb.x + rb.w, c.cx))
  const cy = Math.max(rb.y, Math.min(rb.y + rb.h, c.cy))
  return cx === c.cx && cy === c.cy ? c : { cx, cy, s: c.s }
}

// Smooth zoom and pan (van Wijk and Nuij, "Smooth and efficient zooming and
// panning", 2003): the optimal path through (centre, visible width) space.
// Returns the camera at t in [0, 1] and the path length, which sets the duration.
export function flight(a: Cam, b: Cam, vw: number): { at: (t: number) => Cam; length: number } {
  const rho = Math.SQRT2
  const w0 = vw / a.s
  const w1 = vw / b.s
  const dx = b.cx - a.cx
  const dy = b.cy - a.cy
  const d2 = dx * dx + dy * dy
  const d1 = Math.sqrt(d2)
  if (d1 < 1e-9 * Math.max(w0, w1)) {
    const S = Math.log(w1 / w0) / rho
    return {
      length: Math.abs(S),
      at: (t) => ({ cx: a.cx + t * dx, cy: a.cy + t * dy, s: vw / (w0 * Math.exp(rho * t * S)) }),
    }
  }
  const rho2 = rho * rho
  const b0 = (w1 * w1 - w0 * w0 + rho2 * rho2 * d2) / (2 * w0 * rho2 * d1)
  const b1 = (w1 * w1 - w0 * w0 - rho2 * rho2 * d2) / (2 * w1 * rho2 * d1)
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0)
  const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1)
  const S = (r1 - r0) / rho
  return {
    length: S,
    at: (t) => {
      const s = t * S
      const c0 = Math.cosh(r0)
      const u = (w0 / (rho2 * d1)) * (c0 * Math.tanh(rho * s + r0) - Math.sinh(r0))
      const w = (w0 * c0) / Math.cosh(rho * s + r0)
      return { cx: a.cx + u * dx, cy: a.cy + u * dy, s: vw / w }
    },
  }
}

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
