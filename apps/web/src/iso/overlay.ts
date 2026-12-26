// The camera that frames a target. The camera
// decides what lands where. Floating windows
// (src/windows) sit over the map and the learner moves them, so framing uses
// the whole map.
import { frameIn, type Cam } from './camera'
import type { Target } from './world'

// A rectangle in viewport pixels (the map's own box, origin top left).
export type ViewRect = { x0: number; y0: number; x1: number; y1: number }

const fillOf = (t: Target) => (t.level === 'campus' ? 1 : t.level === 'item' ? 0.7 : 0.9)

// The room the side card takes from the map's right edge from 600 pixels up: its 320 pixels, its 8 of margin, and 8 more.
const CARD_ROOM = 336

// The part of the map a target is framed in: all of it, except that a planned school's site and an open school's slabs, whose school card
// docks along the bottom 40 in 100 on a view under 600 pixels wide, are framed in the 60 in 100 above it, and from 600 up, whose card stands
// on the right, in the map left of it.
export function targetView(t: Target, vw: number, vh: number): ViewRect {
  if (t.planned === undefined) return { x0: 0, y0: 0, x1: vw, y1: vh }
  if (vw < 600) return { x0: 0, y0: 0, x1: vw, y1: vh * 0.6 } // rule: planned-framed-above-the-docked-card
  return { x0: 0, y0: 0, x1: vw - CARD_ROOM, y1: vh } // rule: planned-framed-left-of-the-side-card
}

// The camera for flying to a target.
export function targetCam(t: Target, vw: number, vh: number): Cam {
  return frameIn(t.frame, vw, vh, targetView(t, vw, vh), fillOf(t))
}
