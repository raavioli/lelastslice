// What the HTML overlays take of the map, and the camera that frames a target
// in the rest of it. Shared by both renderers: the camera decides what lands
// where, whichever renderer paints it.
import { frameIn, type Cam } from './camera'
import { screenBounds } from './iso'
import type { Target } from './world'

// A rectangle in viewport pixels (the map's own box, origin top left).
export type ViewRect = { x0: number; y0: number; x1: number; y1: number }

// Below this map width the seasons remote folds to a small button.
export const NARROW = 640

// The seasons remote's footprint, bottom right: its box (iso.css .remote,
// rotated a little, or .remote-open when folded) plus the gap to the edge,
// with a few pixels to spare. The e2e suite checks the real boxes fit.
export const REMOTE = { w: 236, h: 350 }
export const REMOTE_FOLDED = { w: 84, h: 84 }

export function remoteFootprint(vw: number, vh: number): ViewRect {
  const r = vw < NARROW ? REMOTE_FOLDED : REMOTE
  return { x0: vw - r.w, y0: vh - r.h, x1: vw, y1: vh }
}

const GAP = 12 // between a framed target and the remote
const fillOf = (t: Target) => (t.level === 'campus' ? 1 : t.level === 'item' ? 0.7 : 0.9)

// The part of the map a target is framed in. Inside a course the remote is
// up, so the target goes beside it or above it, whichever shows it bigger.
export function targetView(t: Target, vw: number, vh: number): ViewRect {
  const whole = { x0: 0, y0: 0, x1: vw, y1: vh }
  if (!t.course) return whole
  const r = remoteFootprint(vw, vh)
  const b = screenBounds(t.frame)
  const scale = (v: ViewRect) => Math.min((v.x1 - v.x0) / b.w, (v.y1 - v.y0) / b.h)
  const left = { x0: 0, y0: 0, x1: r.x0 - GAP, y1: vh }
  const above = { x0: 0, y0: 0, x1: vw, y1: r.y0 - GAP }
  return scale(left) >= scale(above) ? left : above
}

// The camera for flying to a target.
export function targetCam(t: Target, vw: number, vh: number): Cam {
  return frameIn(t.frame, vw, vh, targetView(t, vw, vh), fillOf(t))
}
