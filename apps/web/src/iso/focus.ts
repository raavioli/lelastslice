import type { Cam } from './camera'
import { screenBounds, unproject, ZS } from './iso'
import type { Target } from './world'

// Ancestors of a target, from the campus down to it.
export function trailTo(targets: Map<string, Target>, id: string): string[] {
  const out: string[] = []
  for (let t = targets.get(id); t; t = t.parent ? targets.get(t.parent) : undefined) out.unshift(t.id)
  return out
}

const FILL = 0.6

// The trail for whatever the camera is looking at: descend while a child
// is under the view centre and fills most of the view. Roads are reached only
// by clicking them. view: the part of the viewport an overlay leaves free
// (pixels), when the camera framed its target there; the whole viewport otherwise.
export function trailAt(targets: Map<string, Target>, cam: Cam, vw: number, vh: number, view = { x0: 0, y0: 0, x1: vw, y1: vh }): string[] {
  // The camera as if the free part were the whole viewport.
  const fw = view.x1 - view.x0
  const fh = view.y1 - view.y0
  const c: Cam = { cx: cam.cx + ((view.x0 + view.x1) / 2 - vw / 2) / cam.s, cy: cam.cy + ((view.y0 + view.y1) / 2 - vh / 2) / cam.s, s: cam.s }
  const kids = new Map<string, Target[]>()
  for (const t of targets.values()) {
    if (!t.parent || t.level === 'road') continue
    const list = kids.get(t.parent) ?? []
    list.push(t)
    kids.set(t.parent, list)
  }
  const trail = ['campus']
  for (;;) {
    // Of the children the view looks at that fill most of it, the one
    // centred nearest the view centre (a slide, not the one below it).
    let best: Target | null = null
    let bestDist = Infinity
    for (const k of kids.get(trail[trail.length - 1]!) ?? []) {
      if (!under(k, c)) continue
      const r = screenBounds(k.frame)
      const fill = Math.max((r.w * c.s) / fw, (r.h * c.s) / fh)
      const dist = Math.hypot(r.x + r.w / 2 - c.cx, r.y + r.h / 2 - c.cy)
      if (fill >= FILL && dist < bestDist) {
        best = k
        bestDist = dist
      }
    }
    if (!best) return trail
    trail.push(best.id)
  }
}

// Whether the view centre looks at this target: whether its line of sight
// passes through the frame box (iso screen rectangles overlap too much to
// decide this). Along the line of sight, x and y both grow by ZS per unit of
// height, so it is a diagonal segment over the frame's height range; it looks
// at the target if that segment crosses the frame's footprint. (A cast at the
// mid height alone misses things high on a back wall, such as the top slides.)
export function under(t: Target, cam: Cam): boolean {
  const f = t.frame
  const p = unproject(cam.cx, cam.cy, f.z)
  const lo = Math.max(0, f.x - p.x, f.y - p.y)
  const hi = Math.min(f.h * ZS, f.x + f.w - p.x, f.y + f.d - p.y)
  return lo <= hi
}
