// The camera that frames a target. Shared by both renderers: the camera
// decides what lands where, whichever renderer paints it. Floating windows
// (src/windows) sit over the map and the learner moves them, so framing uses
// the whole map.
import { frameIn, type Cam } from './camera'
import type { Target } from './world'

// A rectangle in viewport pixels (the map's own box, origin top left).
export type ViewRect = { x0: number; y0: number; x1: number; y1: number }

const fillOf = (t: Target) => (t.level === 'campus' ? 1 : t.level === 'item' ? 0.7 : 0.9)

// The part of the map a target is framed in: all of it.
export function targetView(_t: Target, vw: number, vh: number): ViewRect {
  return { x0: 0, y0: 0, x1: vw, y1: vh }
}

// The camera for flying to a target.
export function targetCam(t: Target, vw: number, vh: number): Cam {
  return frameIn(t.frame, vw, vh, targetView(t, vw, vh), fillOf(t))
}
